import React, { useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, Save } from 'lucide-react';
import { Badge, Button, GlassCard, PageMeta } from '../components/ui/Primitives';
import { useGrantStore } from '../store/useGrantStore';

export const ProfilePage: React.FC = () => {
  const { state, permissions, updateProfile } = useGrantStore();
  const [draft, setDraft] = useState(state.profile);

  const missingFields: string[] = [];
  if (!draft.taxId.trim()) missingFields.push('Tax ID');
  if (!draft.registrationNumbers.length) missingFields.push('Registration numbers');
  if (!draft.certifications.some((c) => c.toLowerCase().includes('iso 27001'))) {
    missingFields.push('ISO 27001 certification (causes gap on National Telemedicine Cloud Platform RFP)');
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile(draft);
  };

  return (
    <div className="space-y-5">
      <PageMeta
        title="Organization Profile — GrantPilot"
        description="Single source of truth used for eligibility fit checks and draft generation."
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Organization Profile
          </h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Single source of truth for fit verdicts and proposal drafts. Missing items surface as gaps, never invented.
          </p>
        </div>
        <Badge tone="warn">SIMULATED PROFILE</Badge>
      </div>

      {missingFields.length > 0 && (
        <GlassCard className="p-4 border-status-warn/30 bg-status-warn-bg/60 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-status-warn">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Missing or noteworthy profile items
          </div>
          <ul className="list-disc pl-5 text-xs text-ink-muted space-y-0.5">
            {missingFields.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </GlassCard>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <GlassCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 font-semibold text-ink">
            <Building2 className="h-4 w-4 text-teal-brand" />
            Legal details &amp; operations
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-ink mb-1">
                Organization name
              </label>
              <input
                id="prof-name"
                disabled={!permissions.canEditProfile}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm disabled:bg-canvas"
              />
            </div>
            <div>
              <label htmlFor="prof-local" className="block text-xs font-medium text-ink mb-1">
                Local name (Bengali)
              </label>
              <input
                id="prof-local"
                disabled={!permissions.canEditProfile}
                value={draft.localName}
                onChange={(e) => setDraft({ ...draft, localName: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm disabled:bg-canvas"
              />
            </div>
            <div>
              <label htmlFor="prof-years" className="block text-xs font-medium text-ink mb-1">
                Years operating
              </label>
              <input
                id="prof-years"
                type="number"
                disabled={!permissions.canEditProfile}
                value={draft.yearsOperating}
                onChange={(e) => setDraft({ ...draft, yearsOperating: Number(e.target.value) })}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm tabular disabled:bg-canvas"
              />
            </div>
            <div>
              <label htmlFor="prof-team" className="block text-xs font-medium text-ink mb-1">
                Team size
              </label>
              <input
                id="prof-team"
                type="number"
                disabled={!permissions.canEditProfile}
                value={draft.teamSize}
                onChange={(e) => setDraft({ ...draft, teamSize: Number(e.target.value) })}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm tabular disabled:bg-canvas"
              />
            </div>
            <div>
              <label htmlFor="prof-budget" className="block text-xs font-medium text-ink mb-1">
                Annual budget (USD)
              </label>
              <input
                id="prof-budget"
                type="number"
                disabled={!permissions.canEditProfile}
                value={draft.annualBudgetUsd}
                onChange={(e) => setDraft({ ...draft, annualBudgetUsd: Number(e.target.value) })}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm tabular disabled:bg-canvas"
              />
            </div>
            <div>
              <label htmlFor="prof-audit" className="block text-xs font-medium text-ink mb-1">
                Audited financial years
              </label>
              <input
                id="prof-audit"
                type="number"
                disabled={!permissions.canEditProfile}
                value={draft.auditedYears}
                onChange={(e) => setDraft({ ...draft, auditedYears: Number(e.target.value) })}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm tabular disabled:bg-canvas"
              />
            </div>
            <div>
              <label htmlFor="prof-regs" className="block text-xs font-medium text-ink mb-1">
                Registrations (comma separated)
              </label>
              <input
                id="prof-regs"
                disabled={!permissions.canEditProfile}
                value={draft.registrationNumbers.join(', ')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    registrationNumbers: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm disabled:bg-canvas"
              />
            </div>
            <div>
              <label htmlFor="prof-certs" className="block text-xs font-medium text-ink mb-1">
                Certifications (comma separated)
              </label>
              <input
                id="prof-certs"
                disabled={!permissions.canEditProfile}
                value={draft.certifications.join(', ')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    certifications: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm disabled:bg-canvas"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-mission" className="block text-xs font-medium text-ink mb-1">
              Mission statement
            </label>
            <textarea
              id="prof-mission"
              rows={3}
              disabled={!permissions.canEditProfile}
              value={draft.missionStatement}
              onChange={(e) => setDraft({ ...draft, missionStatement: e.target.value })}
              className="w-full p-3 rounded-[9px] border border-ink/15 bg-white text-sm disabled:bg-canvas"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-ink/10">
            <p className="text-xs text-ink-muted">
              {permissions.canEditProfile
                ? 'Saving updates future eligibility fit checks and generated drafts.'
                : 'Switch active role to Proposal Lead to edit Organization Profile.'}
            </p>
            <Button type="submit" disabled={!permissions.canEditProfile}>
              <Save className="h-4 w-4" />
              Save profile
            </Button>
          </div>
        </GlassCard>

        <GlassCard className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-ink">Active policies &amp; compliance</h2>
          <div className="flex flex-wrap gap-2">
            {draft.policies.map((pol) => (
              <Badge key={pol} tone="ok">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {pol}
              </Badge>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-ink">
            Documented past projects ({draft.pastProjects.length})
          </h2>
          <div className="grid md:grid-cols-3 gap-3">
            {draft.pastProjects.map((p) => (
              <div key={p.id} className="rounded-[12px] border border-ink/10 bg-white/80 p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-ink-muted tabular">
                  <span>{p.sector}</span>
                  <span>{p.year}</span>
                </div>
                <p className="text-sm font-semibold text-ink">{p.name}</p>
                <p className="text-xs text-ink-muted">{p.funder}</p>
                <p className="text-xs font-semibold text-teal-brand tabular">
                  ${p.valueUsd.toLocaleString()}
                </p>
                <p className="text-xs text-ink-muted leading-relaxed">{p.summary}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      </form>
    </div>
  );
};
