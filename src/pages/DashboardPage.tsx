import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Compass,
  FolderOpen,
  TrendingUp,
} from 'lucide-react';
import {
  Badge,
  Button,
  DeadlineChip,
  FitBadge,
  GlassCard,
  OpportunityStateBadge,
  PageMeta,
  ReadinessRing,
} from '../components/ui/Primitives';
import { computeReadiness, daysUntil, formatBudgetRange, formatCurrency } from '../lib/engine';
import { OPPORTUNITY_STATE_LABELS } from '../lib/stateMachine';
import { useGrantStore } from '../store/useGrantStore';
import type { Currency, OpportunityState } from '../types/grantpilot';

const ACTIVE_STATES: OpportunityState[] = ['NEW', 'ANALYZING', 'DRAFTING', 'IN_REVIEW', 'READY'];

export const DashboardPage: React.FC = () => {
  const { state } = useGrantStore();

  const metrics = useMemo(() => {
    const active = state.opportunities.filter((o) => ACTIVE_STATES.includes(o.state));
    const deadlinesThisWeek = active.filter((o) => {
      const d = daysUntil(o.deadline);
      return d >= 0 && d <= 7;
    });
    const overdueCount = active.filter((o) => daysUntil(o.deadline) < 0).length;

    const readinessScores = active.map((o) => computeReadiness(o).score);
    const avgReadiness =
      readinessScores.length > 0
        ? Math.round(readinessScores.reduce((a, b) => a + b, 0) / readinessScores.length)
        : 0;

    const won = state.opportunities.filter((o) => o.state === 'WON').length;
    const lost = state.opportunities.filter((o) => o.state === 'LOST').length;
    const winRate = won + lost > 0 ? Math.round((won / (won + lost)) * 100) : null;

    const pipelineByCurrency = active.reduce<Record<Currency, number>>(
      (acc, o) => {
        acc[o.currency] = (acc[o.currency] || 0) + o.budgetMax;
        return acc;
      },
      { USD: 0, EUR: 0, BDT: 0 }
    );

    const byState = state.opportunities.reduce<Partial<Record<OpportunityState, number>>>((acc, o) => {
      acc[o.state] = (acc[o.state] || 0) + 1;
      return acc;
    }, {});

    const urgentTasks = active.flatMap((o) =>
      o.checklist
        .filter((c) => c.mandatory && !c.done)
        .map((c) => ({ oppId: o.id, oppTitle: o.title, deadline: o.deadline, item: c }))
    );
    urgentTasks.sort((a, b) => daysUntil(a.deadline) - daysUntil(b.deadline));

    return {
      active,
      deadlinesThisWeek,
      overdueCount,
      avgReadiness,
      won,
      lost,
      winRate,
      pipelineByCurrency,
      byState,
      urgentTasks: urgentTasks.slice(0, 6),
    };
  }, [state.opportunities]);

  const happyGrant = state.opportunities.find((o) => o.id === 'opp-grant-happy');

  return (
    <div className="space-y-6">
      <PageMeta
        title="Dashboard — GrantPilot"
        description="Live pipeline metrics, readiness scores, upcoming deadlines, and urgent compliance tasks."
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">Dashboard</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {state.profile.name} <span className="text-ink-subtle">({state.profile.localName})</span> · Every number computed live from workspace state
          </p>
        </div>
        <Link to="/app/inbox">
          <Button variant="secondary" className="w-full sm:w-auto">
            Open Opportunity Inbox
          </Button>
        </Link>
      </div>

      {/* Judge Tour Strip */}
      <GlassCard className="p-4 sm:p-5 border-teal-brand/25 bg-teal-tint/60">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-teal-brand">
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Judge tour: complete the core workflow in under 3 minutes</span>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted break-words">
              1. Open the health grant call &rarr; 2. Click <strong>Extract requirements</strong> &rarr; 3. Open <strong>Proposal Studio</strong>, generate draft, approve sections, mark Ready &amp; record submission.
            </p>
          </div>
          {happyGrant && (
            <Link to={`/app/opportunities/${happyGrant.id}`} className="shrink-0">
              <Button size="sm" className="w-full md:w-auto">
                Open grant call
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          )}
        </div>
      </GlassCard>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <GlassCard className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted text-xs font-medium">
            <span>Active opportunities</span>
            <FolderOpen className="h-4 w-4 text-teal-brand" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-ink mt-2 tabular">
            {metrics.active.length}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            {metrics.overdueCount > 0 ? `${metrics.overdueCount} overdue` : 'No overdue items'}
          </p>
        </GlassCard>

        <GlassCard className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted text-xs font-medium">
            <span>Deadlines within 7d</span>
            <CalendarClock className="h-4 w-4 text-status-warn" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-ink mt-2 tabular">
            {metrics.deadlinesThisWeek.length}
          </p>
          <p className="text-xs text-ink-muted mt-1">Active submission dates</p>
        </GlassCard>

        <GlassCard className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted text-xs font-medium">
            <span>Avg readiness</span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-2">
            <div>
              <p className="text-2xl sm:text-3xl font-bold text-ink tabular">
                {metrics.avgReadiness}%
              </p>
              <p className="text-xs text-ink-muted mt-1">Across active bids</p>
            </div>
            <div className="hidden sm:block">
              <ReadinessRing score={metrics.avgReadiness} size={56} strokeWidth={6} />
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted text-xs font-medium">
            <span>Recorded win rate</span>
            <TrendingUp className="h-4 w-4 text-status-ok" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-ink mt-2 tabular">
            {metrics.winRate !== null ? `${metrics.winRate}%` : '—'}
          </p>
          <p className="text-xs text-ink-muted mt-1 tabular">
            {metrics.won} won · {metrics.lost} lost
          </p>
        </GlassCard>
      </div>

      {/* Pipeline by Currency + State Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
        <GlassCard className="lg:col-span-5 p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden">
          <h2 className="text-base font-semibold text-ink">Active pipeline value by currency</h2>
          <div className="space-y-3">
            {(['USD', 'EUR', 'BDT'] as Currency[])
              .filter((c) => metrics.pipelineByCurrency[c] > 0)
              .map((currency) => (
                <div
                  key={currency}
                  className="flex items-center justify-between py-2 border-b border-ink/10 last:border-0"
                >
                  <span className="text-sm font-medium text-ink-muted">{currency} ceiling total</span>
                  <span className="text-base font-bold text-ink tabular">
                    {formatCurrency(metrics.pipelineByCurrency[currency], currency)}
                  </span>
                </div>
              ))}
          </div>
          <p className="text-xs text-ink-subtle">
            Summed directly per currency (no assumed FX conversion). All values simulated.
          </p>
        </GlassCard>

        <GlassCard className="lg:col-span-7 p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden">
          <h2 className="text-base font-semibold text-ink">Opportunities by state</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {(['NEW', 'ANALYZING', 'DRAFTING', 'IN_REVIEW', 'READY', 'SUBMITTED', 'WON', 'LOST', 'WITHDRAWN'] as OpportunityState[]).map(
              (st) => {
                const count = metrics.byState[st] || 0;
                return (
                  <div
                    key={st}
                    className="rounded-[10px] border border-ink/10 bg-white/70 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-ink-muted truncate">
                      {OPPORTUNITY_STATE_LABELS[st]}
                    </span>
                    <span className="text-sm font-bold text-ink tabular">{count}</span>
                  </div>
                );
              }
            )}
          </div>
        </GlassCard>
      </div>

      {/* Active Opportunities + Urgent Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
        <GlassCard className="lg:col-span-7 p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">Active opportunities</h2>
            <Link to="/app/inbox" className="text-xs font-medium text-teal-brand hover:underline shrink-0">
              View all
            </Link>
          </div>
          <div className="space-y-3 min-w-0">
            {metrics.active.map((opp) => {
              const r = computeReadiness(opp);
              return (
                <Link
                  key={opp.id}
                  to={`/app/opportunities/${opp.id}`}
                  className="block w-full min-w-0 overflow-hidden rounded-[12px] border border-ink/10 bg-white/80 hover:bg-white p-3.5 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <OpportunityStateBadge state={opp.state} />
                        <Badge tone="neutral">{opp.type}</Badge>
                        <FitBadge verdict={opp.fit.verdict} score={opp.fit.score} />
                      </div>
                      <p className="text-sm font-semibold text-ink break-words sm:truncate">{opp.title}</p>
                      <p className="text-xs text-ink-muted break-words sm:truncate">
                        {opp.funder} · {formatBudgetRange(opp.budgetMin, opp.budgetMax, opp.currency)}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                      <DeadlineChip isoDate={opp.deadline} />
                      <span className="text-xs font-semibold text-ink tabular">
                        Readiness {r.score}%
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden">
          <h2 className="text-base font-semibold text-ink">Urgent mandatory tasks</h2>
          {metrics.urgentTasks.length === 0 ? (
            <div className="py-6 text-center text-sm text-ink-muted flex flex-col items-center gap-2">
              <CheckCircle2 className="h-6 w-6 text-status-ok" aria-hidden="true" />
              <span>All open mandatory tasks are complete.</span>
            </div>
          ) : (
            <ul className="space-y-2.5 min-w-0">
              {metrics.urgentTasks.map((t) => (
                <li
                  key={t.item.id}
                  className="rounded-[10px] border border-ink/10 bg-white/80 p-3 flex flex-col sm:flex-row sm:items-start gap-2 min-w-0 overflow-hidden"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <AlertTriangle
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        t.item.fromGap ? 'text-status-danger' : 'text-status-warn'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/app/opportunities/${t.oppId}`}
                        className="text-sm font-medium text-ink hover:text-teal-brand break-words line-clamp-2"
                      >
                        {t.item.title}
                      </Link>
                      <p className="text-xs text-ink-muted mt-0.5 truncate">{t.oppTitle}</p>
                    </div>
                  </div>
                  <div className="pl-6 sm:pl-0 shrink-0">
                    <DeadlineChip isoDate={t.deadline} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </div>
  );
};
