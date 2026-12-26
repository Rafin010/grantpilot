import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createSeedState } from '../data/seed';
import {
  evaluateFitGateway,
  generateDraftGateway,
  makeId,
  runExtractionGateway,
} from '../lib/engine';
import {
  OPPORTUNITY_STATE_LABELS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  SECTION_STATE_LABELS,
  validateOpportunityTransition,
  validateSectionTransition,
} from '../lib/stateMachine';
import type {
  AnswerLibraryItem,
  AuditEvent,
  Currency,
  GrantPilotState,
  Opportunity,
  OpportunityState,
  OpportunityType,
  OrgProfile,
  ProposalParagraph,
  Role,
  SectionState,
  ToastMessage,
} from '../types/grantpilot';

const STORAGE_KEY = 'grantpilot_demo_state_v1';

function loadInitialState(): GrantPilotState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as GrantPilotState;
    if (!parsed || !Array.isArray(parsed.opportunities) || !parsed.profile) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

interface NewOpportunityInput {
  title: string;
  funder: string;
  type: OpportunityType;
  currency: Currency;
  budgetMin: number;
  budgetMax: number;
  deadline: string;
  internalReviewDeadline: string;
  eligibilitySummary: string;
  documentText: string;
}

interface StoreContextValue {
  state: GrantPilotState;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (type: ToastMessage['type'], title: string, description?: string) => void;
  activeActorName: string;
  permissions: (typeof ROLE_PERMISSIONS)[Role];
  setActiveRole: (role: Role) => void;
  addOpportunity: (input: NewOpportunityInput) => Opportunity | null;
  extractAndEvaluate: (oppId: string) => void;
  addGapAsTask: (oppId: string, gapText: string, sourceQuote: string) => void;
  toggleChecklistItem: (oppId: string, itemId: string) => void;
  generateDraft: (oppId: string) => void;
  updateParagraph: (oppId: string, sectionId: string, paragraphId: string, newText: string) => void;
  insertLibraryAnswerIntoSection: (oppId: string, sectionId: string, answerId: string) => void;
  assignSection: (oppId: string, sectionId: string, teammateId: string | null) => void;
  addSectionComment: (oppId: string, sectionId: string, text: string) => void;
  transitionSection: (oppId: string, sectionId: string, target: SectionState, commentText?: string) => boolean;
  transitionOpportunity: (oppId: string, target: OpportunityState) => boolean;
  recordSubmission: (oppId: string, submittedDate: string, referenceNumber: string, notes: string) => boolean;
  addLibraryItem: (item: Omit<AnswerLibraryItem, 'id' | 'version' | 'updatedAt' | 'approvedBy'>) => void;
  updateLibraryItem: (id: string, updates: Partial<Pick<AnswerLibraryItem, 'title' | 'category' | 'tags' | 'content'>>) => void;
  deleteLibraryItem: (id: string) => void;
  updateProfile: (profile: OrgProfile) => void;
  resetDemoData: () => void;
  exportAllJson: () => void;
}

const GrantStoreContext = createContext<StoreContextValue | null>(null);

export const GrantStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<GrantPilotState>(loadInitialState);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const activeActorName = useMemo(() => {
    const match = state.teammates.find((t) => t.role === state.activeRole);
    return match ? match.name : ROLE_LABELS[state.activeRole];
  }, [state.activeRole, state.teammates]);

  const permissions = useMemo(() => ROLE_PERMISSIONS[state.activeRole], [state.activeRole]);

  const pushAudit = useCallback(
    (
      prev: GrantPilotState,
      entry: Omit<AuditEvent, 'id' | 'timestamp' | 'actor' | 'role'>
    ): AuditEvent[] => {
      const actor =
        prev.teammates.find((t) => t.role === prev.activeRole)?.name || ROLE_LABELS[prev.activeRole];
      const next: AuditEvent = {
        id: makeId('aud'),
        timestamp: new Date().toISOString(),
        actor,
        role: prev.activeRole,
        ...entry,
      };
      return [next, ...prev.auditTrail].slice(0, 250);
    },
    []
  );

  const setActiveRole = useCallback(
    (role: Role) => {
      setState((prev) => ({
        ...prev,
        activeRole: role,
        auditTrail: pushAudit(prev, {
          action: 'ROLE_SWITCHED',
          entityType: 'GOVERNANCE',
          status: 'INFO',
          details: `Switched active workspace role from ${ROLE_LABELS[prev.activeRole]} to ${ROLE_LABELS[role]}.`,
        }),
      }));
      notify('info', `Role switched to ${ROLE_LABELS[role]}`);
    },
    [notify, pushAudit]
  );

  const addOpportunity = useCallback(
    (input: NewOpportunityInput): Opportunity | null => {
      if (!ROLE_PERMISSIONS[state.activeRole].canCreateOpportunity) {
        notify('error', 'Permission denied', 'Only Proposal Lead can add new opportunities.');
        return null;
      }

      const now = new Date().toISOString();
      const newOpp: Opportunity = {
        id: makeId('opp'),
        title: input.title.trim(),
        funder: input.funder.trim(),
        type: input.type,
        state: 'NEW',
        currency: input.currency,
        budgetMin: input.budgetMin,
        budgetMax: input.budgetMax,
        deadline: input.deadline,
        internalReviewDeadline: input.internalReviewDeadline || input.deadline,
        eligibilitySummary: input.eligibilitySummary.trim() || 'Pasted notice ready for extraction.',
        documentText: input.documentText.trim(),
        simulated: true,
        checklist: [],
        evaluationCriteria: [],
        requiredDocuments: [],
        sectionOutline: [],
        fit: {
          verdict: 'NOT_EVALUATED',
          score: 0,
          summary: 'Run "Extract requirements" to evaluate eligibility against the Organization Profile.',
          reasons: [],
          gaps: [],
          evaluatedAt: '',
          modeLabel: '',
        },
        sections: [],
        noticeReceivedAt: now,
        timeline: [
          {
            id: makeId('tl'),
            type: 'CREATED',
            message: 'Opportunity added manually from pasted document text.',
            actor: activeActorName,
            timestamp: now,
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        opportunities: [newOpp, ...prev.opportunities],
        auditTrail: pushAudit(prev, {
          action: 'OPPORTUNITY_CREATED',
          entityType: 'OPPORTUNITY',
          entityId: newOpp.id,
          entityTitle: newOpp.title,
          status: 'OK',
          details: `Added ${newOpp.type} from ${newOpp.funder}.`,
        }),
      }));
      notify('success', 'Opportunity added', `"${newOpp.title}" is now in your inbox.`);
      return newOpp;
    },
    [activeActorName, notify, pushAudit, state.activeRole]
  );

  const extractAndEvaluate = useCallback(
    (oppId: string) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canExtract) {
        notify('error', 'Permission denied', 'Switch to Proposal Lead or Writer to extract requirements.');
        return;
      }

      const opp = state.opportunities.find((o) => o.id === oppId);
      if (!opp) return;

      const { result, log: extractLog } = runExtractionGateway(opp, state.activeRole);
      const enrichedOpp: Opportunity = {
        ...opp,
        checklist: result.checklist,
        evaluationCriteria: result.evaluationCriteria,
        requiredDocuments: result.requiredDocuments,
        sectionOutline: result.sectionOutline,
        extractedAt: new Date().toISOString(),
        extractionModeLabel: result.modeLabel,
      };
      const { fit, log: fitLog } = evaluateFitGateway(enrichedOpp, state.profile, state.activeRole);
      const now = new Date().toISOString();
      const nextState: OpportunityState = opp.state === 'NEW' ? 'ANALYZING' : opp.state;

      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id !== oppId
            ? o
            : {
                ...enrichedOpp,
                fit,
                state: nextState,
                timeline: [
                  {
                    id: makeId('tl'),
                    type: 'EXTRACTED',
                    message: `Extracted ${result.checklist.length} requirements and ${result.evaluationCriteria.length} evaluation criteria (Rule-based fallback - not AI-generated).`,
                    actor: activeActorName,
                    timestamp: now,
                  },
                  {
                    id: makeId('tl'),
                    type: 'FIT_CHECKED',
                    message: `Fit verdict: ${fit.verdict.replace(/_/g, ' ')} (${fit.score}/100).`,
                    actor: activeActorName,
                    timestamp: now,
                  },
                  ...o.timeline,
                ],
              }
        ),
        gatewayLogs: [fitLog, extractLog, ...prev.gatewayLogs].slice(0, 100),
        auditTrail: pushAudit(prev, {
          action: 'REQUIREMENTS_EXTRACTED',
          entityType: 'OPPORTUNITY',
          entityId: oppId,
          entityTitle: opp.title,
          status: 'OK',
          details: `Extracted ${result.checklist.length} items via rule-based fallback. Fit: ${fit.verdict} (${fit.score}/100).`,
        }),
      }));

      notify(
        'success',
        `Extracted ${result.checklist.length} requirements`,
        `Fit verdict: ${fit.verdict.replace(/_/g, ' ')} (${fit.score}/100). Rule-based fallback.`
      );
    },
    [activeActorName, notify, pushAudit, state.activeRole, state.opportunities, state.profile]
  );

  const addGapAsTask = useCallback(
    (oppId: string, gapText: string, sourceQuote: string) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canEditChecklist) {
        notify('error', 'Permission denied', 'Current role cannot add checklist tasks.');
        return;
      }

      setState((prev) => {
        const opp = prev.opportunities.find((o) => o.id === oppId);
        if (!opp) return prev;
        const alreadyExists = opp.checklist.some(
          (c) => c.title.toLowerCase().includes(gapText.toLowerCase().slice(0, 28))
        );
        if (alreadyExists) {
          return prev;
        }
        return {
          ...prev,
          opportunities: prev.opportunities.map((o) =>
            o.id !== oppId
              ? o
              : {
                  ...o,
                  checklist: [
                    ...o.checklist,
                    {
                      id: makeId('gap'),
                      category: 'ELIGIBILITY',
                      title: `Resolve gap: ${gapText}`,
                      mandatory: true,
                      done: false,
                      sourceQuote,
                      needsHumanReview: true,
                      fromGap: true,
                    },
                  ],
                }
          ),
          auditTrail: pushAudit(prev, {
            action: 'GAP_TASK_CREATED',
            entityType: 'CHECKLIST',
            entityId: oppId,
            entityTitle: opp.title,
            status: 'OK',
            details: `Created mandatory task from eligibility gap: ${gapText}`,
          }),
        };
      });
      notify('success', 'Gap added as mandatory task');
    },
    [notify, pushAudit, state.activeRole]
  );

  const toggleChecklistItem = useCallback(
    (oppId: string, itemId: string) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canEditChecklist) {
        notify('error', 'Permission denied', 'Current role cannot update checklist items.');
        return;
      }

      setState((prev) => {
        const opp = prev.opportunities.find((o) => o.id === oppId);
        const item = opp?.checklist.find((c) => c.id === itemId);
        if (!opp || !item) return prev;
        const newDone = !item.done;
        return {
          ...prev,
          opportunities: prev.opportunities.map((o) =>
            o.id !== oppId
              ? o
              : {
                  ...o,
                  checklist: o.checklist.map((c) =>
                    c.id === itemId ? { ...c, done: newDone } : c
                  ),
                }
          ),
          auditTrail: pushAudit(prev, {
            action: newDone ? 'CHECKLIST_COMPLETED' : 'CHECKLIST_REOPENED',
            entityType: 'CHECKLIST',
            entityId: oppId,
            entityTitle: opp.title,
            status: 'OK',
            details: `${newDone ? 'Completed' : 'Reopened'}: "${item.title}"`,
          }),
        };
      });
    },
    [notify, pushAudit, state.activeRole]
  );

  const generateDraft = useCallback(
    (oppId: string) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canGenerateDraft) {
        notify('error', 'Permission denied', 'Switch to Proposal Lead or Writer to generate drafts.');
        return;
      }

      const opp = state.opportunities.find((o) => o.id === oppId);
      if (!opp) return;

      const defaultAssignee = state.teammates.find((t) => t.role === 'WRITER')?.id || null;
      const { sections, log } = generateDraftGateway(
        opp,
        state.profile,
        state.library,
        defaultAssignee,
        state.activeRole
      );
      const now = new Date().toISOString();
      const nextState: OpportunityState =
        opp.state === 'NEW' || opp.state === 'ANALYZING' ? 'DRAFTING' : opp.state;

      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id !== oppId
            ? o
            : {
                ...o,
                state: nextState,
                sections,
                timeline: [
                  {
                    id: makeId('tl'),
                    type: 'DRAFT_GENERATED',
                    message: `Generated ${sections.length} proposal sections (Rule-based fallback - not AI-generated).`,
                    actor: activeActorName,
                    timestamp: now,
                  },
                  ...o.timeline,
                ],
              }
        ),
        gatewayLogs: [log, ...prev.gatewayLogs].slice(0, 100),
        auditTrail: pushAudit(prev, {
          action: 'DRAFT_GENERATED',
          entityType: 'OPPORTUNITY',
          entityId: oppId,
          entityTitle: opp.title,
          status: 'OK',
          details: `Generated ${sections.length} sections from profile, answer library, and rule-based fallback.`,
        }),
      }));

      notify(
        'success',
        'Proposal draft generated',
        `${sections.length} sections ready. Rule-based fallback - verify all placeholders.`
      );
    },
    [activeActorName, notify, pushAudit, state.activeRole, state.library, state.opportunities, state.profile, state.teammates]
  );

  const updateParagraph = useCallback(
    (oppId: string, sectionId: string, paragraphId: string, newText: string) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canEditSection) {
        notify('error', 'Permission denied', 'Only Proposal Lead or Writer can edit draft text.');
        return;
      }

      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id !== oppId
            ? o
            : {
                ...o,
                sections: o.sections.map((s) =>
                  s.id !== sectionId
                    ? s
                    : {
                        ...s,
                        updatedAt: new Date().toISOString(),
                        paragraphs: s.paragraphs.map((p) =>
                          p.id !== paragraphId
                            ? p
                            : {
                                ...p,
                                text: newText,
                                sourceType: p.sourceType === 'ANSWER_LIBRARY' ? 'ANSWER_LIBRARY' : 'HUMAN_EDITED',
                                sourceLabel:
                                  p.sourceType === 'ANSWER_LIBRARY'
                                    ? `${p.sourceLabel} (edited)`
                                    : 'Human edited',
                              }
                        ),
                      }
                ),
              }
        ),
      }));
    },
    [notify, state.activeRole]
  );

  const insertLibraryAnswerIntoSection = useCallback(
    (oppId: string, sectionId: string, answerId: string) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canEditSection) {
        notify('error', 'Permission denied', 'Only Proposal Lead or Writer can insert library answers.');
        return;
      }

      const answer = state.library.find((a) => a.id === answerId);
      if (!answer) return;

      const paragraph: ProposalParagraph = {
        id: makeId('p'),
        text: answer.content,
        sourceType: 'ANSWER_LIBRARY',
        sourceLabel: `Answer Library: ${answer.title}`,
        libraryAnswerId: answer.id,
        libraryAnswerTitle: answer.title,
        librarySnapshotVersion: answer.version,
      };

      setState((prev) => {
        const opp = prev.opportunities.find((o) => o.id === oppId);
        return {
          ...prev,
          opportunities: prev.opportunities.map((o) =>
            o.id !== oppId
              ? o
              : {
                  ...o,
                  sections: o.sections.map((s) =>
                    s.id !== sectionId
                      ? s
                      : {
                          ...s,
                          paragraphs: [...s.paragraphs, paragraph],
                          updatedAt: new Date().toISOString(),
                        }
                  ),
                }
          ),
          auditTrail: pushAudit(prev, {
            action: 'LIBRARY_ANSWER_INSERTED',
            entityType: 'SECTION',
            entityId: sectionId,
            entityTitle: opp?.title,
            status: 'OK',
            details: `Inserted "${answer.title}" (v${answer.version}) into section.`,
          }),
        };
      });

      notify('success', 'Answer inserted', `"${answer.title}" snapshot recorded.`);
    },
    [notify, pushAudit, state.activeRole, state.library]
  );

  const assignSection = useCallback(
    (oppId: string, sectionId: string, teammateId: string | null) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canAssignSection) {
        notify('error', 'Permission denied', 'Only Proposal Lead can assign sections.');
        return;
      }

      setState((prev) => {
        const opp = prev.opportunities.find((o) => o.id === oppId);
        const tm = prev.teammates.find((t) => t.id === teammateId);
        return {
          ...prev,
          opportunities: prev.opportunities.map((o) =>
            o.id !== oppId
              ? o
              : {
                  ...o,
                  sections: o.sections.map((s) =>
                    s.id !== sectionId ? s : { ...s, assigneeId: teammateId }
                  ),
                }
          ),
          auditTrail: pushAudit(prev, {
            action: 'SECTION_ASSIGNED',
            entityType: 'SECTION',
            entityId: sectionId,
            entityTitle: opp?.title,
            status: 'INFO',
            details: `Assigned section to ${tm ? tm.name : 'Unassigned'}.`,
          }),
        };
      });
      notify('info', 'Section assignment updated');
    },
    [notify, pushAudit, state.activeRole]
  );

  const addSectionComment = useCallback(
    (oppId: string, sectionId: string, text: string) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canComment) {
        notify('error', 'Permission denied', 'Viewer role is read-only.');
        return;
      }
      const trimmed = text.trim();
      if (!trimmed) return;

      const actorObj = state.teammates.find((t) => t.role === state.activeRole);
      const comment = {
        id: makeId('cmt'),
        authorId: actorObj?.id || 'role-user',
        authorName: actorObj?.name || ROLE_LABELS[state.activeRole],
        authorRole: state.activeRole,
        text: trimmed,
        createdAt: new Date().toISOString(),
        actionTag: 'COMMENT' as const,
      };

      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id !== oppId
            ? o
            : {
                ...o,
                sections: o.sections.map((s) =>
                  s.id !== sectionId ? s : { ...s, comments: [...s.comments, comment] }
                ),
              }
        ),
        auditTrail: pushAudit(prev, {
          action: 'COMMENT_ADDED',
          entityType: 'SECTION',
          entityId: sectionId,
          status: 'INFO',
          details: trimmed.slice(0, 120),
        }),
      }));
      notify('success', 'Comment posted');
    },
    [notify, pushAudit, state.activeRole, state.teammates]
  );

  const transitionSection = useCallback(
    (oppId: string, sectionId: string, target: SectionState, commentText?: string): boolean => {
      const opp = state.opportunities.find((o) => o.id === oppId);
      const sec = opp?.sections.find((s) => s.id === sectionId);
      if (!opp || !sec) return false;

      const check = validateSectionTransition(sec.state, target, state.activeRole);
      if (!check.allowed) {
        setState((prev) => ({
          ...prev,
          auditTrail: pushAudit(prev, {
            action: 'SECTION_TRANSITION_REJECTED',
            entityType: 'SECTION',
            entityId: sectionId,
            entityTitle: sec.title,
            status: 'REJECTED',
            details: check.reason || 'Transition rejected.',
          }),
        }));
        notify('error', 'Action blocked', check.reason);
        return false;
      }

      const now = new Date().toISOString();
      const actorObj = state.teammates.find((t) => t.role === state.activeRole);

      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id !== oppId
            ? o
            : {
                ...o,
                sections: o.sections.map((s) => {
                  if (s.id !== sectionId) return s;
                  const newComments = [...s.comments];
                  if (commentText && commentText.trim()) {
                    newComments.push({
                      id: makeId('cmt'),
                      authorId: actorObj?.id || 'role-user',
                      authorName: actorObj?.name || ROLE_LABELS[prev.activeRole],
                      authorRole: prev.activeRole,
                      text: commentText.trim(),
                      createdAt: now,
                      actionTag:
                        target === 'APPROVED'
                          ? 'APPROVAL'
                          : target === 'CHANGES_REQUESTED'
                            ? 'CHANGES_REQUESTED'
                            : 'COMMENT',
                    });
                  }
                  return {
                    ...s,
                    state: target,
                    updatedAt: now,
                    comments: newComments,
                    approvedAt: target === 'APPROVED' ? now : s.approvedAt,
                    approvedBy: target === 'APPROVED' ? actorObj?.name || ROLE_LABELS[prev.activeRole] : s.approvedBy,
                  };
                }),
                timeline: [
                  {
                    id: makeId('tl'),
                    type: 'SECTION_UPDATE',
                    message: `Section "${sec.title}" moved to ${SECTION_STATE_LABELS[target]}.`,
                    actor: activeActorName,
                    timestamp: now,
                  },
                  ...o.timeline,
                ],
              }
        ),
        auditTrail: pushAudit(prev, {
          action: `SECTION_${target}`,
          entityType: 'SECTION',
          entityId: sectionId,
          entityTitle: sec.title,
          status: 'OK',
          details: `Moved "${sec.title}" from ${SECTION_STATE_LABELS[sec.state]} to ${SECTION_STATE_LABELS[target]}.`,
        }),
      }));

      notify('success', `Section marked ${SECTION_STATE_LABELS[target]}`);
      return true;
    },
    [activeActorName, notify, pushAudit, state.activeRole, state.opportunities, state.teammates]
  );

  const transitionOpportunity = useCallback(
    (oppId: string, target: OpportunityState): boolean => {
      const opp = state.opportunities.find((o) => o.id === oppId);
      if (!opp) return false;

      const check = validateOpportunityTransition(opp, target, state.activeRole);
      if (!check.allowed) {
        setState((prev) => ({
          ...prev,
          opportunities: prev.opportunities.map((o) =>
            o.id !== oppId
              ? o
              : {
                  ...o,
                  timeline: [
                    {
                      id: makeId('tl'),
                      type: 'ERROR',
                      message: `Rejected transition to ${target}: ${check.reason}`,
                      actor: activeActorName,
                      timestamp: new Date().toISOString(),
                    },
                    ...o.timeline,
                  ],
                }
          ),
          auditTrail: pushAudit(prev, {
            action: 'TRANSITION_REJECTED',
            entityType: 'OPPORTUNITY',
            entityId: oppId,
            entityTitle: opp.title,
            status: 'REJECTED',
            details: check.reason || 'State transition rejected.',
          }),
        }));
        notify('error', 'Transition blocked', check.reason);
        return false;
      }

      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id !== oppId
            ? o
            : {
                ...o,
                state: target,
                readyReachedAt: target === 'READY' ? now : o.readyReachedAt,
                timeline: [
                  {
                    id: makeId('tl'),
                    type: target === 'WON' || target === 'LOST' ? 'OUTCOME' : 'STATE_CHANGE',
                    message: `Moved from ${OPPORTUNITY_STATE_LABELS[opp.state]} to ${OPPORTUNITY_STATE_LABELS[target]}.`,
                    actor: activeActorName,
                    timestamp: now,
                  },
                  ...o.timeline,
                ],
              }
        ),
        auditTrail: pushAudit(prev, {
          action: `OPPORTUNITY_${target}`,
          entityType: 'OPPORTUNITY',
          entityId: oppId,
          entityTitle: opp.title,
          status: 'OK',
          details: `Transitioned from ${OPPORTUNITY_STATE_LABELS[opp.state]} to ${OPPORTUNITY_STATE_LABELS[target]}.`,
        }),
      }));

      notify('success', `Opportunity moved to ${OPPORTUNITY_STATE_LABELS[target]}`);
      return true;
    },
    [activeActorName, notify, pushAudit, state.activeRole, state.opportunities]
  );

  const recordSubmission = useCallback(
    (oppId: string, submittedDate: string, referenceNumber: string, notes: string): boolean => {
      if (!ROLE_PERMISSIONS[state.activeRole].canRecordSubmission) {
        notify('error', 'Permission denied', 'Only Proposal Lead can record external submissions.');
        return false;
      }
      const opp = state.opportunities.find((o) => o.id === oppId);
      if (!opp) return false;

      if (opp.state !== 'READY') {
        notify('error', 'Not ready yet', 'Opportunity must be in READY state before recording submission.');
        return false;
      }

      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id !== oppId
            ? o
            : {
                ...o,
                state: 'SUBMITTED',
                submission: {
                  submittedDate,
                  referenceNumber: referenceNumber.trim(),
                  recordedBy: activeActorName,
                  notes: notes.trim(),
                  recordedAt: now,
                },
                timeline: [
                  {
                    id: makeId('tl'),
                    type: 'SUBMITTED',
                    message: `Human submission recorded on ${submittedDate} (Ref: ${referenceNumber.trim()}). GrantPilot did not submit externally.`,
                    actor: activeActorName,
                    timestamp: now,
                  },
                  ...o.timeline,
                ],
              }
        ),
        auditTrail: pushAudit(prev, {
          action: 'SUBMISSION_RECORDED',
          entityType: 'OPPORTUNITY',
          entityId: oppId,
          entityTitle: opp.title,
          status: 'OK',
          details: `Recorded manual submission date ${submittedDate}, reference ${referenceNumber.trim()}.`,
        }),
      }));

      notify('success', 'Submission recorded', `Reference ${referenceNumber.trim()} saved to timeline.`);
      return true;
    },
    [activeActorName, notify, pushAudit, state.activeRole, state.opportunities]
  );

  const addLibraryItem = useCallback(
    (item: Omit<AnswerLibraryItem, 'id' | 'version' | 'updatedAt' | 'approvedBy'>) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canEditLibrary) {
        notify('error', 'Permission denied', 'Current role cannot add library answers.');
        return;
      }
      const next: AnswerLibraryItem = {
        ...item,
        id: makeId('lib'),
        version: 1,
        approvedBy: activeActorName,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        library: [next, ...prev.library],
        auditTrail: pushAudit(prev, {
          action: 'LIBRARY_CREATED',
          entityType: 'LIBRARY',
          entityId: next.id,
          entityTitle: next.title,
          status: 'OK',
          details: `Added reusable answer "${next.title}".`,
        }),
      }));
      notify('success', 'Answer saved to library');
    },
    [activeActorName, notify, pushAudit, state.activeRole]
  );

  const updateLibraryItem = useCallback(
    (id: string, updates: Partial<Pick<AnswerLibraryItem, 'title' | 'category' | 'tags' | 'content'>>) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canEditLibrary) {
        notify('error', 'Permission denied', 'Current role cannot edit library answers.');
        return;
      }
      setState((prev) => {
        const target = prev.library.find((a) => a.id === id);
        if (!target) return prev;
        return {
          ...prev,
          library: prev.library.map((a) =>
            a.id !== id
              ? a
              : {
                  ...a,
                  ...updates,
                  version: a.version + 1,
                  updatedAt: new Date().toISOString(),
                }
          ),
          auditTrail: pushAudit(prev, {
            action: 'LIBRARY_UPDATED',
            entityType: 'LIBRARY',
            entityId: id,
            entityTitle: updates.title || target.title,
            status: 'OK',
            details: `Updated library item to v${target.version + 1}. Already-approved proposal sections remain unchanged.`,
          }),
        };
      });
      notify('success', 'Library answer updated', 'Existing approved sections keep their original snapshot.');
    },
    [notify, pushAudit, state.activeRole]
  );

  const deleteLibraryItem = useCallback(
    (id: string) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canEditLibrary) {
        notify('error', 'Permission denied', 'Current role cannot delete library answers.');
        return;
      }
      setState((prev) => {
        const target = prev.library.find((a) => a.id === id);
        return {
          ...prev,
          library: prev.library.filter((a) => a.id !== id),
          auditTrail: pushAudit(prev, {
            action: 'LIBRARY_DELETED',
            entityType: 'LIBRARY',
            entityId: id,
            entityTitle: target?.title,
            status: 'OK',
            details: `Deleted library answer "${target?.title || id}".`,
          }),
        };
      });
      notify('info', 'Library answer deleted');
    },
    [notify, pushAudit, state.activeRole]
  );

  const updateProfile = useCallback(
    (profile: OrgProfile) => {
      if (!ROLE_PERMISSIONS[state.activeRole].canEditProfile) {
        notify('error', 'Permission denied', 'Only Proposal Lead can edit the Organization Profile.');
        return;
      }
      setState((prev) => ({
        ...prev,
        profile,
        auditTrail: pushAudit(prev, {
          action: 'PROFILE_UPDATED',
          entityType: 'PROFILE',
          entityTitle: profile.name,
          status: 'OK',
          details: 'Updated Organization Profile single source of truth.',
        }),
      }));
      notify('success', 'Organization Profile saved', 'Future fit checks and drafts will use these values.');
    },
    [notify, pushAudit, state.activeRole]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    notify('info', 'Demo data reset', 'All simulated opportunities and profiles restored to seed state.');
  }, [notify]);

  const exportAllJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grantpilot-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'JSON export downloaded');
  }, [notify, state]);

  const value = useMemo(
    () => ({
      state,
      globalSearch,
      setGlobalSearch,
      toasts,
      dismissToast,
      notify,
      activeActorName,
      permissions,
      setActiveRole,
      addOpportunity,
      extractAndEvaluate,
      addGapAsTask,
      toggleChecklistItem,
      generateDraft,
      updateParagraph,
      insertLibraryAnswerIntoSection,
      assignSection,
      addSectionComment,
      transitionSection,
      transitionOpportunity,
      recordSubmission,
      addLibraryItem,
      updateLibraryItem,
      deleteLibraryItem,
      updateProfile,
      resetDemoData,
      exportAllJson,
    }),
    [
      state,
      globalSearch,
      toasts,
      dismissToast,
      notify,
      activeActorName,
      permissions,
      setActiveRole,
      addOpportunity,
      extractAndEvaluate,
      addGapAsTask,
      toggleChecklistItem,
      generateDraft,
      updateParagraph,
      insertLibraryAnswerIntoSection,
      assignSection,
      addSectionComment,
      transitionSection,
      transitionOpportunity,
      recordSubmission,
      addLibraryItem,
      updateLibraryItem,
      deleteLibraryItem,
      updateProfile,
      resetDemoData,
      exportAllJson,
    ]
  );

  return <GrantStoreContext.Provider value={value}>{children}</GrantStoreContext.Provider>;
};

export function useGrantStore(): StoreContextValue {
  const ctx = useContext(GrantStoreContext);
  if (!ctx) throw new Error('useGrantStore must be used within GrantStoreProvider');
  return ctx;
}
