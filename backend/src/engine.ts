import type {
  AnswerLibraryItem,
  ChecklistItem,
  Currency,
  EvaluationCriterion,
  FitReason,
  FitVerdict,
  GatewayRunLog,
  Opportunity,
  OpportunityState,
  OrgProfile,
  ProposalParagraph,
  ProposalSection,
  ReadinessReport,
  Role,
  SectionState,
} from './types';

export const RULE_BASED_LABEL = 'Rule-based fallback - not AI-generated.';

export function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export const OPPORTUNITY_TRANSITIONS: Record<OpportunityState, OpportunityState[]> = {
  NEW: ['ANALYZING', 'WITHDRAWN'],
  ANALYZING: ['DRAFTING', 'WITHDRAWN'],
  DRAFTING: ['IN_REVIEW', 'WITHDRAWN'],
  IN_REVIEW: ['READY', 'DRAFTING', 'WITHDRAWN'],
  READY: ['SUBMITTED', 'IN_REVIEW', 'WITHDRAWN'],
  SUBMITTED: ['WON', 'LOST'],
  WON: [],
  LOST: [],
  WITHDRAWN: [],
};

export const SECTION_TRANSITIONS: Record<SectionState, SectionState[]> = {
  DRAFT: ['IN_REVIEW'],
  IN_REVIEW: ['APPROVED', 'CHANGES_REQUESTED'],
  CHANGES_REQUESTED: ['DRAFT'],
  APPROVED: ['CHANGES_REQUESTED'],
};

export const ROLE_LABELS: Record<Role, string> = {
  PROPOSAL_LEAD: 'Proposal Lead',
  WRITER: 'Writer',
  REVIEWER: 'Reviewer',
  VIEWER: 'Viewer',
};

export const ROLE_PERMISSIONS = {
  PROPOSAL_LEAD: {
    canCreateOpportunity: true,
    canExtract: true,
    canGenerateDraft: true,
    canEditSection: true,
    canEditChecklist: true,
    canAssignSection: true,
    canComment: true,
    canSubmitSectionForReview: true,
    canApproveSection: false,
    canRequestChanges: false,
    canTransitionOpportunity: true,
    canRecordSubmission: true,
    canEditLibrary: true,
    canEditProfile: true,
    canResetDemo: true,
  },
  WRITER: {
    canCreateOpportunity: false,
    canExtract: true,
    canGenerateDraft: true,
    canEditSection: true,
    canEditChecklist: true,
    canAssignSection: false,
    canComment: true,
    canSubmitSectionForReview: true,
    canApproveSection: false,
    canRequestChanges: false,
    canTransitionOpportunity: false,
    canRecordSubmission: false,
    canEditLibrary: true,
    canEditProfile: false,
    canResetDemo: false,
  },
  REVIEWER: {
    canCreateOpportunity: false,
    canExtract: false,
    canGenerateDraft: false,
    canEditSection: false,
    canEditChecklist: false,
    canAssignSection: false,
    canComment: true,
    canSubmitSectionForReview: false,
    canApproveSection: true,
    canRequestChanges: true,
    canTransitionOpportunity: false,
    canRecordSubmission: false,
    canEditLibrary: false,
    canEditProfile: false,
    canResetDemo: false,
  },
  VIEWER: {
    canCreateOpportunity: false,
    canExtract: false,
    canGenerateDraft: false,
    canEditSection: false,
    canEditChecklist: false,
    canAssignSection: false,
    canComment: false,
    canSubmitSectionForReview: false,
    canApproveSection: false,
    canRequestChanges: false,
    canTransitionOpportunity: false,
    canRecordSubmission: false,
    canEditLibrary: false,
    canEditProfile: false,
    canResetDemo: false,
  },
} as const;

export function findPlaceholders(text: string): string[] {
  const matches = text.match(/\[NEEDED:[^\]]+\]|\[INSERT[^\]]*\]|\{\{[^}]+\}\}/gi);
  return matches ? Array.from(new Set(matches)) : [];
}

export function daysUntil(isoDate: string): number {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1, d));
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatBudgetRange(min: number, max: number, currency: Currency): string {
  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  return min === max ? fmt(min) : `${fmt(min)} – ${fmt(max)}`;
}

export function validateOpportunityTransition(
  opp: Opportunity,
  target: OpportunityState,
  role: Role
): { allowed: boolean; reason?: string } {
  if (!ROLE_PERMISSIONS[role].canTransitionOpportunity) {
    return {
      allowed: false,
      reason: `Role "${ROLE_LABELS[role]}" cannot change opportunity state. Switch to Proposal Lead.`,
    };
  }
  if (!OPPORTUNITY_TRANSITIONS[opp.state].includes(target)) {
    return {
      allowed: false,
      reason: `Invalid transition: ${opp.state} cannot move directly to ${target}.`,
    };
  }
  if (target === 'READY') {
    const mandatoryItems = opp.checklist.filter((c) => c.mandatory);
    const undone = mandatoryItems.filter((c) => !c.done);
    if (undone.length > 0) {
      return { allowed: false, reason: `Cannot mark READY: ${undone.length} mandatory checklist item(s) still open.` };
    }
    const mandatorySections = opp.sections.filter((s) => s.mandatory);
    if (mandatorySections.length === 0) {
      return { allowed: false, reason: 'Cannot mark READY: generate proposal sections first.' };
    }
    const unapproved = mandatorySections.filter((s) => s.state !== 'APPROVED');
    if (unapproved.length > 0) {
      return { allowed: false, reason: `Cannot mark READY: ${unapproved.length} mandatory section(s) not approved.` };
    }
    const placeholders = mandatorySections.flatMap((s) => s.paragraphs.flatMap((p) => findPlaceholders(p.text)));
    if (placeholders.length > 0) {
      return { allowed: false, reason: `Cannot mark READY: ${placeholders.length} unfilled placeholder(s) remain.` };
    }
  }
  if (target === 'SUBMITTED' && !opp.submission) {
    return { allowed: false, reason: 'Use /submission endpoint with date and reference number.' };
  }
  return { allowed: true };
}

export function validateSectionTransition(
  current: SectionState,
  target: SectionState,
  role: Role
): { allowed: boolean; reason?: string } {
  if (!SECTION_TRANSITIONS[current].includes(target)) {
    return { allowed: false, reason: `Invalid section transition: ${current} -> ${target}.` };
  }
  if (target === 'APPROVED' && !ROLE_PERMISSIONS[role].canApproveSection) {
    return { allowed: false, reason: 'Only Reviewer role can approve sections.' };
  }
  if (target === 'CHANGES_REQUESTED' && !ROLE_PERMISSIONS[role].canRequestChanges) {
    return { allowed: false, reason: 'Only Reviewer role can request changes.' };
  }
  if (target === 'IN_REVIEW' && !ROLE_PERMISSIONS[role].canSubmitSectionForReview) {
    return { allowed: false, reason: `Role "${ROLE_LABELS[role]}" cannot submit sections for review.` };
  }
  if (target === 'DRAFT' && !ROLE_PERMISSIONS[role].canEditSection) {
    return { allowed: false, reason: `Role "${ROLE_LABELS[role]}" cannot return sections to Draft.` };
  }
  return { allowed: true };
}

export function extractRequirements(opp: Opportunity, role: Role) {
  const lines = opp.documentText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  const checklist: ChecklistItem[] = [];
  const evaluationCriteria: EvaluationCriterion[] = [];
  const requiredDocuments: string[] = [];
  const sectionOutline: { title: string; wordLimit: number; mandatory: boolean }[] = [];

  let currentSection = 'GENERAL';
  let idx = 0;

  for (const rawLine of lines) {
    const line = rawLine.replace(/^[-*•]\s*/, '').trim();
    const upper = line.toUpperCase();

    if (/^(ELIGIBILITY|MANDATORY ELIGIBILITY|1\.\s*ELIGIBILITY)/.test(upper)) { currentSection = 'ELIGIBILITY'; continue; }
    if (/^(REQUIRED DOCUMENTS|SUBMISSION DOCUMENTS|2\.\s*REQUIRED)/.test(upper)) { currentSection = 'DOCUMENT'; continue; }
    if (/^(FORMATTING|FORMAT|SUBMISSION FORMAT|3\.\s*FORMAT)/.test(upper)) { currentSection = 'FORMATTING'; continue; }
    if (/^(BUDGET|FINANCIAL|4\.\s*BUDGET)/.test(upper)) { currentSection = 'BUDGET'; continue; }
    if (/^(EVALUATION|SCORING|5\.\s*EVALUATION)/.test(upper)) { currentSection = 'EVALUATION'; continue; }
    if (/^(DEADLINE|KEY DATES|TIMELINE|6\.\s*DEADLINE|6\.\s*KEY)/.test(upper)) { currentSection = 'DEADLINE'; continue; }
    if (/^(PROPOSAL STRUCTURE|REQUIRED SECTIONS|OUTLINE|7\.\s*PROPOSAL)/.test(upper)) { currentSection = 'OUTLINE'; continue; }

    const ambiguous = /\b(tbd|may be|upon request|to be confirmed|optional|if applicable|subject to|indicative)\b/i.test(line);
    const isOptional = /\b(optional|encouraged|preferred|bonus)\b/i.test(line);

    if (currentSection === 'EVALUATION') {
      const m = line.match(/(.+?)\s*[:–—-]\s*(\d{1,3})\s*%/);
      if (m) {
        evaluationCriteria.push({ id: uid('eval'), name: m[1].replace(/^\d+\.\s*/, '').trim(), weight: Number(m[2]), sourceQuote: rawLine });
        checklist.push({
          id: uid('chk'),
          category: 'EVALUATION',
          title: `Address criterion: ${m[1].trim()} (${m[2]}%)`,
          mandatory: true,
          done: false,
          sourceQuote: rawLine,
          needsHumanReview: ambiguous,
        });
      }
      continue;
    }

    if (currentSection === 'OUTLINE') {
      const lm = line.match(/^\d*\.?\s*([^(—–-]+?)(?:\s*\((?:max|limit|up to)?\s*(\d+)\s*words?\))?\s*$/i);
      if (lm && lm[1].trim().length > 2) {
        sectionOutline.push({ title: lm[1].replace(/^\d+\.\s*/, '').trim(), wordLimit: lm[2] ? Number(lm[2]) : 400, mandatory: !isOptional });
      }
      continue;
    }

    if (line.length < 10 || /^[A-Z\s]{4,}$/.test(line)) continue;

    let category = currentSection as ChecklistItem['category'] | 'GENERAL';
    if (category === 'GENERAL') {
      if (/\b(eligib|years? operating|registered|certif|iso|must be|ngo|audit)\b/i.test(line)) category = 'ELIGIBILITY';
      else if (/\b(attach|document|certificate|statement|cv|letter|budget sheet)\b/i.test(line)) category = 'DOCUMENT';
      else if (/\b(pdf|font|word limit|margin|page limit|english|bangla|format)\b/i.test(line)) category = 'FORMATTING';
      else if (/\b(budget|usd|eur|bdt|ceiling|overhead|co-fund|cost)\b/i.test(line)) category = 'BUDGET';
      else if (/\b(deadline|due|submit by|closing|result date|notification)\b/i.test(line)) category = 'DEADLINE';
      else continue;
    }

    if (category === 'DOCUMENT') requiredDocuments.push(line);
    idx += 1;
    checklist.push({
      id: `chk-${opp.id}-${idx}`,
      category,
      title: line.replace(/^\d+\.\s*/, ''),
      mandatory: !isOptional,
      done: false,
      sourceQuote: rawLine,
      needsHumanReview: ambiguous,
    });
  }

  if (sectionOutline.length === 0) {
    sectionOutline.push(
      { title: 'Executive Summary', wordLimit: 300, mandatory: true },
      { title: 'Organization Profile & Track Record', wordLimit: 450, mandatory: true },
      { title: 'Problem Statement & Approach', wordLimit: 500, mandatory: true },
      { title: 'Safeguarding, Compliance & Risk Controls', wordLimit: 350, mandatory: true },
      { title: 'Budget Narrative & Workplan', wordLimit: 350, mandatory: true }
    );
  }

  const log: GatewayRunLog = {
    id: uid('gw'),
    timestamp: new Date().toISOString(),
    task: 'EXTRACT_REQUIREMENTS',
    mode: 'RULE_BASED_FALLBACK',
    actorRole: role,
    opportunityId: opp.id,
    inputChars: opp.documentText.length,
    outputSummary: `Extracted ${checklist.length} checklist items, ${evaluationCriteria.length} evaluation criteria, ${sectionOutline.length} sections.`,
  };

  return { checklist, evaluationCriteria, requiredDocuments, sectionOutline, modeLabel: RULE_BASED_LABEL, log };
}

export function evaluateFit(opp: Opportunity, profile: OrgProfile, role: Role): { fit: FitVerdict; log: GatewayRunLog } {
  const reasons: FitReason[] = [];
  const gaps: string[] = [];
  const sourceItems = opp.checklist.filter((c) => c.category === 'ELIGIBILITY');
  const checked = sourceItems.length > 0 ? sourceItems : opp.checklist.slice(0, 4);

  const lowerCerts = profile.certifications.map((c) => c.toLowerCase());
  const lowerPolicies = profile.policies.map((p) => p.toLowerCase());
  const lowerSectors = profile.sectors.map((s) => s.toLowerCase());

  let matchCount = 0;
  let hardGapCount = 0;

  for (const item of checked) {
    const t = item.title.toLowerCase();
    const quote = item.sourceQuote;

    const yearsMatch = t.match(/minimum\s+(\d+)\s+years|at least\s+(\d+)\s+years|(\d+)\+\s+years/);
    if (yearsMatch) {
      const req = Number(yearsMatch[1] || yearsMatch[2] || yearsMatch[3]);
      if (profile.yearsOperating >= req) {
        matchCount++;
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'MATCH', detail: `Profile reports ${profile.yearsOperating} years operating (meets ${req}).`, sourceQuote: quote, profileField: 'yearsOperating' });
      } else {
        hardGapCount++;
        gaps.push(`Need ${req} years operating; profile shows ${profile.yearsOperating} years.`);
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'GAP', detail: `Profile shows ${profile.yearsOperating} years operating, below required ${req} years.`, sourceQuote: quote, profileField: 'yearsOperating' });
      }
      continue;
    }

    if (t.includes('iso 27001')) {
      if (lowerCerts.some((c) => c.includes('iso 27001'))) {
        matchCount++;
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'MATCH', detail: 'ISO 27001 present in certifications.', sourceQuote: quote, profileField: 'certifications' });
      } else {
        hardGapCount++;
        gaps.push('Missing ISO 27001 certification required by the notice.');
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'GAP', detail: `Profile certifications do not include ISO 27001.`, sourceQuote: quote, profileField: 'certifications' });
      }
      continue;
    }

    if (t.includes('registered') || t.includes('ngo') || t.includes('legal entity')) {
      if (profile.registrationNumbers.length > 0) {
        matchCount++;
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'MATCH', detail: `Registered as ${profile.legalType} (${profile.registrationNumbers.join(', ')}).`, sourceQuote: quote, profileField: 'registrationNumbers' });
      } else {
        hardGapCount++;
        gaps.push('Missing legal registration number.');
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'MISSING_PROFILE', detail: 'No registration numbers in profile.', sourceQuote: quote, profileField: 'registrationNumbers' });
      }
      continue;
    }

    if (t.includes('audited financial')) {
      const m = t.match(/(\d+)\s+years?/);
      const req = m ? Number(m[1]) : 2;
      if (profile.auditedYears >= req) {
        matchCount++;
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'MATCH', detail: `Profile documents ${profile.auditedYears} audited years (meets ${req}).`, sourceQuote: quote, profileField: 'auditedYears' });
      } else {
        hardGapCount++;
        gaps.push(`Need ${req} audited years; profile has ${profile.auditedYears}.`);
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'GAP', detail: `Profile has ${profile.auditedYears} audited year(s), below ${req}.`, sourceQuote: quote, profileField: 'auditedYears' });
      }
      continue;
    }

    if (t.includes('safeguarding') || t.includes('psea')) {
      if (lowerPolicies.some((p) => p.includes('safeguarding') || p.includes('psea'))) {
        matchCount++;
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'MATCH', detail: 'Active Safeguarding & PSEA policy recorded.', sourceQuote: quote, profileField: 'policies' });
      } else {
        hardGapCount++;
        gaps.push('Missing active Safeguarding / PSEA policy.');
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'GAP', detail: 'No Safeguarding/PSEA policy found.', sourceQuote: quote, profileField: 'policies' });
      }
      continue;
    }

    if (t.includes('health') || t.includes('digital') || t.includes('bangladesh') || t.includes('south asia')) {
      if (lowerSectors.some((s) => s.includes('health') || s.includes('digital')) && profile.pastProjects.length > 0) {
        matchCount++;
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'MATCH', detail: `Active in ${profile.operatingCountries.join(', ')} with ${profile.pastProjects.length} projects.`, sourceQuote: quote, profileField: 'pastProjects' });
      } else {
        reasons.push({ id: uid('fit'), criterion: item.title, status: 'REVIEW', detail: 'Verify sector/country match manually.', sourceQuote: quote, profileField: 'sectors' });
      }
      continue;
    }

    reasons.push({ id: uid('fit'), criterion: item.title, status: 'REVIEW', detail: 'Requires human confirmation.', sourceQuote: quote });
  }

  const total = Math.max(1, reasons.length);
  const score = Math.max(10, Math.min(100, Math.round((matchCount * 100 + (total - matchCount - hardGapCount) * 55) / total)));
  let verdict: FitVerdict['verdict'] = 'ELIGIBLE';
  let summary = 'All checked eligibility criteria match the Organization Profile.';
  if (hardGapCount >= 3 || score < 40) {
    verdict = 'NOT_ELIGIBLE';
    summary = `${hardGapCount} critical eligibility gap(s) detected.`;
  } else if (hardGapCount > 0) {
    verdict = 'PARTIALLY_ELIGIBLE';
    summary = `Partially eligible with ${hardGapCount} named gap(s) requiring action or a consortium partner.`;
  }

  const log: GatewayRunLog = {
    id: uid('gw'),
    timestamp: new Date().toISOString(),
    task: 'EVALUATE_FIT',
    mode: 'RULE_BASED_FALLBACK',
    actorRole: role,
    opportunityId: opp.id,
    inputChars: opp.checklist.length,
    outputSummary: `Fit verdict: ${verdict} (${score}/100), ${gaps.length} gap(s).`,
  };

  return { fit: { verdict, score, summary, reasons, gaps, evaluatedAt: new Date().toISOString(), modeLabel: RULE_BASED_LABEL }, log };
}

export function generateDraft(
  opp: Opportunity,
  profile: OrgProfile,
  library: AnswerLibraryItem[],
  defaultAssigneeId: string | null,
  role: Role
): { sections: ProposalSection[]; log: GatewayRunLog } {
  const outline =
    opp.sectionOutline.length > 0
      ? opp.sectionOutline
      : [
          { title: 'Executive Summary', wordLimit: 300, mandatory: true },
          { title: 'Organization Profile & Track Record', wordLimit: 450, mandatory: true },
          { title: 'Technical Approach & Implementation Plan', wordLimit: 500, mandatory: true },
          { title: 'Safeguarding & Compliance Controls', wordLimit: 350, mandatory: true },
          { title: 'Budget Narrative & Sustainability', wordLimit: 350, mandatory: true },
        ];

  const findLib = (kws: string[]) =>
    library.find((item) => kws.some((k) => `${item.title} ${item.category} ${item.tags.join(' ')}`.toLowerCase().includes(k)));

  const sections: ProposalSection[] = outline.map((spec, i) => {
    const tl = spec.title.toLowerCase();
    const paragraphs: ProposalParagraph[] = [];

    if (tl.includes('executive') || tl.includes('summary')) {
      paragraphs.push({
        id: uid('p'),
        text: `${profile.name} (${profile.localName}) submits this proposal in response to "${opp.title}" issued by ${opp.funder}. Operating for ${profile.yearsOperating} years across ${profile.operatingCountries.join(', ')}, our team of ${profile.teamSize} staff delivers practical digital health systems grounded in local community needs.`,
        sourceType: 'PROFILE',
        sourceLabel: 'Organization Profile',
      });
      paragraphs.push({
        id: uid('p'),
        text: `Planned request within ${formatBudgetRange(opp.budgetMin, opp.budgetMax, opp.currency)} targets [NEEDED: confirm exact target districts and primary beneficiary count]. Rule-based draft prepared for human verification.`,
        sourceType: 'RULE_BASED_DRAFT',
        sourceLabel: RULE_BASED_LABEL,
      });
    } else if (tl.includes('organization') || tl.includes('track') || tl.includes('capacity')) {
      const lib = findLib(['overview', 'organization', 'track']);
      if (lib) {
        paragraphs.push({ id: uid('p'), text: lib.content, sourceType: 'ANSWER_LIBRARY', sourceLabel: `Answer Library: ${lib.title}`, libraryAnswerId: lib.id, libraryAnswerTitle: lib.title, librarySnapshotVersion: lib.version });
      }
      paragraphs.push({
        id: uid('p'),
        text: `Legal status: ${profile.legalType}, registered under ${profile.registrationNumbers.join(', ')}. Audited financials cover ${profile.auditedYears} consecutive years (annual budget approx. $${profile.annualBudgetUsd.toLocaleString()}).`,
        sourceType: 'PROFILE',
        sourceLabel: 'Organization Profile',
      });
    } else if (tl.includes('safeguarding') || tl.includes('compliance') || tl.includes('risk') || tl.includes('privacy')) {
      const lib = findLib(tl.includes('privacy') ? ['privacy', 'security'] : ['safeguarding', 'psea']);
      if (lib) {
        paragraphs.push({ id: uid('p'), text: lib.content, sourceType: 'ANSWER_LIBRARY', sourceLabel: `Answer Library: ${lib.title}`, libraryAnswerId: lib.id, libraryAnswerTitle: lib.title, librarySnapshotVersion: lib.version });
      }
      paragraphs.push({
        id: uid('p'),
        text: `Active policies: ${profile.policies.join(', ')}. Certifications: ${profile.certifications.join(', ') || 'None recorded'}.`,
        sourceType: 'PROFILE',
        sourceLabel: 'Organization Profile',
      });
    } else if (tl.includes('budget') || tl.includes('financial') || tl.includes('sustainability')) {
      const lib = findLib(['financial', 'audit']);
      if (lib) {
        paragraphs.push({ id: uid('p'), text: lib.content, sourceType: 'ANSWER_LIBRARY', sourceLabel: `Answer Library: ${lib.title}`, libraryAnswerId: lib.id, libraryAnswerTitle: lib.title, librarySnapshotVersion: lib.version });
      }
      paragraphs.push({
        id: uid('p'),
        text: `Proposed funding window: ${formatBudgetRange(opp.budgetMin, opp.budgetMax, opp.currency)}. Confirm line-item totals: [NEEDED: insert verified total budget amount and indirect cost split].`,
        sourceType: 'RULE_BASED_DRAFT',
        sourceLabel: RULE_BASED_LABEL,
      });
    } else if (tl.includes('monitoring') || tl.includes('evaluation')) {
      const lib = findLib(['monitoring', 'evaluation', 'm&e']);
      if (lib) {
        paragraphs.push({ id: uid('p'), text: lib.content, sourceType: 'ANSWER_LIBRARY', sourceLabel: `Answer Library: ${lib.title}`, libraryAnswerId: lib.id, libraryAnswerTitle: lib.title, librarySnapshotVersion: lib.version });
      }
      paragraphs.push({
        id: uid('p'),
        text: `Project KPIs will be tracked quarterly with baseline verification before rollout: [NEEDED: add baseline indicator targets].`,
        sourceType: 'RULE_BASED_DRAFT',
        sourceLabel: RULE_BASED_LABEL,
      });
    } else {
      const lib = findLib(['implementation', 'localization', 'gender']);
      if (lib) {
        paragraphs.push({ id: uid('p'), text: lib.content, sourceType: 'ANSWER_LIBRARY', sourceLabel: `Answer Library: ${lib.title}`, libraryAnswerId: lib.id, libraryAnswerTitle: lib.title, librarySnapshotVersion: lib.version });
      }
      paragraphs.push({
        id: uid('p'),
        text: `Approach for "${spec.title}" aligns with ${opp.funder} goals. Add execution evidence: [NEEDED: confirm delivery timeline, partner clinics, and lead engineer].`,
        sourceType: 'RULE_BASED_DRAFT',
        sourceLabel: RULE_BASED_LABEL,
      });
    }

    return {
      id: `sec-${opp.id}-${i + 1}`,
      order: i + 1,
      title: spec.title,
      mandatory: spec.mandatory,
      wordLimit: spec.wordLimit,
      state: 'DRAFT',
      assigneeId: defaultAssigneeId,
      paragraphs,
      comments: [],
      updatedAt: new Date().toISOString(),
    };
  });

  const log: GatewayRunLog = {
    id: uid('gw'),
    timestamp: new Date().toISOString(),
    task: 'GENERATE_DRAFT',
    mode: 'RULE_BASED_FALLBACK',
    actorRole: role,
    opportunityId: opp.id,
    inputChars: opp.documentText.length,
    outputSummary: `Generated ${sections.length} proposal sections via rule-based fallback.`,
  };

  return { sections, log };
}

export function computeReadiness(opp: Opportunity): ReadinessReport {
  const mandatoryChecklist = opp.checklist.filter((c) => c.mandatory);
  const doneChecklist = mandatoryChecklist.filter((c) => c.done);
  const checklistScore = mandatoryChecklist.length > 0 ? Math.round((doneChecklist.length / mandatoryChecklist.length) * 30) : 0;

  const docItems = opp.checklist.filter((c) => c.category === 'DOCUMENT');
  const docDone = docItems.filter((c) => c.done);
  const documentsScore = docItems.length > 0 ? Math.round((docDone.length / docItems.length) * 20) : opp.checklist.length > 0 ? 20 : 0;

  const mandatorySections = opp.sections.filter((s) => s.mandatory);
  const unfilledPlaceholdersCount = mandatorySections.flatMap((s) => s.paragraphs.flatMap((p) => findPlaceholders(p.text))).length;
  const placeholdersScore = opp.sections.length === 0 ? 0 : unfilledPlaceholdersCount === 0 ? 20 : Math.max(2, 20 - unfilledPlaceholdersCount * 4);

  const approvedSections = mandatorySections.filter((s) => s.state === 'APPROVED');
  const approvalsScore = mandatorySections.length > 0 ? Math.round((approvedSections.length / mandatorySections.length) * 20) : 0;

  const dLeft = daysUntil(opp.deadline);
  const deadlineScore = ['SUBMITTED', 'WON', 'LOST'].includes(opp.state) ? 10 : dLeft < 0 ? 0 : dLeft <= 3 ? 4 : dLeft <= 7 ? 7 : 10;

  const blockers: string[] = [];
  if (opp.checklist.length === 0) blockers.push('Extract requirements from the notice document.');
  const undoneMandatory = mandatoryChecklist.filter((c) => !c.done);
  if (undoneMandatory.length > 0) blockers.push(`${undoneMandatory.length} mandatory checklist item(s) still open.`);
  const missingDocs = docItems.filter((c) => !c.done);
  if (missingDocs.length > 0) blockers.push(`${missingDocs.length} required document(s) not marked complete.`);
  if (mandatorySections.length === 0) blockers.push('Generate the proposal draft in Proposal Studio.');
  if (unfilledPlaceholdersCount > 0) blockers.push(`${unfilledPlaceholdersCount} unfilled placeholder(s) remain.`);
  const unapprovedSections = mandatorySections.filter((s) => s.state !== 'APPROVED');
  if (unapprovedSections.length > 0) blockers.push(`${unapprovedSections.length} mandatory section(s) awaiting Reviewer approval.`);
  if (dLeft < 0 && !['SUBMITTED', 'WON', 'LOST', 'WITHDRAWN'].includes(opp.state)) blockers.push(`Submission deadline passed ${Math.abs(dLeft)} day(s) ago.`);

  return {
    score: Math.min(100, checklistScore + documentsScore + placeholdersScore + approvalsScore + deadlineScore),
    breakdown: { checklistScore, checklistMax: 30, documentsScore, documentsMax: 20, placeholdersScore, placeholdersMax: 20, approvalsScore, approvalsMax: 20, deadlineScore, deadlineMax: 10 },
    blockers,
    canMoveToReady: mandatoryChecklist.length > 0 && undoneMandatory.length === 0 && mandatorySections.length > 0 && unapprovedSections.length === 0 && unfilledPlaceholdersCount === 0,
    mandatoryChecklistTotal: mandatoryChecklist.length,
    mandatoryChecklistDone: doneChecklist.length,
    mandatorySectionsTotal: mandatorySections.length,
    mandatorySectionsApproved: approvedSections.length,
    unfilledPlaceholdersCount,
    daysToDeadline: dLeft,
  };
}
