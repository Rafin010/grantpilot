import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, GlassCard, PageMeta } from '../components/ui/Primitives';
import { daysUntil, formatDateShort } from '../lib/engine';
import { useGrantStore } from '../store/useGrantStore';

interface CalItem {
  id: string;
  date: string;
  label: string;
  kind: 'SUBMISSION' | 'INTERNAL_REVIEW' | 'RESULT';
  oppId: string;
  oppTitle: string;
  overdue: boolean;
}

export const CalendarPage: React.FC = () => {
  const { state } = useGrantStore();
  const [monthOffset, setMonthOffset] = useState(0);

  const viewDate = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  }, [monthOffset]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();

  const events = useMemo<CalItem[]>(() => {
    const list: CalItem[] = [];
    for (const o of state.opportunities) {
      const closed = ['SUBMITTED', 'WON', 'LOST', 'WITHDRAWN'].includes(o.state);
      list.push({
        id: `${o.id}-sub`,
        date: o.deadline,
        label: 'Submission deadline',
        kind: 'SUBMISSION',
        oppId: o.id,
        oppTitle: o.title,
        overdue: !closed && daysUntil(o.deadline) < 0,
      });
      list.push({
        id: `${o.id}-rev`,
        date: o.internalReviewDeadline,
        label: 'Internal review',
        kind: 'INTERNAL_REVIEW',
        oppId: o.id,
        oppTitle: o.title,
        overdue: !closed && o.state !== 'READY' && daysUntil(o.internalReviewDeadline) < 0,
      });
      if (o.expectedResultDate) {
        list.push({
          id: `${o.id}-res`,
          date: o.expectedResultDate,
          label: 'Expected result',
          kind: 'RESULT',
          oppId: o.id,
          oppTitle: o.title,
          overdue: false,
        });
      }
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [state.opportunities]);

  const byDate = useMemo(() => {
    const map: Record<string, CalItem[]> = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="space-y-5">
      <PageMeta
        title="Calendar & Deadlines — GrantPilot"
        description="Month view of submission deadlines, internal review gates, and expected result dates."
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Calendar &amp; Deadlines
          </h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Past unsubmitted deadlines are flagged red, never hidden.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonthOffset((m) => m - 1)}
            className="touch-target flex items-center justify-center rounded-[10px] border border-ink/15 bg-white hover:bg-canvas"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center text-sm font-semibold text-ink tabular">
            {monthLabel}
          </span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setMonthOffset((m) => m + 1)}
            className="touch-target flex items-center justify-center rounded-[10px] border border-ink/15 bg-white hover:bg-canvas"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Month Grid (Desktop/Tablet) */}
      <GlassCard className="hidden md:block p-4 overflow-x-auto">
        <div className="grid grid-cols-7 gap-2 mb-2 text-xs font-semibold text-ink-muted text-center">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {cells.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="min-h-[96px] rounded-lg bg-canvas/50" />;
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayEvents = byDate[iso] || [];
            const isToday = iso === new Date().toISOString().slice(0, 10);
            return (
              <div
                key={iso}
                className={`min-h-[96px] rounded-lg border p-2 space-y-1 ${
                  isToday ? 'border-teal-brand bg-teal-tint/40' : 'border-ink/10 bg-white/80'
                }`}
              >
                <span className="text-xs font-semibold text-ink tabular">{day}</span>
                <div className="space-y-1">
                  {dayEvents.map((ev) => (
                    <Link
                      key={ev.id}
                      to={`/app/opportunities/${ev.oppId}`}
                      className={`block text-[11px] leading-tight rounded px-1.5 py-1 truncate font-medium ${
                        ev.overdue
                          ? 'bg-status-danger-bg text-status-danger'
                          : ev.kind === 'SUBMISSION'
                            ? 'bg-status-warn-bg text-status-warn'
                            : ev.kind === 'INTERNAL_REVIEW'
                              ? 'bg-teal-tint text-teal-brand'
                              : 'bg-ink/5 text-ink-muted'
                      }`}
                    >
                      {ev.label}: {ev.oppTitle}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Upcoming List (All viewports, primary on mobile) */}
      <GlassCard className="p-5 space-y-3">
        <h2 className="text-base font-semibold text-ink">All scheduled dates</h2>
        <ul className="divide-y divide-ink/10">
          {events.map((ev) => (
            <li key={ev.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <Link
                  to={`/app/opportunities/${ev.oppId}`}
                  className="text-sm font-semibold text-ink hover:text-teal-brand truncate block"
                >
                  {ev.oppTitle}
                </Link>
                <p className="text-xs text-ink-muted">{ev.label}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {ev.overdue && <Badge tone="danger">Overdue</Badge>}
                <Badge
                  tone={
                    ev.kind === 'SUBMISSION'
                      ? 'warn'
                      : ev.kind === 'INTERNAL_REVIEW'
                        ? 'teal'
                        : 'neutral'
                  }
                  className="tabular"
                >
                  {formatDateShort(ev.date)}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
};
