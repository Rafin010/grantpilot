import React from 'react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { GlassCard, PageMeta } from '../components/ui/Primitives';

export const PrivacyPage: React.FC = () => {
  return (
    <PublicLayout>
      <PageMeta
        title="Privacy & Data Note — GrantPilot"
        description="Plain-language explanation of how GrantPilot handles data in this public browser demo."
        canonicalPath="/privacy"
      />

      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-5">
        <h1 className="text-3xl font-bold text-ink tracking-tight">Privacy &amp; data note</h1>
        <GlassCard className="p-6 space-y-4 text-sm text-ink-muted leading-relaxed">
          <p>
            <strong className="text-ink">1. Browser-only storage:</strong> In this public demo, all data you create, edit, extract, or approve is stored exclusively in your own browser&apos;s <code className="text-xs bg-canvas px-1.5 py-0.5 rounded">localStorage</code>. Nothing is sent to a GrantPilot backend server or third-party AI API.
          </p>
          <p>
            <strong className="text-ink">2. No accounts or tracking cookies:</strong> GrantPilot requires no login, no email, and no password to explore the demo. No advertising trackers or third-party analytics cookies are used.
          </p>
          <p>
            <strong className="text-ink">3. Do not paste confidential production secrets:</strong> Although data stays in your browser, please avoid pasting sensitive personal data, passwords, or private API keys into the public demo workspace.
          </p>
          <p>
            <strong className="text-ink">4. Delete or reset anytime:</strong> Visit Governance &rarr; <strong>Reset demo data</strong> inside the workspace (or clear site data in your browser) to wipe all changes instantly.
          </p>
        </GlassCard>
      </article>
    </PublicLayout>
  );
};
