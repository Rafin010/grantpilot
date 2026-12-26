import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import { EmptyState, GlassCard, PageMeta } from '../components/ui/Primitives';
import { computeReadiness } from '../lib/engine';
import { useGrantStore } from '../store/useGrantStore';
import type { OpportunityType } from '../types/grantpilot';

export const AnalyticsPage: React.FC = () => {
  const { state } = useGrantStore();

  const stats = useMemo(() => {
    const byType = (['GRANT', 'RFP', 'TENDER'] as OpportunityType[]).map((type) => {
      const items = state.opportunities.filter((o) => o.type === type);
      const won = items.filter((o) => o.state === 'WON').length;
      const lost = items.filter((o) => o.state === 'LOST').length;
      const avgReady =
        items.length > 0
          ? Math.round(items.map((o) => computeReadiness(o).score).reduce((a, b) => a + b, 0) / items.length)
          : 0;
      return {
        type,
        total: items.length,
        won,
        lost,
        winRate: won + lost > 0 ? Math.round((won / (won + lost)) * 100) : null,
        avgReady,
      };
    });

    const missingCounts: Record<string, number> = {};
    for (const o of state.opportunities) {
      for (const c of o.checklist) {
        if (!c.done && c.mandatory) {
          const key = c.fromGap ? `Gap: ${c.title.slice(0, 48)}` : `${c.category}: ${c.title.slice(0, 44)}`;
          missingCounts[key] = (missingCounts[key] || 0) + 1;
        }
      }
    }
    const topMissing = Object.entries(missingCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const readyDurations = state.opportunities
      .filter((o) => o.readyReachedAt && o.noticeReceivedAt)
      .map((o) => {
        const hrs =
          (new Date(o.readyReachedAt!).getTime() - new Date(o.noticeReceivedAt).getTime()) /
          (1000 * 60 * 60);
        return { title: o.title, days: Math.max(0.1, Number((hrs / 24).toFixed(1))) };
      });

    const avgDaysToReady =
      readyDurations.length > 0
        ? (readyDurations.reduce((a, b) => a + b.days, 0) / readyDurations.length).toFixed(1)
        : null;

    const readinessSeries = state.opportunities.map((o) => ({
      id: o.id,
      label: o.title.length > 22 ? `${o.title.slice(0, 22)}...` : o.title,
      score: computeReadiness(o).score,
    }));

    return { byType, topMissing, readyDurations, avgDaysToReady, readinessSeries };
  }, [state.opportunities]);

  if (state.opportunities.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-5 w-5" />}
        title="No analytics data yet"
        description="Add opportunities to compute win rate, readiness, and requirement gap analytics."
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageMeta
        title="Analytics — GrantPilot"
        description="Deterministic analytics computed live from workspace state."
      />

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">Analytics</h1>
        <p className="text-sm text-ink-muted mt-0.5">
          Deterministic computation only from simulated workspace records. No invented forecasts.
        </p>
      </div>

      {/* Win Rate & Readiness by Type */}
      <div className="grid md:grid-cols-3 gap-4">
        {stats.byType.map((row) => (
          <GlassCard key={row.type} className="p-5 space-y-2">
            <p className="text-xs font-semibold text-teal-brand">{row.type}</p>
            <p className="text-2xl font-bold text-ink tabular">
              {row.winRate !== null ? `${row.winRate}% win rate` : 'No closed outcomes'}
            </p>
            <p className="text-xs text-ink-muted tabular">
              {row.total} total · {row.won} won · {row.lost} lost · Avg readiness {row.avgReady}%
            </p>
          </GlassCard>
        ))}
      </div>

      {/* Readiness Bars (Clean SVG) */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">Readiness across opportunities</h2>
          <span className="text-xs text-ink-muted tabular">
            Avg notice-to-ready: {stats.avgDaysToReady ? `${stats.avgDaysToReady} days` : '—'}
          </span>
        </div>
        <div className="space-y-3">
          {stats.readinessSeries.map((item) => (
            <div key={item.id} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-ink truncate pr-3">{item.label}</span>
                <span className="font-bold text-ink tabular">{item.score}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-ink/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    item.score >= 85
                      ? 'bg-status-ok'
                      : item.score >= 50
                        ? 'bg-status-warn'
                        : 'bg-teal-brand'
                  }`}
                  style={{ width: `${item.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Common Missing Requirements */}
      <div className="grid lg:grid-cols-2 gap-4">
        <GlassCard className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-ink">Most common open requirements</h2>
          {stats.topMissing.length === 0 ? (
            <p className="text-sm text-ink-muted">No open mandatory requirements across opportunities.</p>
          ) : (
            <ul className="space-y-2">
              {stats.topMissing.map(([label, count]) => (
                <li
                  key={label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-ink/10 bg-white/80 px-3 py-2 text-xs"
                >
                  <span className="text-ink truncate">{label}</span>
                  <span className="font-bold text-status-warn tabular shrink-0">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-ink">Notice to Ready turnaround</h2>
          {stats.readyDurations.length === 0 ? (
            <p className="text-sm text-ink-muted">
              Mark an opportunity READY to record turnaround time here.
            </p>
          ) : (
            <ul className="space-y-2">
              {stats.readyDurations.map((r) => (
                <li
                  key={r.title}
                  className="flex items-center justify-between gap-2 rounded-lg border border-ink/10 bg-white/80 px-3 py-2 text-xs"
                >
                  <span className="text-ink truncate">{r.title}</span>
                  <span className="font-bold text-teal-brand tabular shrink-0">{r.days} days</span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </div>
  );
};
