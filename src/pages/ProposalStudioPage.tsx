import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  MessageSquare,
  Printer,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  GlassCard,
  Modal,
  OpportunityStateBadge,
  PageMeta,
  ReadinessRing,
  SectionStateBadge,
} from '../components/ui/Primitives';
import {
  buildProposalMarkdown,
  computeReadiness,
  formatBudgetRange,
  formatDateShort,
  RULE_BASED_LABEL,
} from '../lib/engine';
import { countWords, findPlaceholders, ROLE_LABELS } from '../lib/stateMachine';
import { useGrantStore } from '../store/useGrantStore';
import type { ProposalParagraph, Role } from '../types/grantpilot';

export const ProposalStudioPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    state,
    permissions,
    generateDraft,
    updateParagraph,
    insertLibraryAnswerIntoSection,
    assignSection,
    addSectionComment,
    transitionSection,
    transitionOpportunity,
    setActiveRole,
    notify,
  } = useGrantStore();

  const opp = state.opportunities.find((o) => o.id === id);
  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [commentDraft, setCommentDraft] = useState('');
  const [libraryModalOpen, setLibraryModalOpen] = useState(false);
  const [placeholderModal, setPlaceholderModal] = useState<{
    sectionId: string;
    paragraph: ProposalParagraph;
    token: string;
  } | null>(null);
  const [placeholderValue, setPlaceholderValue] = useState('');

  const sortedSections = useMemo(
    () => (opp ? [...opp.sections].sort((a, b) => a.order - b.order) : []),
    [opp]
  );

  const activeSection =
    sortedSections.find((s) => s.id === activeSectionId) || sortedSections[0] || null;

  if (!opp) {
    return (
      <EmptyState
        icon={<FileText className="h-5 w-5" />}
        title="Opportunity not found"
        description="Cannot open Proposal Studio because this opportunity does not exist."
        action={
          <Link to="/app/inbox">
            <Button variant="secondary">Back to Inbox</Button>
          </Link>
        }
      />
    );
  }

  const readiness = computeReadiness(opp);

  const handleDownloadMarkdown = () => {
    const md = buildProposalMarkdown(opp, state.profile);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${opp.id}-proposal.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'Markdown proposal downloaded');
  };

  const handleFillPlaceholder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!placeholderModal || !placeholderValue.trim()) return;
    let cleanValue = placeholderValue.trim();
    const tokenIndex = placeholderModal.paragraph.text.indexOf(placeholderModal.token);
    const charAfter =
      tokenIndex >= 0
        ? placeholderModal.paragraph.text[tokenIndex + placeholderModal.token.length]
        : '';
    if (charAfter === '.' && cleanValue.endsWith('.')) {
      cleanValue = cleanValue.slice(0, -1);
    }
    const updated = placeholderModal.paragraph.text.replace(placeholderModal.token, cleanValue);
    updateParagraph(opp.id, placeholderModal.sectionId, placeholderModal.paragraph.id, updated);
    setPlaceholderModal(null);
    setPlaceholderValue('');
    notify('success', 'Placeholder replaced with verified fact');
  };

  const renderSourceBadge = (p: ProposalParagraph) => {
    if (p.sourceType === 'PROFILE') return <Badge tone="teal">Source: Organization Profile</Badge>;
    if (p.sourceType === 'ANSWER_LIBRARY')
      return <Badge tone="info">Source: {p.sourceLabel}</Badge>;
    if (p.sourceType === 'HUMAN_EDITED') return <Badge tone="ok">Human edited</Badge>;
    return <Badge tone="warn">{RULE_BASED_LABEL}</Badge>;
  };

  const sectionWords = activeSection
    ? countWords(activeSection.paragraphs.map((p) => p.text).join(' '))
    : 0;
  const overLimit = activeSection ? sectionWords > activeSection.wordLimit : false;

  return (
    <div className="space-y-5">
      <PageMeta
        title={`Proposal Studio: ${opp.title} — GrantPilot`}
        description="Draft sections, track source labels, fill placeholders, approve sections, and export printable proposals."
      />

      {/* Print-Only Clean Proposal Document */}
      <div className="print-only space-y-6">
        <div className="border-b border-gray-300 pb-4">
          <h1 className="text-2xl font-bold">{opp.title}</h1>
          <p className="text-sm text-gray-700 mt-1">
            Prepared by: {state.profile.name} ({state.profile.localName}) | Funder: {opp.funder}
          </p>
          <p className="text-sm text-gray-700">
            Budget range: {formatBudgetRange(opp.budgetMin, opp.budgetMax, opp.currency)} | Deadline:{' '}
            {formatDateShort(opp.deadline)}
          </p>
          <p className="text-xs text-gray-500 mt-2">
            Draft prepared with GrantPilot ({RULE_BASED_LABEL}). Human review and approval required before external submission.
          </p>
        </div>
        {sortedSections.map((sec) => (
          <section key={sec.id} className="print-break-inside-avoid space-y-2">
            <h2 className="text-lg font-bold">
              {sec.order}. {sec.title} ({sec.state})
            </h2>
            {sec.paragraphs.map((p) => (
              <div key={p.id} className="space-y-0.5">
                <p className="text-sm leading-relaxed">{p.text}</p>
                <p className="text-[10pt] text-gray-500 italic">Source: {p.sourceLabel}</p>
              </div>
            ))}
          </section>
        ))}
      </div>

      {/* Screen UI */}
      <div className="no-print space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={`/app/opportunities/${opp.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-teal-brand"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to {opp.title}
          </Link>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => window.print()} disabled={sortedSections.length === 0}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print / PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDownloadMarkdown} disabled={sortedSections.length === 0}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download .md
            </Button>
          </div>
        </div>

        {/* Studio Header */}
        <GlassCard className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <OpportunityStateBadge state={opp.state} />
              <Badge tone="neutral">Proposal Studio</Badge>
              <Badge tone="warn">Active role: {ROLE_LABELS[state.activeRole]}</Badge>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink truncate">{opp.title}</h1>
            <p className="text-xs text-ink-muted">
              Every generated paragraph labels its source. Missing facts appear as highlighted placeholders — never invented.
            </p>
          </div>

          {sortedSections.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button
                onClick={() => generateDraft(opp.id)}
                disabled={!permissions.canGenerateDraft}
                title={
                  permissions.canGenerateDraft
                    ? 'Regenerate draft sections in funder order'
                    : 'Switch role to Proposal Lead or Writer to generate draft'
                }
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Regenerate draft
              </Button>
            </div>
          )}
        </GlassCard>

        {sortedSections.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No proposal draft generated yet"
            description="Click 'Generate draft' to create structured sections matching the funder's outline using your Organization Profile and Answer Library."
            action={
              <Button
                onClick={() => generateDraft(opp.id)}
                disabled={!permissions.canGenerateDraft}
              >
                Generate draft
              </Button>
            }
          />
        ) : (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            {/* Section Navigation */}
            <aside className="lg:col-span-3 space-y-2">
              <p className="text-xs font-semibold text-ink-muted px-1">
                Sections ({sortedSections.length})
              </p>
              <div className="space-y-1.5">
                {sortedSections.map((sec) => {
                  const isActive = activeSection?.id === sec.id;
                  const phCount = sec.paragraphs.flatMap((p) => findPlaceholders(p.text)).length;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveSectionId(sec.id)}
                      className={`w-full text-left rounded-[11px] p-3 border transition-colors min-h-[44px] ${
                        isActive
                          ? 'bg-white border-teal-brand shadow-glass-sm'
                          : 'glass-subtle hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-ink leading-snug">
                          {sec.order}. {sec.title}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <SectionStateBadge state={sec.state} />
                        {phCount > 0 && (
                          <Badge tone="warn" className="tabular">
                            {phCount} placeholder
                          </Badge>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Center Editor Column */}
            <section className="lg:col-span-6 space-y-4 min-w-0">
              {activeSection && (
                <GlassCard className="p-5 space-y-5">
                  <div className="space-y-2 pb-4 border-b border-ink/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-lg font-bold text-ink">
                        {activeSection.order}. {activeSection.title}
                      </h2>
                      <SectionStateBadge state={activeSection.state} />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span
                        className={`font-semibold tabular ${
                          overLimit ? 'text-status-danger' : 'text-ink-muted'
                        }`}
                      >
                        Words: {sectionWords} / {activeSection.wordLimit}
                        {overLimit ? ' (over limit)' : ''}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <label htmlFor="sec-assignee" className="text-ink-muted">
                          Assignee:
                        </label>
                        <select
                          id="sec-assignee"
                          value={activeSection.assigneeId || ''}
                          disabled={!permissions.canAssignSection}
                          onChange={(e) =>
                            assignSection(opp.id, activeSection.id, e.target.value || null)
                          }
                          className="min-h-[34px] px-2 rounded-md border border-ink/15 bg-white text-xs"
                        >
                          <option value="">Unassigned</option>
                          {state.teammates.map((tm) => (
                            <option key={tm.id} value={tm.id}>
                              {tm.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Section Workflow Controls */}
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      {activeSection.state === 'DRAFT' && (
                        <Button
                          size="sm"
                          disabled={!permissions.canSubmitSectionForReview}
                          onClick={() => transitionSection(opp.id, activeSection.id, 'IN_REVIEW')}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Submit for review
                        </Button>
                      )}

                      {activeSection.state === 'IN_REVIEW' && (
                        <>
                          <Button
                            size="sm"
                            disabled={!permissions.canApproveSection}
                            onClick={() =>
                              transitionSection(
                                opp.id,
                                activeSection.id,
                                'APPROVED',
                                'Reviewed and approved.'
                              )
                            }
                            className="bg-status-ok border-status-ok hover:bg-[#155637]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve section
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!permissions.canRequestChanges}
                            onClick={() =>
                              transitionSection(
                                opp.id,
                                activeSection.id,
                                'CHANGES_REQUESTED',
                                'Please clarify facts before final approval.'
                              )
                            }
                          >
                            Request changes
                          </Button>
                          {!permissions.canApproveSection && (
                            <button
                              type="button"
                              onClick={() => setActiveRole('REVIEWER' as Role)}
                              className="text-xs font-medium text-teal-brand hover:underline px-2 py-1"
                            >
                              Switch to Reviewer to approve
                            </button>
                          )}
                        </>
                      )}

                      {activeSection.state === 'CHANGES_REQUESTED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!permissions.canEditSection}
                          onClick={() => transitionSection(opp.id, activeSection.id, 'DRAFT')}
                        >
                          Return to draft
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!permissions.canEditSection}
                        onClick={() => setLibraryModalOpen(true)}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Insert from library
                      </Button>
                    </div>
                  </div>

                  {/* Paragraphs */}
                  <div className="space-y-4">
                    {activeSection.paragraphs.map((p) => {
                      const placeholders = findPlaceholders(p.text);
                      return (
                        <div
                          key={p.id}
                          className="rounded-[12px] border border-ink/10 bg-white p-3.5 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {renderSourceBadge(p)}
                            {p.librarySnapshotVersion && (
                              <span className="text-[11px] text-ink-subtle tabular">
                                Snapshot v{p.librarySnapshotVersion}
                              </span>
                            )}
                          </div>

                          <textarea
                            rows={Math.max(3, Math.ceil(p.text.length / 80))}
                            value={p.text}
                            disabled={!permissions.canEditSection || activeSection.state === 'APPROVED'}
                            aria-label={`Edit paragraph in ${activeSection.title}`}
                            onChange={(e) =>
                              updateParagraph(opp.id, activeSection.id, p.id, e.target.value)
                            }
                            className="w-full text-sm leading-relaxed text-ink bg-transparent border border-ink/10 rounded-lg p-2.5 focus:bg-white disabled:bg-canvas/50 disabled:text-ink-muted"
                          />

                          {placeholders.length > 0 && (
                            <div className="rounded-lg bg-status-warn-bg border border-status-warn/25 p-2.5 space-y-2">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-status-warn">
                                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                                Missing fact placeholder(s) — never silently invented:
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {placeholders.map((tok) => (
                                  <button
                                    key={tok}
                                    type="button"
                                    disabled={!permissions.canEditSection}
                                    onClick={() => {
                                      setPlaceholderModal({
                                        sectionId: activeSection.id,
                                        paragraph: p,
                                        token: tok,
                                      });
                                      setPlaceholderValue('');
                                    }}
                                    className="placeholder-chip text-xs hover:bg-[#f6e4bf] disabled:opacity-60"
                                  >
                                    Fill: {tok}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Comments */}
                  <div className="pt-4 border-t border-ink/10 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <MessageSquare className="h-4 w-4 text-teal-brand" />
                      Comments ({activeSection.comments.length})
                    </div>
                    {activeSection.comments.length > 0 && (
                      <ul className="space-y-2">
                        {activeSection.comments.map((c) => (
                          <li
                            key={c.id}
                            className="rounded-lg bg-canvas border border-ink/10 p-3 text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-ink">
                                {c.authorName}{' '}
                                <span className="font-normal text-ink-subtle">
                                  ({ROLE_LABELS[c.authorRole]})
                                </span>
                              </span>
                              <span className="text-ink-subtle tabular">
                                {new Date(c.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-ink-muted leading-relaxed">{c.text}</p>
                          </li>
                        ))}
                      </ul>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        addSectionComment(opp.id, activeSection.id, commentDraft);
                        setCommentDraft('');
                      }}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        value={commentDraft}
                        disabled={!permissions.canComment}
                        onChange={(e) => setCommentDraft(e.target.value)}
                        placeholder={
                          permissions.canComment
                            ? 'Add a review note or question...'
                            : 'Viewer role is read-only'
                        }
                        className="flex-1 min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm"
                      />
                      <Button
                        type="submit"
                        variant="secondary"
                        disabled={!permissions.canComment || !commentDraft.trim()}
                      >
                        Post
                      </Button>
                    </form>
                  </div>
                </GlassCard>
              )}
            </section>

            {/* Right Readiness Panel */}
            <aside className="lg:col-span-3 space-y-4">
              <GlassCard className="p-5 space-y-4 sticky top-20">
                <div className="flex items-center gap-3">
                  <ReadinessRing score={readiness.score} size={72} strokeWidth={7} />
                  <div>
                    <h2 className="text-sm font-semibold text-ink">Live readiness</h2>
                    <p className="text-xs text-ink-muted">Computed in code</p>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs tabular border-y border-ink/10 py-3">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Checklist</span>
                    <span className="font-semibold text-ink">
                      {readiness.breakdown.checklistScore}/{readiness.breakdown.checklistMax}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Documents</span>
                    <span className="font-semibold text-ink">
                      {readiness.breakdown.documentsScore}/{readiness.breakdown.documentsMax}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Placeholders clear</span>
                    <span className="font-semibold text-ink">
                      {readiness.breakdown.placeholdersScore}/{readiness.breakdown.placeholdersMax}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Section approvals</span>
                    <span className="font-semibold text-ink">
                      {readiness.breakdown.approvalsScore}/{readiness.breakdown.approvalsMax}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Deadline buffer</span>
                    <span className="font-semibold text-ink">
                      {readiness.breakdown.deadlineScore}/{readiness.breakdown.deadlineMax}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-ink">Blocking submission</p>
                  {readiness.blockers.length === 0 ? (
                    <p className="text-xs text-status-ok font-medium">
                      Nothing blocking! You can move to READY.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-ink-muted">
                      {readiness.blockers.map((b) => (
                        <li key={b} className="flex items-start gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 text-status-warn shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {opp.state === 'IN_REVIEW' && (
                  <Button
                    className="w-full"
                    disabled={!permissions.canTransitionOpportunity}
                    onClick={() => transitionOpportunity(opp.id, 'READY')}
                  >
                    Mark as Ready
                  </Button>
                )}
              </GlassCard>
            </aside>
          </div>
        )}
      </div>

      {/* Insert from Library Modal */}
      <Modal
        open={libraryModalOpen}
        onClose={() => setLibraryModalOpen(false)}
        title="Insert approved answer from library"
        maxWidthClass="max-w-xl"
      >
        <p className="text-xs text-ink-muted mb-3">
          Inserting creates a versioned snapshot. Editing the Answer Library later will not change already-approved sections.
        </p>
        <div className="space-y-2.5">
          {state.library.map((item) => (
            <div
              key={item.id}
              className="rounded-[11px] border border-ink/10 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">{item.title}</p>
                <Badge tone="neutral">v{item.version}</Badge>
              </div>
              <p className="text-xs text-ink-muted line-clamp-2">{item.content}</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (activeSection) {
                    insertLibraryAnswerIntoSection(opp.id, activeSection.id, item.id);
                    setLibraryModalOpen(false);
                  }
                }}
              >
                Insert answer
              </Button>
            </div>
          ))}
        </div>
      </Modal>

      {/* Fill Placeholder Modal */}
      <Modal
        open={!!placeholderModal}
        onClose={() => setPlaceholderModal(null)}
        title="Replace placeholder with verified fact"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleFillPlaceholder} className="space-y-4">
          <p className="text-xs text-status-warn bg-status-warn-bg border border-status-warn/25 rounded-lg p-3 font-medium">
            {placeholderModal?.token}
          </p>
          <div>
            <label htmlFor="ph-input" className="block text-xs font-medium text-ink mb-1">
              Verified text to insert
            </label>
            <textarea
              id="ph-input"
              required
              rows={3}
              value={placeholderValue}
              onChange={(e) => setPlaceholderValue(e.target.value)}
              placeholder="e.g. 24 community clinics across Sylhet and Mymensingh serving 18,500 residents."
              className="w-full p-3 rounded-[9px] border border-ink/15 text-sm"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button variant="secondary" onClick={() => setPlaceholderModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Replace placeholder</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
