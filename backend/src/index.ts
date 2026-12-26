import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  addAudit,
  addGatewayLog,
  ensureSeeded,
  getActiveRole,
  getActorName,
  loadFullState,
  loadOpportunityById,
  resetAndSeed,
} from './db';
import {
  computeReadiness,
  daysUntil,
  evaluateFit,
  extractRequirements,
  generateDraft,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  uid,
  validateOpportunityTransition,
  validateSectionTransition,
} from './engine';
import type {
  Currency,
  Env,
  OpportunityState,
  OpportunityType,
  OrgProfile,
  ProposalParagraph,
  Role,
  SectionState,
} from './types';

const app = new Hono<{ Bindings: Env }>();

const ALLOWED_ORIGINS = new Set([
  'https://grantpilot-app-five.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
]);

app.use(
  '/api/*',
  cors({
    origin: (origin) => {
      if (!origin) return 'https://grantpilot-app-five.vercel.app';
      if (ALLOWED_ORIGINS.has(origin)) return origin;
      if (/^https:\/\/grantpilot-[a-z0-9-]+\.vercel\.app$/.test(origin)) return origin;
      return '';
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  })
);

app.onError((err, c) => {
  console.error(JSON.stringify({ level: 'error', message: err.message, path: c.req.path }));
  return c.json({ ok: false, error: 'Internal server error handling request.' }, 500);
});

app.notFound((c) => c.json({ ok: false, error: 'Endpoint not found.' }, 404));

// Health check
app.get('/api/health', async (c) => {
  try {
    await ensureSeeded(c.env.DB);
    const row = await c.env.DB.prepare('SELECT COUNT(*) as count FROM opportunities').first<{ count: number }>();
    return c.json({
      ok: true,
      service: 'grantpilot-api',
      version: '1.0.0',
      database: 'ok',
      opportunitiesCount: Number(row?.count ?? 0),
      mode: 'rule-based-fallback',
    });
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', healthError: String(err) }));
    return c.json({ ok: false, service: 'grantpilot-api', version: '1.0.0', database: 'error' }, 503);
  }
});

// Full hydrated state
app.get('/api/state', async (c) => {
  const state = await loadFullState(c.env.DB);
  return c.json({ ok: true, state });
});

// Role switch
app.put('/api/role', async (c) => {
  await ensureSeeded(c.env.DB);
  const body = await c.req.json<{ role?: Role }>().catch(() => ({ role: undefined }));
  const valid: Role[] = ['PROPOSAL_LEAD', 'WRITER', 'REVIEWER', 'VIEWER'];
  if (!body.role || !valid.includes(body.role)) {
    return c.json({ ok: false, error: 'Invalid role value.' }, 400);
  }
  const prev = await getActiveRole(c.env.DB);
  await c.env.DB.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind('active_role', body.role)
    .run();
  await addAudit(c.env.DB, body.role, {
    action: 'ROLE_SWITCHED',
    entityType: 'GOVERNANCE',
    status: 'INFO',
    details: `Switched active workspace role from ${ROLE_LABELS[prev]} to ${ROLE_LABELS[body.role]}.`,
  });
  return c.json({ ok: true, activeRole: body.role });
});

// Opportunities CRUD
app.get('/api/opportunities', async (c) => {
  const state = await loadFullState(c.env.DB);
  return c.json({ ok: true, opportunities: state.opportunities });
});

app.get('/api/opportunities/:id', async (c) => {
  await ensureSeeded(c.env.DB);
  const opp = await loadOpportunityById(c.env.DB, c.req.param('id'));
  if (!opp) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);
  return c.json({ ok: true, opportunity: opp, readiness: computeReadiness(opp) });
});

app.post('/api/opportunities', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canCreateOpportunity) {
    return c.json({ ok: false, error: 'Only Proposal Lead can add opportunities.' }, 403);
  }

  const body = await c.req.json<{
    title?: string;
    funder?: string;
    type?: OpportunityType;
    currency?: Currency;
    budgetMin?: number;
    budgetMax?: number;
    deadline?: string;
    internalReviewDeadline?: string;
    eligibilitySummary?: string;
    documentText?: string;
  }>().catch(() => null);

  if (!body?.title?.trim() || !body?.funder?.trim() || !body?.documentText?.trim() || !body?.deadline) {
    return c.json({ ok: false, error: 'title, funder, deadline, and documentText are required.' }, 400);
  }

  const now = new Date().toISOString();
  const actor = await getActorName(c.env.DB, role);
  const id = uid('opp');
  const minVal = Math.max(0, Number(body.budgetMin ?? 0));
  const maxVal = Math.max(minVal, Number(body.budgetMax ?? minVal));
  const type: OpportunityType = ['GRANT', 'RFP', 'TENDER'].includes(String(body.type)) ? (body.type as OpportunityType) : 'GRANT';
  const currency: Currency = ['USD', 'EUR', 'BDT'].includes(String(body.currency)) ? (body.currency as Currency) : 'USD';
  const fit = { verdict: 'NOT_EVALUATED', score: 0, summary: 'Run "Extract requirements" to evaluate eligibility.', reasons: [], gaps: [], evaluatedAt: '', modeLabel: '' };
  const timeline = [{ id: uid('tl'), type: 'CREATED', message: 'Opportunity added manually from pasted document text.', actor, timestamp: now }];

  await c.env.DB.prepare(
    `INSERT INTO opportunities (
      id, title, funder, type, state, currency, budget_min, budget_max, deadline, internal_review_deadline,
      eligibility_summary, document_text, simulated, fit_json, notice_received_at, timeline_json, created_at
    ) VALUES (?, ?, ?, ?, 'NEW', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
  )
    .bind(
      id,
      body.title.trim(),
      body.funder.trim(),
      type,
      currency,
      minVal,
      maxVal,
      body.deadline,
      body.internalReviewDeadline || body.deadline,
      body.eligibilitySummary?.trim() || 'Pasted notice text ready for extraction.',
      body.documentText.trim(),
      JSON.stringify(fit),
      now,
      JSON.stringify(timeline),
      now
    )
    .run();

  await addAudit(c.env.DB, role, {
    action: 'OPPORTUNITY_CREATED',
    entityType: 'OPPORTUNITY',
    entityId: id,
    entityTitle: body.title.trim(),
    status: 'OK',
    details: `Added ${type} from ${body.funder.trim()}.`,
  });

  const created = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: created }, 201);
});

app.delete('/api/opportunities/:id', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canCreateOpportunity) {
    return c.json({ ok: false, error: 'Only Proposal Lead can delete opportunities.' }, 403);
  }
  const id = c.req.param('id');
  const existing = await loadOpportunityById(c.env.DB, id);
  if (!existing) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);
  await c.env.DB.prepare('DELETE FROM opportunities WHERE id = ?').bind(id).run();
  await addAudit(c.env.DB, role, { action: 'OPPORTUNITY_DELETED', entityType: 'OPPORTUNITY', entityId: id, entityTitle: existing.title, status: 'OK', details: 'Deleted opportunity.' });
  return c.json({ ok: true });
});

// Readiness
app.get('/api/opportunities/:id/readiness', async (c) => {
  await ensureSeeded(c.env.DB);
  const opp = await loadOpportunityById(c.env.DB, c.req.param('id'));
  if (!opp) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);
  return c.json({ ok: true, readiness: computeReadiness(opp) });
});

// Extract requirements + evaluate fit
app.post('/api/opportunities/:id/extract', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canExtract) {
    return c.json({ ok: false, error: 'Current role cannot extract requirements.' }, 403);
  }
  const id = c.req.param('id');
  const opp = await loadOpportunityById(c.env.DB, id);
  if (!opp) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);

  const profileRow = await c.env.DB.prepare('SELECT data_json FROM org_profile WHERE id = 1').first<{ data_json: string }>();
  const profile = JSON.parse(profileRow!.data_json) as OrgProfile;

  const extracted = extractRequirements(opp, role);
  const enriched = { ...opp, checklist: extracted.checklist };
  const { fit, log: fitLog } = evaluateFit(enriched, profile, role);
  const now = new Date().toISOString();
  const actor = await getActorName(c.env.DB, role);
  const nextState: OpportunityState = opp.state === 'NEW' ? 'ANALYZING' : opp.state;
  const timeline = [
    { id: uid('tl'), type: 'EXTRACTED', message: `Extracted ${extracted.checklist.length} requirements and ${extracted.evaluationCriteria.length} evaluation criteria (Rule-based fallback - not AI-generated).`, actor, timestamp: now },
    { id: uid('tl'), type: 'FIT_CHECKED', message: `Fit verdict: ${fit.verdict.replace(/_/g, ' ')} (${fit.score}/100).`, actor, timestamp: now },
    ...opp.timeline,
  ];

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare('DELETE FROM requirements WHERE opportunity_id = ?').bind(id),
    c.env.DB.prepare(
      `UPDATE opportunities SET state = ?, extracted_at = ?, extraction_mode_label = ?, evaluation_criteria_json = ?, required_documents_json = ?, section_outline_json = ?, fit_json = ?, timeline_json = ? WHERE id = ?`
    ).bind(
      nextState,
      now,
      extracted.modeLabel,
      JSON.stringify(extracted.evaluationCriteria),
      JSON.stringify(extracted.requiredDocuments),
      JSON.stringify(extracted.sectionOutline),
      JSON.stringify(fit),
      JSON.stringify(timeline),
      id
    ),
  ];

  extracted.checklist.forEach((chk, i) => {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO requirements (id, opportunity_id, category, title, mandatory, done, source_quote, needs_human_review, from_gap, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(chk.id, id, chk.category, chk.title, chk.mandatory ? 1 : 0, chk.done ? 1 : 0, chk.sourceQuote, chk.needsHumanReview ? 1 : 0, chk.fromGap ? 1 : 0, i)
    );
  });

  await c.env.DB.batch(stmts);
  await addGatewayLog(c.env.DB, extracted.log);
  await addGatewayLog(c.env.DB, fitLog);
  await addAudit(c.env.DB, role, {
    action: 'REQUIREMENTS_EXTRACTED',
    entityType: 'OPPORTUNITY',
    entityId: id,
    entityTitle: opp.title,
    status: 'OK',
    details: `Extracted ${extracted.checklist.length} items via rule-based fallback. Fit: ${fit.verdict} (${fit.score}/100).`,
  });

  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated, readiness: updated ? computeReadiness(updated) : null });
});

// Fit score re-evaluation
app.post('/api/opportunities/:id/fit', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  const id = c.req.param('id');
  const opp = await loadOpportunityById(c.env.DB, id);
  if (!opp) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);
  const profileRow = await c.env.DB.prepare('SELECT data_json FROM org_profile WHERE id = 1').first<{ data_json: string }>();
  const profile = JSON.parse(profileRow!.data_json) as OrgProfile;
  const { fit, log } = evaluateFit(opp, profile, role);
  await c.env.DB.prepare('UPDATE opportunities SET fit_json = ? WHERE id = ?').bind(JSON.stringify(fit), id).run();
  await addGatewayLog(c.env.DB, log);
  return c.json({ ok: true, fit });
});

// Checklist toggle
app.post('/api/opportunities/:id/checklist/:itemId/toggle', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canEditChecklist) {
    return c.json({ ok: false, error: 'Current role cannot update checklist items.' }, 403);
  }
  const id = c.req.param('id');
  const itemId = c.req.param('itemId');
  const row = await c.env.DB.prepare('SELECT done, title FROM requirements WHERE id = ? AND opportunity_id = ?').bind(itemId, id).first<{ done: number; title: string }>();
  if (!row) return c.json({ ok: false, error: 'Checklist item not found.' }, 404);
  const newDone = row.done === 1 ? 0 : 1;
  await c.env.DB.prepare('UPDATE requirements SET done = ? WHERE id = ?').bind(newDone, itemId).run();
  await addAudit(c.env.DB, role, {
    action: newDone === 1 ? 'CHECKLIST_COMPLETED' : 'CHECKLIST_REOPENED',
    entityType: 'CHECKLIST',
    entityId: id,
    status: 'OK',
    details: `${newDone === 1 ? 'Completed' : 'Reopened'}: "${row.title}"`,
  });
  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated, readiness: updated ? computeReadiness(updated) : null });
});

// Add gap as mandatory task
app.post('/api/opportunities/:id/checklist/gap', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canEditChecklist) {
    return c.json({ ok: false, error: 'Current role cannot add tasks.' }, 403);
  }
  const id = c.req.param('id');
  const body = await c.req.json<{ gapText?: string; sourceQuote?: string }>().catch(() => null);
  if (!body?.gapText?.trim()) return c.json({ ok: false, error: 'gapText is required.' }, 400);
  const opp = await loadOpportunityById(c.env.DB, id);
  if (!opp) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);

  const dup = opp.checklist.some((chk) => chk.title.toLowerCase().includes(body.gapText!.trim().toLowerCase().slice(0, 28)));
  if (!dup) {
    await c.env.DB.prepare(
      'INSERT INTO requirements (id, opportunity_id, category, title, mandatory, done, source_quote, needs_human_review, from_gap, sort_order) VALUES (?, ?, ?, ?, 1, 0, ?, 1, 1, ?)'
    )
      .bind(uid('gap'), id, 'ELIGIBILITY', `Resolve gap: ${body.gapText.trim()}`, body.sourceQuote || '', opp.checklist.length)
      .run();
    await addAudit(c.env.DB, role, { action: 'GAP_TASK_CREATED', entityType: 'CHECKLIST', entityId: id, entityTitle: opp.title, status: 'OK', details: body.gapText.trim() });
  }
  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated });
});

// Draft generation
app.post('/api/opportunities/:id/draft', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canGenerateDraft) {
    return c.json({ ok: false, error: 'Current role cannot generate drafts.' }, 403);
  }
  const id = c.req.param('id');
  const state = await loadFullState(c.env.DB);
  const opp = state.opportunities.find((o) => o.id === id);
  if (!opp) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);

  const defaultAssignee = state.teammates.find((t) => t.role === 'WRITER')?.id ?? null;
  const { sections, log } = generateDraft(opp, state.profile, state.library, defaultAssignee, role);
  const now = new Date().toISOString();
  const actor = await getActorName(c.env.DB, role);
  const nextState: OpportunityState = opp.state === 'NEW' || opp.state === 'ANALYZING' ? 'DRAFTING' : opp.state;
  const timeline = [{ id: uid('tl'), type: 'DRAFT_GENERATED', message: `Generated ${sections.length} proposal sections (Rule-based fallback - not AI-generated).`, actor, timestamp: now }, ...opp.timeline];

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare('DELETE FROM proposal_sections WHERE opportunity_id = ?').bind(id),
    c.env.DB.prepare('UPDATE opportunities SET state = ?, timeline_json = ? WHERE id = ?').bind(nextState, JSON.stringify(timeline), id),
  ];
  for (const s of sections) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO proposal_sections (id, opportunity_id, order_index, title, mandatory, word_limit, state, assignee_id, paragraphs_json, comments_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(s.id, id, s.order, s.title, s.mandatory ? 1 : 0, s.wordLimit, s.state, s.assigneeId, JSON.stringify(s.paragraphs), JSON.stringify(s.comments), s.updatedAt)
    );
  }
  await c.env.DB.batch(stmts);
  await addGatewayLog(c.env.DB, log);
  await addAudit(c.env.DB, role, { action: 'DRAFT_GENERATED', entityType: 'OPPORTUNITY', entityId: id, entityTitle: opp.title, status: 'OK', details: `Generated ${sections.length} sections.` });

  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated, readiness: updated ? computeReadiness(updated) : null });
});

// Update section (paragraphs or assignee)
app.put('/api/opportunities/:id/sections/:secId', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  const id = c.req.param('id');
  const secId = c.req.param('secId');
  const body = await c.req.json<{ paragraphs?: ProposalParagraph[]; assigneeId?: string | null }>().catch(() => null);
  if (!body) return c.json({ ok: false, error: 'Invalid JSON body.' }, 400);

  const row = await c.env.DB.prepare('SELECT id FROM proposal_sections WHERE id = ? AND opportunity_id = ?').bind(secId, id).first();
  if (!row) return c.json({ ok: false, error: 'Section not found.' }, 404);

  if (body.paragraphs !== undefined) {
    if (!ROLE_PERMISSIONS[role].canEditSection) return c.json({ ok: false, error: 'Current role cannot edit sections.' }, 403);
    await c.env.DB.prepare('UPDATE proposal_sections SET paragraphs_json = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(body.paragraphs), new Date().toISOString(), secId)
      .run();
  }
  if (body.assigneeId !== undefined) {
    if (!ROLE_PERMISSIONS[role].canAssignSection) return c.json({ ok: false, error: 'Only Proposal Lead can assign sections.' }, 403);
    await c.env.DB.prepare('UPDATE proposal_sections SET assignee_id = ?, updated_at = ? WHERE id = ?')
      .bind(body.assigneeId, new Date().toISOString(), secId)
      .run();
    await addAudit(c.env.DB, role, { action: 'SECTION_ASSIGNED', entityType: 'SECTION', entityId: secId, status: 'INFO', details: `Assignee updated to ${body.assigneeId ?? 'Unassigned'}.` });
  }
  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated });
});

// Insert library answer snapshot into section
app.post('/api/opportunities/:id/sections/:secId/insert-answer', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canEditSection) return c.json({ ok: false, error: 'Current role cannot edit sections.' }, 403);
  const id = c.req.param('id');
  const secId = c.req.param('secId');
  const body = await c.req.json<{ answerId?: string }>().catch(() => null);
  if (!body?.answerId) return c.json({ ok: false, error: 'answerId is required.' }, 400);

  const ans = await c.env.DB.prepare('SELECT * FROM answer_library WHERE id = ?').bind(body.answerId).first<Record<string, unknown>>();
  const sec = await c.env.DB.prepare('SELECT paragraphs_json FROM proposal_sections WHERE id = ? AND opportunity_id = ?').bind(secId, id).first<{ paragraphs_json: string }>();
  if (!ans || !sec) return c.json({ ok: false, error: 'Section or library answer not found.' }, 404);

  const paragraphs = JSON.parse(sec.paragraphs_json) as ProposalParagraph[];
  paragraphs.push({
    id: uid('p'),
    text: String(ans.content),
    sourceType: 'ANSWER_LIBRARY',
    sourceLabel: `Answer Library: ${String(ans.title)}`,
    libraryAnswerId: String(ans.id),
    libraryAnswerTitle: String(ans.title),
    librarySnapshotVersion: Number(ans.version),
  });
  await c.env.DB.prepare('UPDATE proposal_sections SET paragraphs_json = ?, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify(paragraphs), new Date().toISOString(), secId)
    .run();
  await addAudit(c.env.DB, role, { action: 'LIBRARY_ANSWER_INSERTED', entityType: 'SECTION', entityId: secId, status: 'OK', details: `Inserted "${String(ans.title)}" v${Number(ans.version)}.` });
  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated });
});

// Section comment
app.post('/api/opportunities/:id/sections/:secId/comments', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canComment) return c.json({ ok: false, error: 'Viewer role is read-only.' }, 403);
  const id = c.req.param('id');
  const secId = c.req.param('secId');
  const body = await c.req.json<{ text?: string }>().catch(() => null);
  if (!body?.text?.trim()) return c.json({ ok: false, error: 'text is required.' }, 400);

  const sec = await c.env.DB.prepare('SELECT comments_json FROM proposal_sections WHERE id = ? AND opportunity_id = ?').bind(secId, id).first<{ comments_json: string }>();
  if (!sec) return c.json({ ok: false, error: 'Section not found.' }, 404);
  const actor = await getActorName(c.env.DB, role);
  const comments = JSON.parse(sec.comments_json) as unknown[];
  comments.push({ id: uid('cmt'), authorId: role, authorName: actor, authorRole: role, text: body.text.trim(), createdAt: new Date().toISOString(), actionTag: 'COMMENT' });
  await c.env.DB.prepare('UPDATE proposal_sections SET comments_json = ? WHERE id = ?').bind(JSON.stringify(comments), secId).run();
  await addAudit(c.env.DB, role, { action: 'COMMENT_ADDED', entityType: 'SECTION', entityId: secId, status: 'INFO', details: body.text.trim().slice(0, 120) });
  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated });
});

// Section transition
app.post('/api/opportunities/:id/sections/:secId/transition', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  const id = c.req.param('id');
  const secId = c.req.param('secId');
  const body = await c.req.json<{ target?: SectionState; comment?: string }>().catch(() => null);
  if (!body?.target) return c.json({ ok: false, error: 'target state is required.' }, 400);

  const opp = await loadOpportunityById(c.env.DB, id);
  const sec = opp?.sections.find((s) => s.id === secId);
  if (!opp || !sec) return c.json({ ok: false, error: 'Section not found.' }, 404);

  const check = validateSectionTransition(sec.state, body.target, role);
  if (!check.allowed) {
    await addAudit(c.env.DB, role, { action: 'SECTION_TRANSITION_REJECTED', entityType: 'SECTION', entityId: secId, entityTitle: sec.title, status: 'REJECTED', details: check.reason || 'Rejected.' });
    return c.json({ ok: false, error: check.reason }, 403);
  }

  const now = new Date().toISOString();
  const actor = await getActorName(c.env.DB, role);
  const comments = [...sec.comments];
  if (body.comment?.trim()) {
    comments.push({
      id: uid('cmt'),
      authorId: role,
      authorName: actor,
      authorRole: role,
      text: body.comment.trim(),
      createdAt: now,
      actionTag: body.target === 'APPROVED' ? 'APPROVAL' : body.target === 'CHANGES_REQUESTED' ? 'CHANGES_REQUESTED' : 'COMMENT',
    });
  }
  const timeline = [{ id: uid('tl'), type: 'SECTION_UPDATE', message: `Section "${sec.title}" moved to ${body.target}.`, actor, timestamp: now }, ...opp.timeline];

  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE proposal_sections SET state = ?, comments_json = ?, updated_at = ?, approved_at = ?, approved_by = ? WHERE id = ?').bind(
      body.target,
      JSON.stringify(comments),
      now,
      body.target === 'APPROVED' ? now : sec.approvedAt ?? null,
      body.target === 'APPROVED' ? actor : sec.approvedBy ?? null,
      secId
    ),
    c.env.DB.prepare('UPDATE opportunities SET timeline_json = ? WHERE id = ?').bind(JSON.stringify(timeline), id),
  ]);
  await addAudit(c.env.DB, role, { action: `SECTION_${body.target}`, entityType: 'SECTION', entityId: secId, entityTitle: sec.title, status: 'OK', details: `Moved "${sec.title}" from ${sec.state} to ${body.target}.` });
  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated, readiness: updated ? computeReadiness(updated) : null });
});

// Opportunity state transition
app.post('/api/opportunities/:id/transition', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  const id = c.req.param('id');
  const body = await c.req.json<{ target?: OpportunityState }>().catch(() => null);
  if (!body?.target) return c.json({ ok: false, error: 'target state is required.' }, 400);

  const opp = await loadOpportunityById(c.env.DB, id);
  if (!opp) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);

  const check = validateOpportunityTransition(opp, body.target, role);
  const now = new Date().toISOString();
  const actor = await getActorName(c.env.DB, role);
  if (!check.allowed) {
    const timeline = [{ id: uid('tl'), type: 'ERROR', message: `Rejected transition to ${body.target}: ${check.reason}`, actor, timestamp: now }, ...opp.timeline];
    await c.env.DB.prepare('UPDATE opportunities SET timeline_json = ? WHERE id = ?').bind(JSON.stringify(timeline), id).run();
    await addAudit(c.env.DB, role, { action: 'TRANSITION_REJECTED', entityType: 'OPPORTUNITY', entityId: id, entityTitle: opp.title, status: 'REJECTED', details: check.reason || 'Rejected.' });
    return c.json({ ok: false, error: check.reason }, 400);
  }

  const timeline = [{ id: uid('tl'), type: body.target === 'WON' || body.target === 'LOST' ? 'OUTCOME' : 'STATE_CHANGE', message: `Moved from ${opp.state} to ${body.target}.`, actor, timestamp: now }, ...opp.timeline];
  await c.env.DB.prepare('UPDATE opportunities SET state = ?, ready_reached_at = ?, timeline_json = ? WHERE id = ?')
    .bind(body.target, body.target === 'READY' ? now : opp.readyReachedAt ?? null, JSON.stringify(timeline), id)
    .run();
  await addAudit(c.env.DB, role, { action: `OPPORTUNITY_${body.target}`, entityType: 'OPPORTUNITY', entityId: id, entityTitle: opp.title, status: 'OK', details: `Transitioned from ${opp.state} to ${body.target}.` });
  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated });
});

// Record manual submission
app.post('/api/opportunities/:id/submission', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canRecordSubmission) {
    return c.json({ ok: false, error: 'Only Proposal Lead can record submissions.' }, 403);
  }
  const id = c.req.param('id');
  const body = await c.req.json<{ submittedDate?: string; referenceNumber?: string; notes?: string }>().catch(() => null);
  if (!body?.submittedDate || !body?.referenceNumber?.trim()) {
    return c.json({ ok: false, error: 'submittedDate and referenceNumber are required.' }, 400);
  }
  const opp = await loadOpportunityById(c.env.DB, id);
  if (!opp) return c.json({ ok: false, error: 'Opportunity not found.' }, 404);
  if (opp.state !== 'READY') return c.json({ ok: false, error: 'Opportunity must be READY before recording submission.' }, 400);

  const now = new Date().toISOString();
  const actor = await getActorName(c.env.DB, role);
  const submission = { submittedDate: body.submittedDate, referenceNumber: body.referenceNumber.trim(), recordedBy: actor, notes: body.notes?.trim() || '', recordedAt: now };
  const timeline = [{ id: uid('tl'), type: 'SUBMITTED', message: `Human submission recorded on ${body.submittedDate} (Ref: ${submission.referenceNumber}).`, actor, timestamp: now }, ...opp.timeline];
  await c.env.DB.prepare('UPDATE opportunities SET state = ?, submission_json = ?, timeline_json = ? WHERE id = ?')
    .bind('SUBMITTED', JSON.stringify(submission), JSON.stringify(timeline), id)
    .run();
  await addAudit(c.env.DB, role, { action: 'SUBMISSION_RECORDED', entityType: 'OPPORTUNITY', entityId: id, entityTitle: opp.title, status: 'OK', details: `Recorded ref ${submission.referenceNumber}.` });
  const updated = await loadOpportunityById(c.env.DB, id);
  return c.json({ ok: true, opportunity: updated });
});

// Answer Library CRUD
app.get('/api/library', async (c) => {
  const state = await loadFullState(c.env.DB);
  return c.json({ ok: true, library: state.library });
});

app.post('/api/library', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canEditLibrary) return c.json({ ok: false, error: 'Current role cannot edit library.' }, 403);
  const body = await c.req.json<{ title?: string; category?: string; tags?: string[]; content?: string }>().catch(() => null);
  if (!body?.title?.trim() || !body?.content?.trim()) return c.json({ ok: false, error: 'title and content are required.' }, 400);
  const actor = await getActorName(c.env.DB, role);
  const id = uid('lib');
  const now = new Date().toISOString();
  await c.env.DB.prepare('INSERT INTO answer_library (id, title, category, tags_json, content, approved_by, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)')
    .bind(id, body.title.trim(), body.category?.trim() || 'General', JSON.stringify(body.tags ?? []), body.content.trim(), actor, now)
    .run();
  await addAudit(c.env.DB, role, { action: 'LIBRARY_CREATED', entityType: 'LIBRARY', entityId: id, entityTitle: body.title.trim(), status: 'OK', details: 'Created reusable answer.' });
  return c.json({ ok: true, id }, 201);
});

app.put('/api/library/:id', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canEditLibrary) return c.json({ ok: false, error: 'Current role cannot edit library.' }, 403);
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT * FROM answer_library WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!existing) return c.json({ ok: false, error: 'Library answer not found.' }, 404);
  const body = await c.req
    .json<{ title?: string; category?: string; tags?: string[]; content?: string }>()
    .catch((): { title?: string; category?: string; tags?: string[]; content?: string } => ({}));
  const nextVer = Number(existing.version) + 1;
  await c.env.DB.prepare('UPDATE answer_library SET title = ?, category = ?, tags_json = ?, content = ?, version = ?, updated_at = ? WHERE id = ?')
    .bind(
      body.title?.trim() || String(existing.title),
      body.category?.trim() || String(existing.category),
      body.tags ? JSON.stringify(body.tags) : String(existing.tags_json),
      body.content?.trim() || String(existing.content),
      nextVer,
      new Date().toISOString(),
      id
    )
    .run();
  await addAudit(c.env.DB, role, { action: 'LIBRARY_UPDATED', entityType: 'LIBRARY', entityId: id, status: 'OK', details: `Updated to v${nextVer}. Approved snapshots preserved.` });
  return c.json({ ok: true, version: nextVer });
});

app.delete('/api/library/:id', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canEditLibrary) return c.json({ ok: false, error: 'Current role cannot delete library answers.' }, 403);
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM answer_library WHERE id = ?').bind(id).run();
  await addAudit(c.env.DB, role, { action: 'LIBRARY_DELETED', entityType: 'LIBRARY', entityId: id, status: 'OK', details: 'Deleted library answer.' });
  return c.json({ ok: true });
});

// Organization Profile
app.get('/api/profile', async (c) => {
  const state = await loadFullState(c.env.DB);
  return c.json({ ok: true, profile: state.profile });
});

app.put('/api/profile', async (c) => {
  await ensureSeeded(c.env.DB);
  const role = await getActiveRole(c.env.DB);
  if (!ROLE_PERMISSIONS[role].canEditProfile) return c.json({ ok: false, error: 'Only Proposal Lead can update profile.' }, 403);
  const profile = await c.req.json<OrgProfile>().catch(() => null);
  if (!profile?.name?.trim()) return c.json({ ok: false, error: 'Organization name is required.' }, 400);
  await c.env.DB.prepare(
    'UPDATE org_profile SET name = ?, local_name = ?, years_operating = ?, team_size = ?, annual_budget_usd = ?, audited_years = ?, data_json = ?, updated_at = ? WHERE id = 1'
  )
    .bind(profile.name, profile.localName || '', Number(profile.yearsOperating || 0), Number(profile.teamSize || 0), Number(profile.annualBudgetUsd || 0), Number(profile.auditedYears || 0), JSON.stringify(profile), new Date().toISOString())
    .run();
  await addAudit(c.env.DB, role, { action: 'PROFILE_UPDATED', entityType: 'PROFILE', entityTitle: profile.name, status: 'OK', details: 'Updated Organization Profile.' });
  return c.json({ ok: true, profile });
});

// Analytics summary
app.get('/api/analytics', async (c) => {
  const state = await loadFullState(c.env.DB);
  const active = state.opportunities.filter((o) => ['NEW', 'ANALYZING', 'DRAFTING', 'IN_REVIEW', 'READY'].includes(o.state));
  const won = state.opportunities.filter((o) => o.state === 'WON').length;
  const lost = state.opportunities.filter((o) => o.state === 'LOST').length;
  const readiness = active.map((o) => computeReadiness(o).score);
  return c.json({
    ok: true,
    analytics: {
      activeCount: active.length,
      deadlinesThisWeek: active.filter((o) => {
        const d = daysUntil(o.deadline);
        return d >= 0 && d <= 7;
      }).length,
      avgReadiness: readiness.length ? Math.round(readiness.reduce((a, b) => a + b, 0) / readiness.length) : 0,
      winRate: won + lost > 0 ? Math.round((won / (won + lost)) * 100) : null,
      won,
      lost,
    },
  });
});

// Audit trail
app.get('/api/audit', async (c) => {
  const state = await loadFullState(c.env.DB);
  return c.json({ ok: true, auditTrail: state.auditTrail, gatewayLogs: state.gatewayLogs });
});

// Reset demo data (idempotent)
app.post('/api/reset', async (c) => {
  await resetAndSeed(c.env.DB);
  const state = await loadFullState(c.env.DB);
  return c.json({ ok: true, state });
});

export default app;
