import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSearch,
  FileText,
  Plus,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  DeadlineChip,
  EmptyState,
  FitBadge,
  GlassCard,
  Modal,
  OpportunityStateBadge,
  PageMeta,
  ReadinessRing,
} from '../components/ui/Primitives';
import {
  computeReadiness,
  formatBudgetRange,
  formatDateShort,
  RULE_BASED_LABEL,
} from '../lib/engine';
import {
  OPPORTUNITY_STATE_LABELS,
  OPPORTUNITY_TRANSITIONS,
} from '../lib/stateMachine';
import { useGrantStore } from '../store/useGrantStore';
import type { OpportunityState } from '../types/grantpilot';

export const OpportunityDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    state,
    permissions,
    extractAndEvaluate,
    addGapAsTask,
    toggleChecklistItem,
    transitionOpportunity,
    recordSubmission,
  } = useGrantStore();

  const opp = state.opportunities.find((o) => o.id === id);
  const [expandedQuotes, setExpandedQuotes] = useState<Record<string, boolean>>({});
  const [showRawDoc, setShowRawDoc] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [subDate, setSubDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [subRef, setSubRef] = useState('');
  const [subNotes, setSubNotes] = useState('');
  const [subError, setSubError] = useState('');
  const [withdrawConfirm, setWithdrawConfirm] = useState(false);

  if (!opp) {
    return (
      <EmptyState
        icon={<FileSearch className="h-5 w-5" />}
        title="Opportunity not found"
        description="The requested grant, RFP, or tender could not be found."
        action={
          <Link to="/app/inbox">
            <Button variant="secondary">Back to Inbox</Button>
          </Link>
        }
      />
    );
  }

  const readiness = computeReadiness(opp);
  const closed = ['SUBMITTED', 'WON', 'LOST', 'WITHDRAWN'].includes(opp.state);
  const nextStates = OPPORTUNITY_TRANSITIONS[opp.state];

  const toggleQuote = (itemId: string) =>
    setExpandedQuotes((prev) => ({ ...prev, [itemId]: !prev[itemId] }));

  const handleRecordSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subRef.trim() || !subDate) {
      setSubError('Submission date and funder reference number are required.');
      return;
    }
    setSubError('');
    const ok = recordSubmission(opp.id, subDate, subRef, subNotes);
    if (ok) {
      setSubmitModalOpen(false);
      setSubRef('');
      setSubNotes('');
    }
  };

  return (
    <div className="space-y-6">
      <PageMeta
        title={`${opp.title} — GrantPilot`}
        description="Extracted compliance checklist, eligibility fit score, evaluation criteria, and state machine."
      />

      {/* Breadcrumb */}
      <Link
        to="/app/inbox"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-teal-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Opportunity Inbox
      </Link>

      {/* Header Card */}
      <GlassCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <OpportunityStateBadge state={opp.state} />
              <Badge tone="neutral">{opp.type}</Badge>
              {opp.simulated && <Badge tone="warn">SIMULATED</Badge>}
              <DeadlineChip isoDate={opp.deadline} closed={closed} />
              <FitBadge verdict={opp.fit.verdict} score={opp.fit.score} />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">{opp.title}</h1>
            <p className="text-sm text-ink-muted">
              {opp.funder} · {formatBudgetRange(opp.budgetMin, opp.budgetMax, opp.currency)} · Due{' '}
              <span className="tabular font-medium text-ink">{formatDateShort(opp.deadline)}</span>
            </p>
            <p className="text-sm text-ink-muted leading-relaxed max-w-3xl">
              {opp.eligibilitySummary}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 border-t lg:border-t-0 lg:border-l border-ink/10 pt-4 lg:pt-0 lg:pl-5">
            <ReadinessRing score={readiness.score} size={76} strokeWidth={7} />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-ink text-sm">Readiness score</p>
              <p className="text-ink-muted tabular">
                Checklist: {readiness.mandatoryChecklistDone}/{readiness.mandatoryChecklistTotal}
              </p>
              <p className="text-ink-muted tabular">
                Sections: {readiness.mandatorySectionsApproved}/{readiness.mandatorySectionsTotal} approved
              </p>
              <p className="text-ink-muted tabular">
                Placeholders: {readiness.unfilledPlaceholdersCount} open
              </p>
            </div>
          </div>
        </div>

        {/* Primary Action Bar */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-ink/10">
          <Button
            onClick={() => extractAndEvaluate(opp.id)}
            disabled={!permissions.canExtract}
            title={permissions.canExtract ? 'Run rule-based extraction and fit check' : 'Current role cannot extract'}
          >
            <FileSearch className="h-4 w-4" aria-hidden="true" />
            {opp.checklist.length > 0 ? 'Re-extract requirements' : 'Extract requirements'}
          </Button>

          <Link to={`/app/opportunities/${opp.id}/studio`}>
            <Button variant="secondary">
              <FileText className="h-4 w-4" aria-hidden="true" />
              Open Proposal Studio
            </Button>
          </Link>

          {opp.state === 'READY' && (
            <Button
              variant="primary"
              onClick={() => setSubmitModalOpen(true)}
              disabled={!permissions.canRecordSubmission}
              className="bg-status-ok border-status-ok hover:bg-[#155637]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Record submission
            </Button>
          )}

          <Button variant="ghost" onClick={() => setShowRawDoc((v) => !v)}>
            {showRawDoc ? 'Hide source notice' : 'View source notice'}
          </Button>
        </div>

        {opp.extractionModeLabel && (
          <div className="rounded-[9px] bg-status-info-bg border border-status-info/20 px-3 py-2 text-xs text-status-info flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>{opp.extractionModeLabel}</strong> Every extracted item below quotes the exact line from the source document.
            </span>
          </div>
        )}
      </GlassCard>

      {/* Raw Document Viewer */}
      {showRawDoc && (
        <GlassCard className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Full source notice text</h2>
            <Badge tone="warn">SIMULATED</Badge>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-ink-muted bg-white/80 border border-ink/10 rounded-[10px] p-4 leading-relaxed overflow-x-auto">
            {opp.documentText}
          </pre>
        </GlassCard>
      )}

      {/* Main Grid */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Compliance Checklist & Evaluation Criteria */}
        <div className="lg:col-span-7 space-y-5">
          {/* Checklist */}
          <GlassCard className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">
                Compliance checklist ({opp.checklist.length})
              </h2>
              {opp.checklist.length > 0 && (
                <span className="text-xs font-medium text-ink-muted tabular">
                  {opp.checklist.filter((c) => c.done).length} completed
                </span>
              )}
            </div>

            {opp.checklist.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-ink/20 p-6 text-center space-y-2">
                <p className="text-sm font-medium text-ink">No requirements extracted yet</p>
                <p className="text-xs text-ink-muted">
                  Click "Extract requirements" above to parse the notice text into a source-quoted compliance checklist.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {opp.checklist.map((item) => {
                  const isOpen = !!expandedQuotes[item.id];
                  return (
                    <li
                      key={item.id}
                      className={`rounded-[11px] border p-3.5 transition-colors ${
                        item.done
                          ? 'bg-status-ok-bg/40 border-status-ok/25'
                          : 'bg-white/85 border-ink/10'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id={`chk-${item.id}`}
                          checked={item.done}
                          disabled={!permissions.canEditChecklist}
                          onChange={() => toggleChecklistItem(opp.id, item.id)}
                          className="mt-1 h-5 w-5 accent-[#0F5C54] rounded cursor-pointer disabled:cursor-not-allowed shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <label
                            htmlFor={`chk-${item.id}`}
                            className={`text-sm font-medium block cursor-pointer ${
                              item.done ? 'line-through text-ink-muted' : 'text-ink'
                            }`}
                          >
                            {item.title}
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone="neutral">{item.category}</Badge>
                            {item.mandatory ? (
                              <Badge tone="teal">Mandatory</Badge>
                            ) : (
                              <Badge tone="neutral">Optional</Badge>
                            )}
                            {item.needsHumanReview && (
                              <Badge tone="warn">Needs human review</Badge>
                            )}
                            {item.fromGap && <Badge tone="danger">Eligibility gap</Badge>}
                            <button
                              type="button"
                              onClick={() => toggleQuote(item.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-teal-brand hover:underline ml-auto"
                            >
                              Source quote
                              {isOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          {isOpen && (
                            <blockquote className="mt-2 text-xs text-ink-muted bg-canvas border-l-2 border-teal-brand pl-3 py-2 rounded-r">
                              "{item.sourceQuote}"
                            </blockquote>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </GlassCard>

          {/* Evaluation Criteria */}
          {opp.evaluationCriteria.length > 0 && (
            <GlassCard className="p-5 space-y-3">
              <h2 className="text-base font-semibold text-ink">Evaluation criteria &amp; weights</h2>
              <div className="space-y-3">
                {opp.evaluationCriteria.map((ev) => (
                  <div key={ev.id} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-ink">{ev.name}</span>
                      <span className="font-bold text-teal-brand tabular">{ev.weight}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-ink/10 overflow-hidden">
                      <div
                        className="h-full bg-teal-brand rounded-full"
                        style={{ width: `${Math.min(100, ev.weight)}%` }}
                      />
                    </div>
                    <p className="text-xs text-ink-subtle">Source: "{ev.sourceQuote}"</p>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}
        </div>

        {/* Right: Fit Verdict, Blockers, State Machine, Timeline */}
        <div className="lg:col-span-5 space-y-5">
          {/* Fit Score Verdict */}
          <GlassCard className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">Eligibility fit verdict</h2>
              <FitBadge verdict={opp.fit.verdict} score={opp.fit.score} />
            </div>
            <p className="text-sm text-ink-muted">{opp.fit.summary}</p>
            {opp.fit.modeLabel && (
              <p className="text-xs text-ink-subtle">{RULE_BASED_LABEL}</p>
            )}

            {opp.fit.reasons.length > 0 && (
              <ul className="space-y-2.5 pt-2 border-t border-ink/10">
                {opp.fit.reasons.map((r) => (
                  <li
                    key={r.id}
                    className="rounded-[10px] border border-ink/10 bg-white/80 p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">{r.criterion}</span>
                      {r.status === 'MATCH' ? (
                        <Badge tone="ok">Match</Badge>
                      ) : r.status === 'GAP' ? (
                        <Badge tone="danger">Gap</Badge>
                      ) : (
                        <Badge tone="warn">Review</Badge>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">{r.detail}</p>
                    <p className="text-[11px] text-ink-subtle italic">"{r.sourceQuote}"</p>
                    {(r.status === 'GAP' || r.status === 'MISSING_PROFILE') && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!permissions.canEditChecklist}
                        onClick={() => addGapAsTask(opp.id, r.detail, r.sourceQuote)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add gap as task
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>

          {/* Readiness Blockers & State Machine */}
          <GlassCard className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-ink">Submission blockers &amp; workflow</h2>
            {readiness.blockers.length === 0 ? (
              <div className="rounded-[10px] bg-status-ok-bg border border-status-ok/25 p-3 flex items-center gap-2 text-sm text-status-ok font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Zero blockers remain. Ready for human sign-off.
              </div>
            ) : (
              <ul className="space-y-1.5 text-xs text-ink-muted">
                {readiness.blockers.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-status-warn shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}

            {opp.submission && (
              <div className="rounded-[10px] bg-status-info-bg border border-status-info/20 p-3 text-xs space-y-1">
                <p className="font-semibold text-status-info">Manual submission recorded</p>
                <p className="text-ink tabular">Date: {formatDateShort(opp.submission.submittedDate)}</p>
                <p className="text-ink tabular">Reference: {opp.submission.referenceNumber}</p>
                <p className="text-ink-muted">Recorded by: {opp.submission.recordedBy}</p>
                {opp.submission.notes && <p className="text-ink-muted">{opp.submission.notes}</p>}
              </div>
            )}

            <div className="pt-3 border-t border-ink/10 space-y-2">
              <p className="text-xs font-medium text-ink-muted">
                Valid transitions from <strong>{OPPORTUNITY_STATE_LABELS[opp.state]}</strong>:
              </p>
              {nextStates.length === 0 ? (
                <p className="text-xs text-ink-subtle">This opportunity is in a terminal state.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {nextStates.map((target: OpportunityState) => {
                    if (target === 'WITHDRAWN') {
                      return (
                        <Button
                          key={target}
                          variant="ghost"
                          size="sm"
                          disabled={!permissions.canTransitionOpportunity}
                          onClick={() => setWithdrawConfirm(true)}
                          className="text-status-danger hover:bg-status-danger-bg"
                        >
                          Withdraw
                        </Button>
                      );
                    }
                    if (target === 'SUBMITTED') {
                      return (
                        <Button
                          key={target}
                          size="sm"
                          disabled={!permissions.canRecordSubmission}
                          onClick={() => setSubmitModalOpen(true)}
                        >
                          Record submission
                        </Button>
                      );
                    }
                    return (
                      <Button
                        key={target}
                        variant={target === 'READY' ? 'primary' : 'secondary'}
                        size="sm"
                        disabled={!permissions.canTransitionOpportunity}
                        onClick={() => transitionOpportunity(opp.id, target)}
                      >
                        Move to {OPPORTUNITY_STATE_LABELS[target]}
                      </Button>
                    );
                  })}
                </div>
              )}
              {!permissions.canTransitionOpportunity && nextStates.length > 0 && (
                <p className="text-[11px] text-ink-subtle">
                  Switch active role to Proposal Lead to change opportunity state.
                </p>
              )}
            </div>
          </GlassCard>

          {/* Timeline */}
          <GlassCard className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-ink">Activity timeline</h2>
            <ol className="space-y-3 border-l border-ink/15 pl-3.5">
              {opp.timeline.map((ev) => (
                <li key={ev.id} className="space-y-0.5">
                  <p className="text-xs font-medium text-ink">{ev.message}</p>
                  <p className="text-[11px] text-ink-subtle tabular">
                    {ev.actor} · {new Date(ev.timestamp).toLocaleString()}
                  </p>
                </li>
              ))}
            </ol>
          </GlassCard>
        </div>
      </div>

      {/* Record Submission Modal */}
      <Modal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        title="Record manual submission"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRecordSubmission} className="space-y-4">
          <p className="text-xs text-ink-muted bg-status-info-bg border border-status-info/20 rounded-lg p-3">
            GrantPilot never submits externally. Record the date and confirmation reference from the funder portal after you submit manually.
          </p>
          {subError && <p className="text-xs text-status-danger">{subError}</p>}
          <div>
            <label htmlFor="sub-date" className="block text-xs font-medium text-ink mb-1">
              Submission date
            </label>
            <input
              id="sub-date"
              type="date"
              required
              value={subDate}
              onChange={(e) => setSubDate(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm tabular"
            />
          </div>
          <div>
            <label htmlFor="sub-ref" className="block text-xs font-medium text-ink mb-1">
              Reference / confirmation number
            </label>
            <input
              id="sub-ref"
              required
              value={subRef}
              onChange={(e) => setSubRef(e.target.value)}
              placeholder="e.g. GHAF-2027-CONF-904"
              className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sub-notes" className="block text-xs font-medium text-ink mb-1">
              Notes (optional)
            </label>
            <textarea
              id="sub-notes"
              rows={2}
              value={subNotes}
              onChange={(e) => setSubNotes(e.target.value)}
              placeholder="Uploaded signed PDF and budget workbook."
              className="w-full p-3 rounded-[9px] border border-ink/15 text-sm"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button variant="secondary" onClick={() => setSubmitModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save submission record</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={withdrawConfirm}
        title="Withdraw opportunity?"
        description="Withdrawing moves this opportunity to a terminal state and writes an audit event. Continue?"
        confirmLabel="Withdraw opportunity"
        onConfirm={() => transitionOpportunity(opp.id, 'WITHDRAWN')}
        onCancel={() => setWithdrawConfirm(false)}
      />
    </div>
  );
};
