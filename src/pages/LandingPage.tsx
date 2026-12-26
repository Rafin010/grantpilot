import React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Clock,
  FileSearch,
  FileText,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { Badge, Button, GlassCard, PageMeta } from '../components/ui/Primitives';

export const LandingPage: React.FC = () => {
  return (
    <PublicLayout>
      <PageMeta
        title="GrantPilot — From tender notice to winning proposal, in hours not weeks"
        description="Turn grant calls, RFPs, and tenders into evidence-linked compliance checklists, draft proposals, and reviewed submissions."
        canonicalPath="/"
      />

      {/* Hero — fits above the fold cleanly on phone and desktop */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-14 pb-10 sm:pb-14">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <Badge tone="teal">Simulated demo workspace · No login required</Badge>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink leading-[1.12]">
              From tender notice to winning proposal, in hours not weeks.
            </h1>
            <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-2xl">
              GrantPilot ingests grant calls, RFPs, and tenders, extracts every mandatory requirement with exact source quotes, drafts sections from your organization profile, and tracks human review to submission.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link to="/demo-user" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto">
                  View live demo
                </Button>
              </Link>
              <Link to="/features" className="w-full sm:w-auto">
                <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                  Read verified features
                </Button>
              </Link>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 pt-3">
              {[
                { icon: CheckSquare, text: 'Never miss a mandatory requirement' },
                { icon: FileText, text: 'Draft structured proposals in hours' },
                { icon: Clock, text: 'Submit reviewed bids on time' },
              ].map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.text}
                    className="flex items-start gap-2.5 text-sm font-medium text-ink"
                  >
                    <Icon className="h-4 w-4 text-teal-brand shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{b.text}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3-Step Workflow Preview Card */}
          <div className="lg:col-span-5">
            <GlassCard className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-ink/10">
                <h2 className="text-sm font-semibold text-ink">How the 3-minute workflow runs</h2>
                <Badge tone="warn">SIMULATED</Badge>
              </div>
              <ol className="space-y-4">
                {[
                  {
                    step: '1',
                    title: 'Open the notice & extract requirements',
                    desc: 'One click reads the full grant call and quotes every mandatory criterion, document, budget cap, and deadline verbatim.',
                    icon: FileSearch,
                  },
                  {
                    step: '2',
                    title: 'Check eligibility fit & generate draft',
                    desc: 'Compares your profile against every criterion, highlights gaps, and fills sections with source labels and placeholders.',
                    icon: FileText,
                  },
                  {
                    step: '3',
                    title: 'Review, approve & record submission',
                    desc: 'Reviewers approve sections; readiness enforces zero open blockers before a human records the final submission.',
                    icon: Users,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.step} className="flex items-start gap-3">
                      <span className="h-8 w-8 rounded-lg bg-teal-tint text-teal-brand font-bold text-sm flex items-center justify-center shrink-0 tabular">
                        {item.step}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Icon className="h-4 w-4 text-teal-brand shrink-0" aria-hidden="true" />
                          <p className="text-sm font-semibold text-ink">{item.title}</p>
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{item.desc}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </GlassCard>
          </div>
        </div>
      </section>

      {/* Honest Boundaries & Who Uses It */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-10">
        <div className="grid md:grid-cols-3 gap-4">
          <GlassCard subtle className="p-5 space-y-2">
            <div className="flex items-center gap-2 text-ink font-semibold text-sm">
              <ShieldCheck className="h-4 w-4 text-teal-brand" aria-hidden="true" />
              Safety boundary
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">
              GrantPilot drafts and checks. It never submits proposals externally, never invents organization facts, and requires human review and approval before submission.
            </p>
          </GlassCard>

          <GlassCard subtle className="p-5 space-y-2">
            <h2 className="font-semibold text-sm text-ink">Honest AI transparency</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              No external LLM API key is connected in this public browser demo. Requirement extraction and drafting run on a deterministic rule-based fallback and are labelled clearly in the interface.
            </p>
          </GlassCard>

          <GlassCard subtle className="p-5 space-y-2">
            <h2 className="font-semibold text-sm text-ink">Business model (hypothesis)</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Planned model: per-organization subscription with team seats, plus usage pricing for high-volume bid teams. This demo shows seeded simulated opportunities, not live customer traction or revenue.
            </p>
          </GlassCard>
        </div>
      </section>
    </PublicLayout>
  );
};
