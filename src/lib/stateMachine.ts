import type { Opportunity, OpportunityState, Role, SectionState } from '../types/grantpilot';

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

export const OPPORTUNITY_STATE_LABELS: Record<OpportunityState, string> = {
  NEW: 'New',
  ANALYZING: 'Analyzing',
  DRAFTING: 'Drafting',
  IN_REVIEW: 'In review',
  READY: 'Ready',
  SUBMITTED: 'Submitted',
  WON: 'Won',
  LOST: 'Lost',
  WITHDRAWN: 'Withdrawn',
};

export const SECTION_STATE_LABELS: Record<SectionState, string> = {
  DRAFT: 'Draft',
  IN_REVIEW: 'In review',
  CHANGES_REQUESTED: 'Changes requested',
  APPROVED: 'Approved',
};

export const ROLE_LABELS: Record<Role, string> = {
  PROPOSAL_LEAD: 'Proposal Lead',
  WRITER: 'Writer',
  REVIEWER: 'Reviewer',
  VIEWER: 'Viewer',
};

export const ROLE_PERMISSIONS: Record<
  Role,
  {
    canCreateOpportunity: boolean;
    canExtract: boolean;
    canGenerateDraft: boolean;
    canEditSection: boolean;
    canEditChecklist: boolean;
    canAssignSection: boolean;
    canComment: boolean;
    canSubmitSectionForReview: boolean;
    canApproveSection: boolean;
    canRequestChanges: boolean;
    canTransitionOpportunity: boolean;
    canRecordSubmission: boolean;
    canEditLibrary: boolean;
    canEditProfile: boolean;
    canResetDemo: boolean;
  }
> = {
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
};

export function findPlaceholders(text: string): string[] {
  const matches = text.match(/\[NEEDED:[^\]]+\]|\[INSERT[^\]]*\]|\{\{[^}]+\}\}/gi);
  return matches ? Array.from(new Set(matches)) : [];
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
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

  const allowedTargets = OPPORTUNITY_TRANSITIONS[opp.state];
  if (!allowedTargets.includes(target)) {
    return {
      allowed: false,
      reason: `Invalid transition: ${OPPORTUNITY_STATE_LABELS[opp.state]} cannot move directly to ${OPPORTUNITY_STATE_LABELS[target]}.`,
    };
  }

  if (target === 'READY') {
    const mandatoryItems = opp.checklist.filter((c) => c.mandatory);
    const undone = mandatoryItems.filter((c) => !c.done);
    if (undone.length > 0) {
      return {
        allowed: false,
        reason: `Cannot mark Ready: ${undone.length} mandatory checklist item(s) still incomplete.`,
      };
    }

    const mandatorySections = opp.sections.filter((s) => s.mandatory);
    if (mandatorySections.length === 0) {
      return {
        allowed: false,
        reason: 'Cannot mark Ready: generate proposal sections first.',
      };
    }

    const unapproved = mandatorySections.filter((s) => s.state !== 'APPROVED');
    if (unapproved.length > 0) {
      return {
        allowed: false,
        reason: `Cannot mark Ready: ${unapproved.length} mandatory section(s) not yet approved by a Reviewer.`,
      };
    }

    const placeholders = mandatorySections.flatMap((s) =>
      s.paragraphs.flatMap((p) => findPlaceholders(p.text))
    );
    if (placeholders.length > 0) {
      return {
        allowed: false,
        reason: `Cannot mark Ready: ${placeholders.length} unfilled placeholder(s) remain in mandatory sections.`,
      };
    }
  }

  if (target === 'SUBMITTED' && !opp.submission) {
    return {
      allowed: false,
      reason: 'Use "Record submission" with date and reference number. GrantPilot never submits externally.',
    };
  }

  return { allowed: true };
}

export function validateSectionTransition(
  current: SectionState,
  target: SectionState,
  role: Role
): { allowed: boolean; reason?: string } {
  const allowedTargets = SECTION_TRANSITIONS[current];
  if (!allowedTargets.includes(target)) {
    return {
      allowed: false,
      reason: `Invalid section transition: ${SECTION_STATE_LABELS[current]} cannot move to ${SECTION_STATE_LABELS[target]}.`,
    };
  }

  if (target === 'APPROVED' && !ROLE_PERMISSIONS[role].canApproveSection) {
    return {
      allowed: false,
      reason: 'Only Reviewer role can approve sections. Switch role to Reviewer to approve.',
    };
  }

  if (target === 'CHANGES_REQUESTED' && !ROLE_PERMISSIONS[role].canRequestChanges) {
    return {
      allowed: false,
      reason: 'Only Reviewer role can request changes on sections.',
    };
  }

  if (target === 'IN_REVIEW' && !ROLE_PERMISSIONS[role].canSubmitSectionForReview) {
    return {
      allowed: false,
      reason: `Role "${ROLE_LABELS[role]}" cannot submit sections for review.`,
    };
  }

  if (target === 'DRAFT' && !ROLE_PERMISSIONS[role].canEditSection) {
    return {
      allowed: false,
      reason: `Role "${ROLE_LABELS[role]}" cannot return sections to Draft.`,
    };
  }

  return { allowed: true };
}
