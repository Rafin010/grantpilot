import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FilePlus2, Filter, Inbox, Search } from 'lucide-react';
import {
  Badge,
  Button,
  DeadlineChip,
  EmptyState,
  FitBadge,
  GlassCard,
  Modal,
  OpportunityStateBadge,
  PageMeta,
} from '../components/ui/Primitives';
import { computeReadiness, daysUntil, formatBudgetRange, formatDateShort } from '../lib/engine';
import { OPPORTUNITY_STATE_LABELS } from '../lib/stateMachine';
import { useGrantStore } from '../store/useGrantStore';
import type { Currency, FitVerdictType, OpportunityState, OpportunityType } from '../types/grantpilot';

export const InboxPage: React.FC = () => {
  const { state, globalSearch, setGlobalSearch, addOpportunity, permissions } = useGrantStore();
  const navigate = useNavigate();

  const [typeFilter, setTypeFilter] = useState<'ALL' | OpportunityType>('ALL');
  const [stateFilter, setStateFilter] = useState<'ALL' | OpportunityState>('ALL');
  const [fitFilter, setFitFilter] = useState<'ALL' | FitVerdictType>('ALL');
  const [deadlineFilter, setDeadlineFilter] = useState<'ALL' | 'WEEK' | 'OVERDUE'>('ALL');
  const [selectedId, setSelectedId] = useState<string>(state.opportunities[0]?.id || '');

  const [addOpen, setAddOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formFunder, setFormFunder] = useState('');
  const [formType, setFormType] = useState<OpportunityType>('GRANT');
  const [formCurrency, setFormCurrency] = useState<Currency>('USD');
  const [formBudgetMin, setFormBudgetMin] = useState('50000');
  const [formBudgetMax, setFormBudgetMax] = useState('100000');
  const [formDeadline, setFormDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [formDocText, setFormDocText] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.opportunities
      .filter((o) => (typeFilter === 'ALL' ? true : o.type === typeFilter))
      .filter((o) => (stateFilter === 'ALL' ? true : o.state === stateFilter))
      .filter((o) => (fitFilter === 'ALL' ? true : o.fit.verdict === fitFilter))
      .filter((o) => {
        if (deadlineFilter === 'ALL') return true;
        const d = daysUntil(o.deadline);
        if (deadlineFilter === 'WEEK') return d >= 0 && d <= 7;
        return d < 0 && !['SUBMITTED', 'WON', 'LOST', 'WITHDRAWN'].includes(o.state);
      })
      .filter((o) => {
        if (!q) return true;
        return (
          o.title.toLowerCase().includes(q) ||
          o.funder.toLowerCase().includes(q) ||
          o.eligibilitySummary.toLowerCase().includes(q) ||
          o.documentText.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => daysUntil(a.deadline) - daysUntil(b.deadline));
  }, [state.opportunities, typeFilter, stateFilter, fitFilter, deadlineFilter, globalSearch]);

  const selected = filtered.find((o) => o.id === selectedId) || filtered[0] || null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formFunder.trim() || !formDocText.trim()) {
      setFormError('Title, funder, and pasted notice text are required.');
      return;
    }
    const minVal = Math.max(0, Number(formBudgetMin) || 0);
    const maxVal = Math.max(minVal, Number(formBudgetMax) || minVal);
    setFormError('');

    const created = addOpportunity({
      title: formTitle,
      funder: formFunder,
      type: formType,
      currency: formCurrency,
      budgetMin: minVal,
      budgetMax: maxVal,
      deadline: formDeadline,
      internalReviewDeadline: formDeadline,
      eligibilitySummary: 'User-pasted notice text ready for requirement extraction.',
      documentText: formDocText,
    });
    if (created) {
      setAddOpen(false);
      setFormTitle('');
      setFormFunder('');
      setFormDocText('');
      navigate(`/app/opportunities/${created.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <PageMeta
        title="Opportunity Inbox — GrantPilot"
        description="Filterable inbox of simulated grants, RFPs, and tenders with deadline countdowns."
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Opportunity Inbox
          </h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {filtered.length} of {state.opportunities.length} opportunities · All seeded items are labelled SIMULATED
          </p>
        </div>
        <Button
          onClick={() => setAddOpen(true)}
          disabled={!permissions.canCreateOpportunity}
          title={
            permissions.canCreateOpportunity
              ? 'Add a new opportunity by pasting notice text'
              : 'Only Proposal Lead can add opportunities'
          }
          className="w-full sm:w-auto"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          Add opportunity
        </Button>
      </div>

      {/* Filters */}
      <GlassCard className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
          Filter opportunities
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search title or keyword..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-[9px] bg-white border border-ink/15 text-sm"
            />
          </div>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | OpportunityType)}
            className="min-h-[42px] px-3 rounded-[9px] bg-white border border-ink/15 text-sm"
          >
            <option value="ALL">All types</option>
            <option value="GRANT">Grant</option>
            <option value="RFP">RFP</option>
            <option value="TENDER">Tender</option>
          </select>

          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value as 'ALL' | OpportunityState)}
            className="min-h-[42px] px-3 rounded-[9px] bg-white border border-ink/15 text-sm"
          >
            <option value="ALL">All states</option>
            {(Object.keys(OPPORTUNITY_STATE_LABELS) as OpportunityState[]).map((st) => (
              <option key={st} value={st}>
                {OPPORTUNITY_STATE_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by fit verdict"
            value={fitFilter}
            onChange={(e) => setFitFilter(e.target.value as 'ALL' | FitVerdictType)}
            className="min-h-[42px] px-3 rounded-[9px] bg-white border border-ink/15 text-sm"
          >
            <option value="ALL">All fit verdicts</option>
            <option value="ELIGIBLE">Eligible</option>
            <option value="PARTIALLY_ELIGIBLE">Partially eligible</option>
            <option value="NOT_ELIGIBLE">Not eligible</option>
            <option value="NOT_EVALUATED">Not checked</option>
          </select>

          <select
            aria-label="Filter by deadline"
            value={deadlineFilter}
            onChange={(e) => setDeadlineFilter(e.target.value as 'ALL' | 'WEEK' | 'OVERDUE')}
            className="min-h-[42px] px-3 rounded-[9px] bg-white border border-ink/15 text-sm"
          >
            <option value="ALL">Any deadline</option>
            <option value="WEEK">Closing in 7 days</option>
            <option value="OVERDUE">Overdue</option>
          </select>
        </div>
      </GlassCard>

      {/* Master-Detail List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title="No matching opportunities"
          description="Clear one or more filters or search terms to see your inbox."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setTypeFilter('ALL');
                setStateFilter('ALL');
                setFitFilter('ALL');
                setDeadlineFilter('ALL');
                setGlobalSearch('');
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-2.5">
            {filtered.map((opp) => {
              const closed = ['SUBMITTED', 'WON', 'LOST', 'WITHDRAWN'].includes(opp.state);
              const readiness = computeReadiness(opp);
              const active = selected?.id === opp.id;
              return (
                <div
                  key={opp.id}
                  onClick={() => setSelectedId(opp.id)}
                  className={`rounded-[14px] p-4 border cursor-pointer transition-colors ${
                    active
                      ? 'bg-white border-teal-brand shadow-glass'
                      : 'glass-panel hover:bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <OpportunityStateBadge state={opp.state} />
                    <Badge tone="neutral">{opp.type}</Badge>
                    {opp.simulated && <Badge tone="warn">SIMULATED</Badge>}
                    <FitBadge verdict={opp.fit.verdict} score={opp.fit.score} />
                    <div className="ml-auto">
                      <DeadlineChip isoDate={opp.deadline} closed={closed} />
                    </div>
                  </div>
                  <Link
                    to={`/app/opportunities/${opp.id}`}
                    className="text-base font-semibold text-ink hover:text-teal-brand block"
                  >
                    {opp.title}
                  </Link>
                  <p className="text-xs text-ink-muted mt-0.5">{opp.funder}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-ink/10 text-xs text-ink-muted tabular">
                    <span>{formatBudgetRange(opp.budgetMin, opp.budgetMax, opp.currency)}</span>
                    <span>Due {formatDateShort(opp.deadline)}</span>
                    <span className="font-semibold text-ink">Readiness {readiness.score}%</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Detail Preview Pane (Desktop) */}
          {selected && (
            <GlassCard className="hidden lg:block lg:col-span-5 p-5 space-y-4 sticky top-20">
              <div className="flex items-center justify-between gap-2">
                <OpportunityStateBadge state={selected.state} />
                <Badge tone="warn">SIMULATED</Badge>
              </div>
              <div>
                <h2 className="text-lg font-bold text-ink">{selected.title}</h2>
                <p className="text-sm text-ink-muted mt-0.5">{selected.funder}</p>
              </div>
              <p className="text-sm text-ink-muted leading-relaxed">
                {selected.eligibilitySummary}
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-white/80 border border-ink/10 p-3">
                  <p className="text-ink-subtle">Budget range</p>
                  <p className="font-semibold text-ink mt-0.5 tabular">
                    {formatBudgetRange(selected.budgetMin, selected.budgetMax, selected.currency)}
                  </p>
                </div>
                <div className="rounded-lg bg-white/80 border border-ink/10 p-3">
                  <p className="text-ink-subtle">Deadline</p>
                  <p className="font-semibold text-ink mt-0.5 tabular">
                    {formatDateShort(selected.deadline)}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Link to={`/app/opportunities/${selected.id}`}>
                  <Button className="w-full">Open opportunity detail</Button>
                </Link>
                <Link to={`/app/opportunities/${selected.id}/studio`}>
                  <Button variant="secondary" className="w-full">
                    Open Proposal Studio
                  </Button>
                </Link>
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {/* Add Opportunity Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add opportunity from pasted notice"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <p className="text-sm text-status-danger bg-status-danger-bg border border-status-danger/25 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="opp-title" className="block text-xs font-medium text-ink mb-1">
                Title
              </label>
              <input
                id="opp-title"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Digital Clinic Grant 2027"
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm"
              />
            </div>
            <div>
              <label htmlFor="opp-funder" className="block text-xs font-medium text-ink mb-1">
                Funder
              </label>
              <input
                id="opp-funder"
                required
                value={formFunder}
                onChange={(e) => setFormFunder(e.target.value)}
                placeholder="e.g. Health Innovation Fund"
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="opp-type" className="block text-xs font-medium text-ink mb-1">
                Type
              </label>
              <select
                id="opp-type"
                value={formType}
                onChange={(e) => setFormType(e.target.value as OpportunityType)}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm bg-white"
              >
                <option value="GRANT">Grant</option>
                <option value="RFP">RFP</option>
                <option value="TENDER">Tender</option>
              </select>
            </div>
            <div>
              <label htmlFor="opp-currency" className="block text-xs font-medium text-ink mb-1">
                Currency
              </label>
              <select
                id="opp-currency"
                value={formCurrency}
                onChange={(e) => setFormCurrency(e.target.value as Currency)}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm bg-white"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="BDT">BDT</option>
              </select>
            </div>
            <div>
              <label htmlFor="opp-min" className="block text-xs font-medium text-ink mb-1">
                Min budget
              </label>
              <input
                id="opp-min"
                type="number"
                value={formBudgetMin}
                onChange={(e) => setFormBudgetMin(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm tabular"
              />
            </div>
            <div>
              <label htmlFor="opp-max" className="block text-xs font-medium text-ink mb-1">
                Max budget
              </label>
              <input
                id="opp-max"
                type="number"
                value={formBudgetMax}
                onChange={(e) => setFormBudgetMax(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm tabular"
              />
            </div>
          </div>

          <div>
            <label htmlFor="opp-deadline" className="block text-xs font-medium text-ink mb-1">
              Submission deadline
            </label>
            <input
              id="opp-deadline"
              type="date"
              required
              value={formDeadline}
              onChange={(e) => setFormDeadline(e.target.value)}
              className="w-full sm:w-56 min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm tabular"
            />
          </div>

          <div>
            <label htmlFor="opp-doc" className="block text-xs font-medium text-ink mb-1">
              Paste notice / RFP document text
            </label>
            <textarea
              id="opp-doc"
              required
              rows={8}
              value={formDocText}
              onChange={(e) => setFormDocText(e.target.value)}
              placeholder={`ELIGIBILITY\n- Minimum 3 years operating in South Asia.\n\nREQUIRED DOCUMENTS\n- Audited financial statements (PDF).\n\nEVALUATION CRITERIA\n- Technical approach: 60%\n- Value for money: 40%`}
              className="w-full p-3 rounded-[9px] border border-ink/15 text-sm leading-relaxed"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add to inbox</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
