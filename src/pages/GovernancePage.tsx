import React, { useState } from 'react';
import { Download, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  GlassCard,
  PageMeta,
} from '../components/ui/Primitives';
import { ROLE_LABELS, ROLE_PERMISSIONS } from '../lib/stateMachine';
import { useGrantStore } from '../store/useGrantStore';
import type { Role } from '../types/grantpilot';

export const GovernancePage: React.FC = () => {
  const { state, setActiveRole, exportAllJson, resetDemoData } = useGrantStore();
  const [resetConfirm, setResetConfirm] = useState(false);

  const roles: Role[] = ['PROPOSAL_LEAD', 'WRITER', 'REVIEWER', 'VIEWER'];

  return (
    <div className="space-y-5">
      <PageMeta
        title="Governance & Audit Trail — GrantPilot"
        description="Role switcher with permission enforcement, audit log, gateway run log, JSON export, and demo reset."
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">Governance</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Role-based access controls, audit log, data export, and demo state reset.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={exportAllJson}>
            <Download className="h-4 w-4" />
            Export JSON
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setResetConfirm(true)}
          >
            <RotateCcw className="h-4 w-4" />
            Reset demo data
          </Button>
        </div>
      </div>

      {/* Role Switcher & Permission Matrix */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-ink">
          <ShieldCheck className="h-4 w-4 text-teal-brand" />
          Active role switcher
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {roles.map((r) => {
            const active = state.activeRole === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setActiveRole(r)}
                className={`text-left rounded-[12px] p-3.5 border min-h-[44px] transition-colors ${
                  active
                    ? 'bg-teal-brand text-white border-teal-brand'
                    : 'bg-white/80 text-ink border-ink/15 hover:bg-white'
                }`}
              >
                <p className="text-sm font-semibold">{ROLE_LABELS[r]}</p>
                <p className={`text-xs mt-0.5 ${active ? 'text-white/85' : 'text-ink-muted'}`}>
                  {r === 'PROPOSAL_LEAD'
                    ? 'Manages pipeline, drafts & submission recording'
                    : r === 'WRITER'
                      ? 'Drafts sections, inserts library answers & ticks tasks'
                      : r === 'REVIEWER'
                        ? 'Approves or requests changes on sections only'
                        : 'Strictly read-only across workspace'}
                </p>
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto pt-2">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-ink/10 text-left text-ink-muted">
                <th className="py-2 pr-3 font-semibold">Capability</th>
                {roles.map((r) => (
                  <th key={r} className="py-2 px-2 font-semibold">
                    {ROLE_LABELS[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {[
                { key: 'canCreateOpportunity', label: 'Add opportunity' },
                { key: 'canExtract', label: 'Extract requirements' },
                { key: 'canEditSection', label: 'Edit draft sections' },
                { key: 'canApproveSection', label: 'Approve sections' },
                { key: 'canTransitionOpportunity', label: 'Change state machine' },
                { key: 'canRecordSubmission', label: 'Record submission' },
              ].map((cap) => (
                <tr key={cap.key}>
                  <td className="py-2 pr-3 font-medium text-ink">{cap.label}</td>
                  {roles.map((r) => {
                    const ok = ROLE_PERMISSIONS[r][cap.key as keyof (typeof ROLE_PERMISSIONS)[Role]];
                    return (
                      <td key={r} className="py-2 px-2">
                        {ok ? (
                          <Badge tone="ok">Yes</Badge>
                        ) : (
                          <Badge tone="neutral">No</Badge>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Audit Trail */}
      <GlassCard className="p-5 space-y-3">
        <h2 className="text-base font-semibold text-ink">
          Audit trail ({state.auditTrail.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-ink/10 text-left text-ink-muted">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {state.auditTrail.slice(0, 40).map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-ink-subtle tabular">
                    {new Date(ev.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap font-medium text-ink">
                    {ev.actor}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-ink-muted">{ev.action}</td>
                  <td className="py-2.5 pr-3">
                    <Badge
                      tone={
                        ev.status === 'OK'
                          ? 'ok'
                          : ev.status === 'REJECTED'
                            ? 'danger'
                            : 'info'
                      }
                    >
                      {ev.status}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-ink-muted">{ev.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Gateway Run Log */}
      <GlassCard className="p-5 space-y-3">
        <h2 className="text-base font-semibold text-ink">
          Extraction &amp; drafting gateway log ({state.gatewayLogs.length})
        </h2>
        <p className="text-xs text-ink-muted">
          Every automated extraction, fit check, and draft generation call passes through one gateway and logs honestly as <strong>RULE_BASED_FALLBACK</strong> (no live LLM API configured in browser).
        </p>
        <ul className="space-y-2 text-xs">
          {state.gatewayLogs.slice(0, 15).map((g) => (
            <li
              key={g.id}
              className="rounded-lg border border-ink/10 bg-white/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <span className="font-semibold text-ink">{g.task}</span> ·{' '}
                <span className="text-ink-muted">{g.outputSummary}</span>
              </div>
              <Badge tone="warn">Rule-based fallback</Badge>
            </li>
          ))}
        </ul>
      </GlassCard>

      <ConfirmDialog
        open={resetConfirm}
        title="Reset all demo data?"
        description="This replaces all changes stored in localStorage with the original seeded opportunities, profile, library, and audit trail."
        confirmLabel="Reset demo data"
        onConfirm={resetDemoData}
        onCancel={() => setResetConfirm(false)}
      />
    </div>
  );
};
