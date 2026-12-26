import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { Badge, Button, GlassCard, PageMeta } from '../components/ui/Primitives';

export const DemoEntryPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <PublicLayout>
      <PageMeta
        title="Enter Live Demo — GrantPilot"
        description="One-click access to the GrantPilot demo workspace. No login or password required."
        canonicalPath="/demo-user"
      />

      <section className="max-w-xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <GlassCard className="p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2">
            <Badge tone="teal">No login required</Badge>
            <Badge tone="warn">SIMULATED</Badge>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Launch the GrantPilot demo workspace
          </h1>

          <p className="text-sm text-ink-muted leading-relaxed">
            You are entering a pre-seeded workspace for <strong>ShasthyaTech Foundation (স্বাস্থ্যটেক ফাউন্ডেশন)</strong>, a fictional Dhaka-based health-technology NGO. All changes save locally in your browser so you can refresh safely.
          </p>

          <ul className="space-y-2 text-sm text-ink">
            {[
              'One complete health grant call ready for requirement extraction and drafting',
              'One RFP demonstrating two real eligibility gaps against the profile',
              'One urgent tender closing in 3 days plus past WON and LOST outcomes',
              'Eight reusable approved answers in the Answer Library',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-status-ok shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="rounded-[10px] bg-status-warn-bg border border-status-warn/25 p-3 flex items-start gap-2.5 text-xs text-status-warn">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              All demo opportunities, registrations, and figures are simulated. Extraction and drafting use a rule-based fallback clearly labelled in the UI.
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Button size="lg" className="flex-1" onClick={() => navigate('/app')}>
              Open workspace dashboard
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => navigate('/app/opportunities/opp-grant-happy')}
            >
              Jump to grant call
            </Button>
          </div>
        </GlassCard>
      </section>
    </PublicLayout>
  );
};
