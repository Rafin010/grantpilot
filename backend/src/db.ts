import { ROLE_LABELS, uid } from './engine';
import { createSeedState } from './seed';
import type {
  AnswerLibraryItem,
  AuditEvent,
  ChecklistItem,
  GatewayRunLog,
  GrantPilotState,
  Opportunity,
  OrgProfile,
  ProposalSection,
  Role,
  Teammate,
} from './types';

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function resetAndSeed(db: D1Database): Promise<void> {
  const seed = createSeedState();
  const now = new Date().toISOString();

  const stmts: D1PreparedStatement[] = [
    db.prepare('DELETE FROM proposal_sections'),
    db.prepare('DELETE FROM requirements'),
    db.prepare('DELETE FROM opportunities'),
    db.prepare('DELETE FROM answer_library'),
    db.prepare('DELETE FROM teammates'),
    db.prepare('DELETE FROM org_profile'),
    db.prepare('DELETE FROM audit_events'),
    db.prepare('DELETE FROM gateway_logs'),
    db.prepare('DELETE FROM app_meta'),
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').bind('active_role', seed.activeRole),
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').bind('version', String(seed.version)),
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').bind('seeded_at', now),
    db
      .prepare(
        'INSERT INTO org_profile (id, name, local_name, years_operating, team_size, annual_budget_usd, audited_years, data_json, updated_at) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        seed.profile.name,
        seed.profile.localName,
        seed.profile.yearsOperating,
        seed.profile.teamSize,
        seed.profile.annualBudgetUsd,
        seed.profile.auditedYears,
        JSON.stringify(seed.profile),
        now
      ),
  ];

  for (const tm of seed.teammates) {
    stmts.push(
      db
        .prepare('INSERT INTO teammates (id, name, role, title, location, initials) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(tm.id, tm.name, tm.role, tm.title, tm.location, tm.initials)
    );
  }

  for (const item of seed.library) {
    stmts.push(
      db
        .prepare(
          'INSERT INTO answer_library (id, title, category, tags_json, content, approved_by, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(item.id, item.title, item.category, JSON.stringify(item.tags), item.content, item.approvedBy, item.version, item.updatedAt)
    );
  }

  for (const opp of seed.opportunities) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO opportunities (
            id, title, funder, type, state, currency, budget_min, budget_max,
            deadline, internal_review_deadline, expected_result_date, eligibility_summary,
            document_text, simulated, extracted_at, extraction_mode_label,
            evaluation_criteria_json, required_documents_json, section_outline_json,
            fit_json, submission_json, notice_received_at, ready_reached_at, timeline_json, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          opp.id,
          opp.title,
          opp.funder,
          opp.type,
          opp.state,
          opp.currency,
          opp.budgetMin,
          opp.budgetMax,
          opp.deadline,
          opp.internalReviewDeadline,
          opp.expectedResultDate ?? null,
          opp.eligibilitySummary,
          opp.documentText,
          opp.simulated ? 1 : 0,
          opp.extractedAt ?? null,
          opp.extractionModeLabel ?? null,
          JSON.stringify(opp.evaluationCriteria),
          JSON.stringify(opp.requiredDocuments),
          JSON.stringify(opp.sectionOutline),
          JSON.stringify(opp.fit),
          opp.submission ? JSON.stringify(opp.submission) : null,
          opp.noticeReceivedAt,
          opp.readyReachedAt ?? null,
          JSON.stringify(opp.timeline),
          opp.noticeReceivedAt
        )
    );

    opp.checklist.forEach((chk, i) => {
      stmts.push(
        db
          .prepare(
            `INSERT INTO requirements (id, opportunity_id, category, title, mandatory, done, source_quote, needs_human_review, from_gap, assignee_id, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            chk.id,
            opp.id,
            chk.category,
            chk.title,
            chk.mandatory ? 1 : 0,
            chk.done ? 1 : 0,
            chk.sourceQuote,
            chk.needsHumanReview ? 1 : 0,
            chk.fromGap ? 1 : 0,
            chk.assigneeId ?? null,
            i
          )
      );
    });

    for (const sec of opp.sections) {
      stmts.push(
        db
          .prepare(
            `INSERT INTO proposal_sections (id, opportunity_id, order_index, title, mandatory, word_limit, state, assignee_id, paragraphs_json, comments_json, updated_at, approved_at, approved_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            sec.id,
            opp.id,
            sec.order,
            sec.title,
            sec.mandatory ? 1 : 0,
            sec.wordLimit,
            sec.state,
            sec.assigneeId,
            JSON.stringify(sec.paragraphs),
            JSON.stringify(sec.comments),
            sec.updatedAt,
            sec.approvedAt ?? null,
            sec.approvedBy ?? null
          )
      );
    }
  }

  for (const aud of seed.auditTrail) {
    stmts.push(
      db
        .prepare(
          'INSERT INTO audit_events (id, timestamp, actor, role, action, entity_type, entity_id, entity_title, status, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(aud.id, aud.timestamp, aud.actor, aud.role, aud.action, aud.entityType, aud.entityId ?? null, aud.entityTitle ?? null, aud.status, aud.details)
    );
  }

  for (const gw of seed.gatewayLogs) {
    stmts.push(
      db
        .prepare(
          'INSERT INTO gateway_logs (id, timestamp, task, mode, actor_role, opportunity_id, input_chars, output_summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(gw.id, gw.timestamp, gw.task, gw.mode, gw.actorRole, gw.opportunityId, gw.inputChars, gw.outputSummary)
    );
  }

  await db.batch(stmts);
}

export async function ensureSeeded(db: D1Database): Promise<void> {
  const row = await db.prepare('SELECT value FROM app_meta WHERE key = ?').bind('seeded_at').first<{ value: string }>();
  if (!row) {
    await resetAndSeed(db);
  }
}

export async function getActiveRole(db: D1Database): Promise<Role> {
  const row = await db.prepare('SELECT value FROM app_meta WHERE key = ?').bind('active_role').first<{ value: string }>();
  const valid: Role[] = ['PROPOSAL_LEAD', 'WRITER', 'REVIEWER', 'VIEWER'];
  return row && valid.includes(row.value as Role) ? (row.value as Role) : 'PROPOSAL_LEAD';
}

export async function getActorName(db: D1Database, role: Role): Promise<string> {
  const tm = await db.prepare('SELECT name FROM teammates WHERE role = ? LIMIT 1').bind(role).first<{ name: string }>();
  return tm?.name ?? ROLE_LABELS[role];
}

export async function addAudit(
  db: D1Database,
  role: Role,
  entry: Omit<AuditEvent, 'id' | 'timestamp' | 'actor' | 'role'>
): Promise<void> {
  const actor = await getActorName(db, role);
  await db
    .prepare(
      'INSERT INTO audit_events (id, timestamp, actor, role, action, entity_type, entity_id, entity_title, status, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(uid('aud'), new Date().toISOString(), actor, role, entry.action, entry.entityType, entry.entityId ?? null, entry.entityTitle ?? null, entry.status, entry.details)
    .run();
}

export async function addGatewayLog(db: D1Database, log: GatewayRunLog): Promise<void> {
  await db
    .prepare(
      'INSERT INTO gateway_logs (id, timestamp, task, mode, actor_role, opportunity_id, input_chars, output_summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(log.id, log.timestamp, log.task, log.mode, log.actorRole, log.opportunityId, log.inputChars, log.outputSummary)
    .run();
}

export async function loadOpportunityById(db: D1Database, id: string): Promise<Opportunity | null> {
  const row = await db.prepare('SELECT * FROM opportunities WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!row) return null;

  const reqs = await db
    .prepare('SELECT * FROM requirements WHERE opportunity_id = ? ORDER BY sort_order ASC')
    .bind(id)
    .all<Record<string, unknown>>();
  const secs = await db
    .prepare('SELECT * FROM proposal_sections WHERE opportunity_id = ? ORDER BY order_index ASC')
    .bind(id)
    .all<Record<string, unknown>>();

  return {
    id: String(row.id),
    title: String(row.title),
    funder: String(row.funder),
    type: row.type as Opportunity['type'],
    state: row.state as Opportunity['state'],
    currency: row.currency as Opportunity['currency'],
    budgetMin: Number(row.budget_min),
    budgetMax: Number(row.budget_max),
    deadline: String(row.deadline),
    internalReviewDeadline: String(row.internal_review_deadline),
    expectedResultDate: row.expected_result_date ? String(row.expected_result_date) : undefined,
    eligibilitySummary: String(row.eligibility_summary),
    documentText: String(row.document_text),
    simulated: Number(row.simulated) === 1,
    extractedAt: row.extracted_at ? String(row.extracted_at) : undefined,
    extractionModeLabel: row.extraction_mode_label ? String(row.extraction_mode_label) : undefined,
    evaluationCriteria: safeJson(row.evaluation_criteria_json as string, []),
    requiredDocuments: safeJson(row.required_documents_json as string, []),
    sectionOutline: safeJson(row.section_outline_json as string, []),
    fit: safeJson(row.fit_json as string, {
      verdict: 'NOT_EVALUATED',
      score: 0,
      summary: '',
      reasons: [],
      gaps: [],
      evaluatedAt: '',
      modeLabel: '',
    }),
    submission: row.submission_json ? safeJson(row.submission_json as string, undefined) : undefined,
    noticeReceivedAt: String(row.notice_received_at),
    readyReachedAt: row.ready_reached_at ? String(row.ready_reached_at) : undefined,
    timeline: safeJson(row.timeline_json as string, []),
    checklist: (reqs.results ?? []).map(
      (r): ChecklistItem => ({
        id: String(r.id),
        category: r.category as ChecklistItem['category'],
        title: String(r.title),
        mandatory: Number(r.mandatory) === 1,
        done: Number(r.done) === 1,
        sourceQuote: String(r.source_quote),
        needsHumanReview: Number(r.needs_human_review) === 1,
        fromGap: Number(r.from_gap) === 1,
        assigneeId: r.assignee_id ? String(r.assignee_id) : undefined,
      })
    ),
    sections: (secs.results ?? []).map(
      (s): ProposalSection => ({
        id: String(s.id),
        order: Number(s.order_index),
        title: String(s.title),
        mandatory: Number(s.mandatory) === 1,
        wordLimit: Number(s.word_limit),
        state: s.state as ProposalSection['state'],
        assigneeId: s.assignee_id ? String(s.assignee_id) : null,
        paragraphs: safeJson(s.paragraphs_json as string, []),
        comments: safeJson(s.comments_json as string, []),
        updatedAt: String(s.updated_at),
        approvedAt: s.approved_at ? String(s.approved_at) : undefined,
        approvedBy: s.approved_by ? String(s.approved_by) : undefined,
      })
    ),
  };
}

export async function loadFullState(db: D1Database): Promise<GrantPilotState> {
  await ensureSeeded(db);

  const [role, profileRow, tmRes, oppRows, reqRows, secRows, libRes, audRes, gwRes] = await Promise.all([
    getActiveRole(db),
    db.prepare('SELECT data_json FROM org_profile WHERE id = 1').first<{ data_json: string }>(),
    db.prepare('SELECT * FROM teammates').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM opportunities ORDER BY created_at DESC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM requirements ORDER BY sort_order ASC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM proposal_sections ORDER BY order_index ASC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM answer_library ORDER BY updated_at DESC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM audit_events ORDER BY timestamp DESC LIMIT 200').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM gateway_logs ORDER BY timestamp DESC LIMIT 100').all<Record<string, unknown>>(),
  ]);

  const reqByOpp = new Map<string, ChecklistItem[]>();
  for (const r of reqRows.results ?? []) {
    const oppId = String(r.opportunity_id);
    if (!reqByOpp.has(oppId)) reqByOpp.set(oppId, []);
    reqByOpp.get(oppId)!.push({
      id: String(r.id),
      category: r.category as ChecklistItem['category'],
      title: String(r.title),
      mandatory: Number(r.mandatory) === 1,
      done: Number(r.done) === 1,
      sourceQuote: String(r.source_quote),
      needsHumanReview: Number(r.needs_human_review) === 1,
      fromGap: Number(r.from_gap) === 1,
      assigneeId: r.assignee_id ? String(r.assignee_id) : undefined,
    });
  }

  const secByOpp = new Map<string, ProposalSection[]>();
  for (const s of secRows.results ?? []) {
    const oppId = String(s.opportunity_id);
    if (!secByOpp.has(oppId)) secByOpp.set(oppId, []);
    secByOpp.get(oppId)!.push({
      id: String(s.id),
      order: Number(s.order_index),
      title: String(s.title),
      mandatory: Number(s.mandatory) === 1,
      wordLimit: Number(s.word_limit),
      state: s.state as ProposalSection['state'],
      assigneeId: s.assignee_id ? String(s.assignee_id) : null,
      paragraphs: safeJson(s.paragraphs_json as string, []),
      comments: safeJson(s.comments_json as string, []),
      updatedAt: String(s.updated_at),
      approvedAt: s.approved_at ? String(s.approved_at) : undefined,
      approvedBy: s.approved_by ? String(s.approved_by) : undefined,
    });
  }

  const fallbackProfile = createSeedState().profile;
  return {
    version: 1,
    activeRole: role,
    profile: safeJson<OrgProfile>(profileRow?.data_json, fallbackProfile),
    teammates: (tmRes.results ?? []).map(
      (t): Teammate => ({
        id: String(t.id),
        name: String(t.name),
        role: t.role as Role,
        title: String(t.title),
        location: String(t.location),
        initials: String(t.initials),
      })
    ),
    opportunities: (oppRows.results ?? []).map(
      (row): Opportunity => ({
        id: String(row.id),
        title: String(row.title),
        funder: String(row.funder),
        type: row.type as Opportunity['type'],
        state: row.state as Opportunity['state'],
        currency: row.currency as Opportunity['currency'],
        budgetMin: Number(row.budget_min),
        budgetMax: Number(row.budget_max),
        deadline: String(row.deadline),
        internalReviewDeadline: String(row.internal_review_deadline),
        expectedResultDate: row.expected_result_date ? String(row.expected_result_date) : undefined,
        eligibilitySummary: String(row.eligibility_summary),
        documentText: String(row.document_text),
        simulated: Number(row.simulated) === 1,
        extractedAt: row.extracted_at ? String(row.extracted_at) : undefined,
        extractionModeLabel: row.extraction_mode_label ? String(row.extraction_mode_label) : undefined,
        evaluationCriteria: safeJson(row.evaluation_criteria_json as string, []),
        requiredDocuments: safeJson(row.required_documents_json as string, []),
        sectionOutline: safeJson(row.section_outline_json as string, []),
        fit: safeJson(row.fit_json as string, { verdict: 'NOT_EVALUATED', score: 0, summary: '', reasons: [], gaps: [], evaluatedAt: '', modeLabel: '' }),
        submission: row.submission_json ? safeJson(row.submission_json as string, undefined) : undefined,
        noticeReceivedAt: String(row.notice_received_at),
        readyReachedAt: row.ready_reached_at ? String(row.ready_reached_at) : undefined,
        timeline: safeJson(row.timeline_json as string, []),
        checklist: reqByOpp.get(String(row.id)) ?? [],
        sections: secByOpp.get(String(row.id)) ?? [],
      })
    ),
    library: (libRes.results ?? []).map(
      (a): AnswerLibraryItem => ({
        id: String(a.id),
        title: String(a.title),
        category: String(a.category),
        tags: safeJson(a.tags_json as string, []),
        content: String(a.content),
        approvedBy: String(a.approved_by),
        version: Number(a.version),
        updatedAt: String(a.updated_at),
      })
    ),
    auditTrail: (audRes.results ?? []).map(
      (ev): AuditEvent => ({
        id: String(ev.id),
        timestamp: String(ev.timestamp),
        actor: String(ev.actor),
        role: ev.role as Role,
        action: String(ev.action),
        entityType: ev.entity_type as AuditEvent['entityType'],
        entityId: ev.entity_id ? String(ev.entity_id) : undefined,
        entityTitle: ev.entity_title ? String(ev.entity_title) : undefined,
        status: ev.status as AuditEvent['status'],
        details: String(ev.details),
      })
    ),
    gatewayLogs: (gwRes.results ?? []).map(
      (g): GatewayRunLog => ({
        id: String(g.id),
        timestamp: String(g.timestamp),
        task: g.task as GatewayRunLog['task'],
        mode: 'RULE_BASED_FALLBACK',
        actorRole: g.actor_role as Role,
        opportunityId: String(g.opportunity_id),
        inputChars: Number(g.input_chars),
        outputSummary: String(g.output_summary),
      })
    ),
  };
}
