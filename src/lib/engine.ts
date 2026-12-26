import type {
  AnswerLibraryItem,
  ChecklistItem,
  Currency,
  EvaluationCriterion,
  FitReason,
  FitVerdict,
  GatewayRunLog,
  Opportunity,
  OrgProfile,
  ProposalParagraph,
  ProposalSection,
  ReadinessReport,
  Role,
} from '../types/grantpilot';
import { countWords, findPlaceholders, ROLE_PERMISSIONS } from './stateMachine';

export const RULE_BASED_LABEL = 'Rule-based fallback - not AI-generated.';

export function daysUntil(isoDate: string): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = isoDate.split('-').map(Number);
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatDateShort(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatCurrency(amount: number, currency: Currency): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBudgetRange(min: number, max: number, currency: Currency): string {
  if (min === max) return formatCurrency(min, currency);
  return `${formatCurrency(min, currency)} – ${formatCurrency(max, currency)}`;
}

export function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

interface ExtractedPayload {
  checklist: ChecklistItem[];
  evaluationCriteria: EvaluationCriterion[];
  requiredDocuments: string[];
  sectionOutline: { title: string; wordLimit: number; mandatory: boolean }[];
  modeLabel: string;
}

/**
 * Single AI / Rule-Based Gateway.
 * In this browser-only runtime no live model API key is present, so all calls
 * execute deterministic rule-based extraction/drafting and label outputs honestly.
 */
export function runExtractionGateway(
  opportunity: Opportunity,
  role: Role
): { result: ExtractedPayload; log: GatewayRunLog } {
  if (!ROLE_PERMISSIONS[role].canExtract) {
    throw new Error('Your current role cannot run requirement extraction.');
  }

  const lines = opportunity.documentText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const checklist: ChecklistItem[] = [];
  const evaluationCriteria: EvaluationCriterion[] = [];
  const requiredDocuments: string[] = [];
  const sectionOutline: { title: string; wordLimit: number; mandatory: boolean }[] = [];

  let currentSection: string = 'GENERAL';
  let idx = 0;

  for (const rawLine of lines) {
    const line = rawLine.replace(/^[-*•]\s*/, '').trim();
    const upper = line.toUpperCase();

    if (/^(ELIGIBILITY|MANDATORY ELIGIBILITY|1\.\s*ELIGIBILITY)/.test(upper)) {
      currentSection = 'ELIGIBILITY';
      continue;
    }
    if (/^(REQUIRED DOCUMENTS|SUBMISSION DOCUMENTS|2\.\s*REQUIRED)/.test(upper)) {
      currentSection = 'DOCUMENT';
      continue;
    }
    if (/^(FORMATTING|FORMAT|SUBMISSION FORMAT|3\.\s*FORMAT)/.test(upper)) {
      currentSection = 'FORMATTING';
      continue;
    }
    if (/^(BUDGET|FINANCIAL|4\.\s*BUDGET)/.test(upper)) {
      currentSection = 'BUDGET';
      continue;
    }
    if (/^(EVALUATION|SCORING|5\.\s*EVALUATION)/.test(upper)) {
      currentSection = 'EVALUATION';
      continue;
    }
    if (/^(DEADLINE|KEY DATES|TIMELINE|6\.\s*DEADLINE|6\.\s*KEY)/.test(upper)) {
      currentSection = 'DEADLINE';
      continue;
    }
    if (/^(PROPOSAL STRUCTURE|REQUIRED SECTIONS|OUTLINE|7\.\s*PROPOSAL)/.test(upper)) {
      currentSection = 'OUTLINE';
      continue;
    }

    const ambiguous = /\b(tbd|may be|upon request|to be confirmed|optional|if applicable|subject to|indicative)\b/i.test(line);
    const isOptional = /\b(optional|encouraged|preferred|bonus)\b/i.test(line);

    if (currentSection === 'EVALUATION') {
      const weightMatch = line.match(/(.+?)\s*[:–—-]\s*(\d{1,3})\s*%/);
      if (weightMatch) {
        evaluationCriteria.push({
          id: makeId('eval'),
          name: weightMatch[1].replace(/^\d+\.\s*/, '').trim(),
          weight: Number(weightMatch[2]),
          sourceQuote: rawLine,
        });
        checklist.push({
          id: makeId('chk'),
          category: 'EVALUATION',
          title: `Address criterion: ${weightMatch[1].trim()} (${weightMatch[2]}%)`,
          mandatory: true,
          done: false,
          sourceQuote: rawLine,
          needsHumanReview: ambiguous,
        });
      } else if (line.length > 10) {
        checklist.push({
          id: makeId('chk'),
          category: 'EVALUATION',
          title: line,
          mandatory: !isOptional,
          done: false,
          sourceQuote: rawLine,
          needsHumanReview: true,
        });
      }
      continue;
    }

    if (currentSection === 'OUTLINE') {
      const limitMatch = line.match(/^\d*\.?\s*([^(—–-]+?)(?:\s*\((?:max|limit|up to)?\s*(\d+)\s*words?\))?\s*$/i);
      if (limitMatch && limitMatch[1].trim().length > 2) {
        sectionOutline.push({
          title: limitMatch[1].replace(/^\d+\.\s*/, '').trim(),
          wordLimit: limitMatch[2] ? Number(limitMatch[2]) : 400,
          mandatory: !isOptional,
        });
      }
      continue;
    }

    if (line.length < 10 || /^[A-Z\s]{4,}$/.test(line)) continue;

    // Fallback keyword categorization if user pasted unstructured text
    let category = currentSection as ChecklistItem['category'] | 'GENERAL';
    if (category === 'GENERAL') {
      if (/\b(eligib|years? operating|registered|certif|iso|must be|ngo|audit)\b/i.test(line)) {
        category = 'ELIGIBILITY';
      } else if (/\b(attach|document|certificate|statement|cv|letter|budget sheet)\b/i.test(line)) {
        category = 'DOCUMENT';
      } else if (/\b(pdf|font|word limit|margin|page limit|english|bangla|format)\b/i.test(line)) {
        category = 'FORMATTING';
      } else if (/\b(budget|usd|eur|bdt|ceiling|overhead|co-fund|cost)\b/i.test(line)) {
        category = 'BUDGET';
      } else if (/\b(deadline|due|submit by|closing|result date|notification)\b/i.test(line)) {
        category = 'DEADLINE';
      } else if (/\d{1,3}%/.test(line)) {
        category = 'EVALUATION';
        const m = line.match(/(.+?)\s*[:–—-]\s*(\d{1,3})\s*%/);
        if (m) {
          evaluationCriteria.push({
            id: makeId('eval'),
            name: m[1].trim(),
            weight: Number(m[2]),
            sourceQuote: rawLine,
          });
        }
      } else {
        continue;
      }
    }

    if (category === 'DOCUMENT') {
      requiredDocuments.push(line);
    }

    idx += 1;
    checklist.push({
      id: `chk-${opportunity.id}-${idx}`,
      category,
      title: line.replace(/^\d+\.\s*/, ''),
      mandatory: !isOptional,
      done: false,
      sourceQuote: rawLine,
      needsHumanReview: ambiguous,
    });
  }

  // Fallback section outline when pasted notice lacks an explicit section outline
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
    id: makeId('gw'),
    timestamp: new Date().toISOString(),
    task: 'EXTRACT_REQUIREMENTS',
    mode: 'RULE_BASED_FALLBACK',
    actorRole: role,
    opportunityId: opportunity.id,
    inputChars: opportunity.documentText.length,
    outputSummary: `Extracted ${checklist.length} checklist items, ${evaluationCriteria.length} evaluation criteria, ${sectionOutline.length} sections.`,
  };

  return {
    result: {
      checklist,
      evaluationCriteria,
      requiredDocuments,
      sectionOutline,
      modeLabel: RULE_BASED_LABEL,
    },
    log,
  };
}

export function evaluateFitGateway(
  opportunity: Opportunity,
  profile: OrgProfile,
  role: Role
): { fit: FitVerdict; log: GatewayRunLog } {
  const reasons: FitReason[] = [];
  const gaps: string[] = [];

  const eligItems = opportunity.checklist.filter((c) => c.category === 'ELIGIBILITY');
  const sourceItems = eligItems.length > 0 ? eligItems : opportunity.checklist.slice(0, 4);

  const lowerCerts = profile.certifications.map((c) => c.toLowerCase());
  const lowerPolicies = profile.policies.map((p) => p.toLowerCase());
  const lowerSectors = profile.sectors.map((s) => s.toLowerCase());
  const lowerRegs = profile.registrationNumbers.join(' ').toLowerCase();

  let matchCount = 0;
  let hardGapCount = 0;

  for (const item of sourceItems) {
    const t = item.title.toLowerCase();
    const quote = item.sourceQuote;

    // Minimum years operating check
    const yearsMatch = t.match(/minimum\s+(\d+)\s+years|at least\s+(\d+)\s+years|(\d+)\+\s+years/);
    if (yearsMatch) {
      const requiredYears = Number(yearsMatch[1] || yearsMatch[2] || yearsMatch[3]);
      if (profile.yearsOperating >= requiredYears) {
        matchCount++;
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'MATCH',
          detail: `Organization profile reports ${profile.yearsOperating} years operating (meets ${requiredYears}-year requirement).`,
          sourceQuote: quote,
          profileField: 'yearsOperating',
        });
      } else {
        hardGapCount++;
        gaps.push(`Need ${requiredYears} years operating; profile shows ${profile.yearsOperating} years (consider consortium partner).`);
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'GAP',
          detail: `Profile shows ${profile.yearsOperating} years operating, below the required ${requiredYears} years.`,
          sourceQuote: quote,
          profileField: 'yearsOperating',
        });
      }
      continue;
    }

    // ISO 27001 / ISO 9001 check
    if (t.includes('iso 27001')) {
      const hasIso = lowerCerts.some((c) => c.includes('iso 27001'));
      if (hasIso) {
        matchCount++;
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'MATCH',
          detail: 'ISO 27001 is listed in organization certifications.',
          sourceQuote: quote,
          profileField: 'certifications',
        });
      } else {
        hardGapCount++;
        gaps.push('Missing ISO 27001 certification required by the notice.');
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'GAP',
          detail: `Profile certifications (${profile.certifications.join(', ') || 'none'}) do not include ISO 27001.`,
          sourceQuote: quote,
          profileField: 'certifications',
        });
      }
      continue;
    }

    // Registration / legal entity check
    if (t.includes('registered') || t.includes('ngo') || t.includes('legal entity')) {
      if (profile.registrationNumbers.length > 0) {
        matchCount++;
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'MATCH',
          detail: `Registered as ${profile.legalType} (${profile.registrationNumbers.join(', ')}).`,
          sourceQuote: quote,
          profileField: 'registrationNumbers',
        });
      } else {
        hardGapCount++;
        gaps.push('Missing legal registration number in Organization Profile.');
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'MISSING_PROFILE',
          detail: 'No registration numbers found in Organization Profile.',
          sourceQuote: quote,
          profileField: 'registrationNumbers',
        });
      }
      continue;
    }

    // Audited financial statements check
    const auditMatch = t.match(/(\d+)\s+years?.*audit|audit.*(\d+)\s+years?/);
    if (auditMatch || t.includes('audited financial')) {
      const requiredAuditYears = auditMatch ? Number(auditMatch[1] || auditMatch[2]) : 2;
      if (profile.auditedYears >= requiredAuditYears) {
        matchCount++;
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'MATCH',
          detail: `Profile documents ${profile.auditedYears} consecutive years of external audits (meets ${requiredAuditYears}).`,
          sourceQuote: quote,
          profileField: 'auditedYears',
        });
      } else {
        hardGapCount++;
        gaps.push(`Need ${requiredAuditYears} years of audited financials; profile has ${profile.auditedYears}.`);
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'GAP',
          detail: `Profile has ${profile.auditedYears} audited year(s), below ${requiredAuditYears}.`,
          sourceQuote: quote,
          profileField: 'auditedYears',
        });
      }
      continue;
    }

    // Safeguarding / PSEA policy check
    if (t.includes('safeguarding') || t.includes('psea')) {
      const hasPolicy = lowerPolicies.some((p) => p.includes('safeguarding') || p.includes('psea'));
      if (hasPolicy) {
        matchCount++;
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'MATCH',
          detail: 'Active Safeguarding & PSEA policy recorded in Organization Profile.',
          sourceQuote: quote,
          profileField: 'policies',
        });
      } else {
        hardGapCount++;
        gaps.push('Missing active Safeguarding / PSEA policy in Organization Profile.');
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'GAP',
          detail: 'No Safeguarding or PSEA policy listed in Organization Profile.',
          sourceQuote: quote,
          profileField: 'policies',
        });
      }
      continue;
    }

    // Health / digital / south asia / Bangladesh experience
    if (t.includes('health') || t.includes('digital') || t.includes('south asia') || t.includes('bangladesh')) {
      const sectorHit =
        lowerSectors.some((s) => s.includes('health') || s.includes('digital')) ||
        profile.operatingCountries.some((c) => c.toLowerCase().includes('bangladesh'));
      if (sectorHit && profile.pastProjects.length > 0) {
        matchCount++;
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'MATCH',
          detail: `Active in ${profile.operatingCountries.join(', ')} with ${profile.pastProjects.length} documented projects in ${profile.sectors.join(', ')}.`,
          sourceQuote: quote,
          profileField: 'pastProjects',
        });
      } else {
        reasons.push({
          id: makeId('fit'),
          criterion: item.title,
          status: 'REVIEW',
          detail: 'Verify sector and country match manually against past project records.',
          sourceQuote: quote,
          profileField: 'sectors',
        });
      }
      continue;
    }

    // EU VAT / CMMI check if pasted custom docs mention it
    if (t.includes('eu vat') && !lowerRegs.includes('eu')) {
      hardGapCount++;
      gaps.push('Missing EU VAT registration listed in notice.');
      reasons.push({
        id: makeId('fit'),
        criterion: item.title,
        status: 'GAP',
        detail: 'Organization Profile does not contain an EU VAT registration.',
        sourceQuote: quote,
        profileField: 'registrationNumbers',
      });
      continue;
    }

    reasons.push({
      id: makeId('fit'),
      criterion: item.title,
      status: 'REVIEW',
      detail: 'Requires human confirmation against supporting evidence.',
      sourceQuote: quote,
    });
  }

  const totalChecked = Math.max(1, reasons.length);
  const rawScore = Math.round(((matchCount * 100) + ((totalChecked - matchCount - hardGapCount) * 55)) / totalChecked);
  const score = Math.max(10, Math.min(100, rawScore));

  let verdict: FitVerdict['verdict'] = 'ELIGIBLE';
  let summary = 'All checked eligibility criteria match the Organization Profile.';
  if (hardGapCount >= 3 || score < 40) {
    verdict = 'NOT_ELIGIBLE';
    summary = `${hardGapCount} critical eligibility gap(s) detected against the Organization Profile.`;
  } else if (hardGapCount > 0) {
    verdict = 'PARTIALLY_ELIGIBLE';
    summary = `Partially eligible with ${hardGapCount} named gap(s) requiring action or a consortium partner.`;
  }

  const log: GatewayRunLog = {
    id: makeId('gw'),
    timestamp: new Date().toISOString(),
    task: 'EVALUATE_FIT',
    mode: 'RULE_BASED_FALLBACK',
    actorRole: role,
    opportunityId: opportunity.id,
    inputChars: opportunity.checklist.length,
    outputSummary: `Fit verdict: ${verdict} (${score}/100), ${gaps.length} gap(s).`,
  };

  return {
    fit: {
      verdict,
      score,
      summary,
      reasons,
      gaps,
      evaluatedAt: new Date().toISOString(),
      modeLabel: RULE_BASED_LABEL,
    },
    log,
  };
}

export function generateDraftGateway(
  opportunity: Opportunity,
  profile: OrgProfile,
  library: AnswerLibraryItem[],
  defaultAssigneeId: string | null,
  role: Role
): { sections: ProposalSection[]; log: GatewayRunLog } {
  if (!ROLE_PERMISSIONS[role].canGenerateDraft) {
    throw new Error('Your current role cannot generate proposal drafts.');
  }

  const outline =
    opportunity.sectionOutline.length > 0
      ? opportunity.sectionOutline
      : [
          { title: 'Executive Summary', wordLimit: 300, mandatory: true },
          { title: 'Organization Profile & Track Record', wordLimit: 450, mandatory: true },
          { title: 'Technical Approach & Implementation Plan', wordLimit: 500, mandatory: true },
          { title: 'Safeguarding & Compliance Controls', wordLimit: 350, mandatory: true },
          { title: 'Budget Narrative & Sustainability', wordLimit: 350, mandatory: true },
        ];

  const findLib = (keywords: string[]) =>
    library.find((item) => {
      const hay = `${item.title} ${item.category} ${item.tags.join(' ')}`.toLowerCase();
      return keywords.some((kw) => hay.includes(kw));
    });

  const sections: ProposalSection[] = outline.map((spec, i) => {
    const titleLower = spec.title.toLowerCase();
    const paragraphs: ProposalParagraph[] = [];

    if (titleLower.includes('executive') || titleLower.includes('summary')) {
      paragraphs.push({
        id: makeId('p'),
        text: `${profile.name} (${profile.localName}) submits this proposal in response to "${opportunity.title}" issued by ${opportunity.funder}. Operating for ${profile.yearsOperating} years across ${profile.operatingCountries.join(', ')}, our team of ${profile.teamSize} staff delivers practical digital health systems grounded in local community needs.`,
        sourceType: 'PROFILE',
        sourceLabel: 'Organization Profile',
      });
      paragraphs.push({
        id: makeId('p'),
        text: `Planned request within ${formatBudgetRange(opportunity.budgetMin, opportunity.budgetMax, opportunity.currency)} targets [NEEDED: confirm exact target districts and primary beneficiary count]. Rule-based draft prepared for human editing and verification before review.`,
        sourceType: 'RULE_BASED_DRAFT',
        sourceLabel: 'Rule-based fallback - not AI-generated.',
      });
    } else if (titleLower.includes('organization') || titleLower.includes('track') || titleLower.includes('capacity') || titleLower.includes('experience')) {
      const lib = findLib(['overview', 'organization', 'track']);
      if (lib) {
        paragraphs.push({
          id: makeId('p'),
          text: lib.content,
          sourceType: 'ANSWER_LIBRARY',
          sourceLabel: `Answer Library: ${lib.title}`,
          libraryAnswerId: lib.id,
          libraryAnswerTitle: lib.title,
          librarySnapshotVersion: lib.version,
        });
      }
      const projectsText = profile.pastProjects
        .slice(0, 3)
        .map((p) => `${p.name} (${p.funder}, ${p.year}, $${p.valueUsd.toLocaleString()})`)
        .join('; ');
      paragraphs.push({
        id: makeId('p'),
        text: `Legal status: ${profile.legalType}, registered under ${profile.registrationNumbers.join(', ')}. Audited financials cover ${profile.auditedYears} consecutive years (annual budget approx. $${profile.annualBudgetUsd.toLocaleString()}). Representative projects: ${projectsText}.`,
        sourceType: 'PROFILE',
        sourceLabel: 'Organization Profile',
      });
    } else if (titleLower.includes('safeguarding') || titleLower.includes('compliance') || titleLower.includes('risk') || titleLower.includes('security') || titleLower.includes('data')) {
      const lib = findLib(titleLower.includes('security') || titleLower.includes('data') ? ['privacy', 'security', 'data'] : ['safeguarding', 'psea']);
      if (lib) {
        paragraphs.push({
          id: makeId('p'),
          text: lib.content,
          sourceType: 'ANSWER_LIBRARY',
          sourceLabel: `Answer Library: ${lib.title}`,
          libraryAnswerId: lib.id,
          libraryAnswerTitle: lib.title,
          librarySnapshotVersion: lib.version,
        });
      }
      paragraphs.push({
        id: makeId('p'),
        text: `Active organizational policies: ${profile.policies.join(', ')}. Certifications on file: ${profile.certifications.join(', ') || 'None recorded'}. GrantPilot never submits proposals externally; human review approves every compliance claim.`,
        sourceType: 'PROFILE',
        sourceLabel: 'Organization Profile',
      });
    } else if (titleLower.includes('budget') || titleLower.includes('financial') || titleLower.includes('sustainability')) {
      const lib = findLib(['financial', 'audit', 'budget']);
      if (lib) {
        paragraphs.push({
          id: makeId('p'),
          text: lib.content,
          sourceType: 'ANSWER_LIBRARY',
          sourceLabel: `Answer Library: ${lib.title}`,
          libraryAnswerId: lib.id,
          libraryAnswerTitle: lib.title,
          librarySnapshotVersion: lib.version,
        });
      }
      paragraphs.push({
        id: makeId('p'),
        text: `Proposed funding window: ${formatBudgetRange(opportunity.budgetMin, opportunity.budgetMax, opportunity.currency)}. Confirm line-item totals and co-funding breakdown: [NEEDED: insert verified total budget amount and personnel/indirect cost split].`,
        sourceType: 'RULE_BASED_DRAFT',
        sourceLabel: 'Rule-based fallback - not AI-generated.',
      });
    } else if (titleLower.includes('monitoring') || titleLower.includes('evaluation') || titleLower.includes('m&e')) {
      const lib = findLib(['monitoring', 'evaluation', 'm&e']);
      if (lib) {
        paragraphs.push({
          id: makeId('p'),
          text: lib.content,
          sourceType: 'ANSWER_LIBRARY',
          sourceLabel: `Answer Library: ${lib.title}`,
          libraryAnswerId: lib.id,
          libraryAnswerTitle: lib.title,
          librarySnapshotVersion: lib.version,
        });
      }
      paragraphs.push({
        id: makeId('p'),
        text: `Project KPIs will be tracked quarterly with baseline verification before rollout: [NEEDED: add baseline indicator targets].`,
        sourceType: 'RULE_BASED_DRAFT',
        sourceLabel: 'Rule-based fallback - not AI-generated.',
      });
    } else {
      const lib = findLib(['implementation', 'localization', 'gender', 'gedsi']);
      if (lib) {
        paragraphs.push({
          id: makeId('p'),
          text: lib.content,
          sourceType: 'ANSWER_LIBRARY',
          sourceLabel: `Answer Library: ${lib.title}`,
          libraryAnswerId: lib.id,
          libraryAnswerTitle: lib.title,
          librarySnapshotVersion: lib.version,
        });
      }
      paragraphs.push({
        id: makeId('p'),
        text: `Approach for "${spec.title}" aligns with ${opportunity.funder} goals by pairing proven local field workflows with structured reporting milestones. Add site-specific execution evidence: [NEEDED: confirm delivery timeline, partner clinics, and lead engineer].`,
        sourceType: 'RULE_BASED_DRAFT',
        sourceLabel: 'Rule-based fallback - not AI-generated.',
      });
    }

    return {
      id: `sec-${opportunity.id}-${i + 1}`,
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
    id: makeId('gw'),
    timestamp: new Date().toISOString(),
    task: 'GENERATE_DRAFT',
    mode: 'RULE_BASED_FALLBACK',
    actorRole: role,
    opportunityId: opportunity.id,
    inputChars: opportunity.documentText.length,
    outputSummary: `Generated ${sections.length} proposal sections using Organization Profile + Answer Library + rule-based fallback templates.`,
  };

  return { sections, log };
}

export function computeReadiness(opp: Opportunity): ReadinessReport {
  const mandatoryChecklist = opp.checklist.filter((c) => c.mandatory);
  const doneChecklist = mandatoryChecklist.filter((c) => c.done);
  const checklistScore =
    mandatoryChecklist.length > 0
      ? Math.round((doneChecklist.length / mandatoryChecklist.length) * 30)
      : 0;

  const docItems = opp.checklist.filter((c) => c.category === 'DOCUMENT');
  const docDone = docItems.filter((c) => c.done);
  const documentsScore =
    docItems.length > 0
      ? Math.round((docDone.length / docItems.length) * 20)
      : opp.checklist.length > 0
        ? 20
        : 0;

  const mandatorySections = opp.sections.filter((s) => s.mandatory);
  const placeholders = mandatorySections.flatMap((s) =>
    s.paragraphs.flatMap((p) => findPlaceholders(p.text))
  );
  const unfilledPlaceholdersCount = placeholders.length;

  let placeholdersScore = 0;
  if (opp.sections.length > 0) {
    placeholdersScore =
      unfilledPlaceholdersCount === 0
        ? 20
        : Math.max(2, 20 - unfilledPlaceholdersCount * 4);
  }

  const approvedSections = mandatorySections.filter((s) => s.state === 'APPROVED');
  const approvalsScore =
    mandatorySections.length > 0
      ? Math.round((approvedSections.length / mandatorySections.length) * 20)
      : 0;

  const dLeft = daysUntil(opp.deadline);
  const deadlineScore =
    opp.state === 'SUBMITTED' || opp.state === 'WON' || opp.state === 'LOST'
      ? 10
      : dLeft < 0
        ? 0
        : dLeft <= 3
          ? 4
          : dLeft <= 7
            ? 7
            : 10;

  const blockers: string[] = [];
  if (opp.checklist.length === 0) {
    blockers.push('Extract requirements from the notice document.');
  }
  const undoneMandatory = mandatoryChecklist.filter((c) => !c.done);
  if (undoneMandatory.length > 0) {
    blockers.push(`${undoneMandatory.length} mandatory checklist item(s) still open.`);
  }
  const missingDocs = docItems.filter((c) => !c.done);
  if (missingDocs.length > 0) {
    blockers.push(`${missingDocs.length} required document(s) not marked complete.`);
  }
  if (mandatorySections.length === 0) {
    blockers.push('Generate the proposal draft in Proposal Studio.');
  }
  if (unfilledPlaceholdersCount > 0) {
    blockers.push(`${unfilledPlaceholdersCount} unfilled placeholder(s) must be replaced with verified facts.`);
  }
  const unapprovedSections = mandatorySections.filter((s) => s.state !== 'APPROVED');
  if (unapprovedSections.length > 0) {
    blockers.push(`${unapprovedSections.length} mandatory section(s) awaiting Reviewer approval.`);
  }
  if (dLeft < 0 && !['SUBMITTED', 'WON', 'LOST', 'WITHDRAWN'].includes(opp.state)) {
    blockers.push(`Submission deadline passed ${Math.abs(dLeft)} day(s) ago.`);
  }

  const score = Math.min(
    100,
    checklistScore + documentsScore + placeholdersScore + approvalsScore + deadlineScore
  );

  const canMoveToReady =
    mandatoryChecklist.length > 0 &&
    undoneMandatory.length === 0 &&
    mandatorySections.length > 0 &&
    unapprovedSections.length === 0 &&
    unfilledPlaceholdersCount === 0;

  return {
    score,
    breakdown: {
      checklistScore,
      checklistMax: 30,
      documentsScore,
      documentsMax: 20,
      placeholdersScore,
      placeholdersMax: 20,
      approvalsScore,
      approvalsMax: 20,
      deadlineScore,
      deadlineMax: 10,
    },
    blockers,
    canMoveToReady,
    mandatoryChecklistTotal: mandatoryChecklist.length,
    mandatoryChecklistDone: doneChecklist.length,
    mandatorySectionsTotal: mandatorySections.length,
    mandatorySectionsApproved: approvedSections.length,
    unfilledPlaceholdersCount,
    daysToDeadline: dLeft,
  };
}

export function buildProposalMarkdown(opp: Opportunity, profile: OrgProfile): string {
  const lines: string[] = [
    `# ${opp.title}`,
    '',
    `**Organization:** ${profile.name} (${profile.localName})`,
    `**Funder:** ${opp.funder}`,
    `**Type:** ${opp.type}`,
    `**Budget Range:** ${formatBudgetRange(opp.budgetMin, opp.budgetMax, opp.currency)}`,
    `**Deadline:** ${formatDateShort(opp.deadline)}`,
    `**Status:** ${opp.state}`,
    '',
    '> Draft prepared with GrantPilot (Rule-based fallback - not AI-generated). Human review and approval required prior to external submission.',
    '',
    '---',
    '',
  ];

  for (const sec of [...opp.sections].sort((a, b) => a.order - b.order)) {
    const words = countWords(sec.paragraphs.map((p) => p.text).join(' '));
    lines.push(`## ${sec.order}. ${sec.title}`);
    lines.push(`*Status: ${sec.state} | Words: ${words} / ${sec.wordLimit}*`);
    lines.push('');
    for (const p of sec.paragraphs) {
      lines.push(p.text);
      lines.push(`> *Source: ${p.sourceLabel}*`);
      lines.push('');
    }
  }

  return lines.join('\n');
}
