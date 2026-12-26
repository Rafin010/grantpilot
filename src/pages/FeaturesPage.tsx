import React from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { Badge, GlassCard, PageMeta } from '../components/ui/Primitives';

interface FeatureRow {
  name: string;
  description: string;
  where: string;
  to?: string;
  status: 'Implemented' | 'Simulated' | 'Planned';
}

const FEATURES: FeatureRow[] = [
  {
    name: 'One-click live demo entry (no login)',
    description: 'Enters the full workspace with no account, login wall, or password.',
    where: '/demo-user',
    to: '/demo-user',
    status: 'Implemented',
  },
  {
    name: 'Live Dashboard metrics',
    description: 'Active opportunities, deadlines within 7 days, average readiness, win rate, pipeline by currency, and urgent tasks computed in code.',
    where: '/app',
    to: '/app',
    status: 'Implemented',
  },
  {
    name: 'Opportunity Inbox with filters & search',
    description: 'Filter by type (Grant, RFP, Tender), state, fit verdict, deadline window, and keyword search across title, funder, and document text.',
    where: '/app/inbox',
    to: '/app/inbox',
    status: 'Implemented',
  },
  {
    name: 'Add opportunity from pasted notice text',
    description: 'Create a new Grant, RFP, or Tender by pasting full raw notice text and immediately run requirement extraction.',
    where: '/app/inbox ("Add opportunity" as Proposal Lead)',
    to: '/app/inbox',
    status: 'Implemented',
  },
  {
    name: 'Rule-based requirement extraction with source quotes',
    description: 'Parses eligibility, documents, formatting rules, budget limits, evaluation weights, and deadlines with verbatim quotes and "Needs human review" flags. Labelled honestly as rule-based fallback.',
    where: '/app/opportunities/opp-grant-happy ("Extract requirements")',
    to: '/app/opportunities/opp-grant-happy',
    status: 'Implemented',
  },
  {
    name: 'Eligibility Fit Score & gap-to-task conversion',
    description: 'Checks the Organization Profile against extracted eligibility criteria, cites source lines, names gaps, and converts gaps into mandatory checklist tasks.',
    where: '/app/opportunities/opp-rfp-gaps ("Add gap as task")',
    to: '/app/opportunities/opp-rfp-gaps',
    status: 'Implemented',
  },
  {
    name: 'Proposal Studio draft generation with source labels',
    description: 'Creates structured sections following the funder outline using Organization Profile, Answer Library snapshots, and rule-based fallback templates.',
    where: '/app/opportunities/opp-grant-happy/studio ("Generate draft")',
    to: '/app/opportunities/opp-grant-happy/studio',
    status: 'Implemented',
  },
  {
    name: 'Placeholder highlighting & inline fact replacement',
    description: 'Missing organization facts appear as highlighted [NEEDED: ...] placeholders that can be replaced inline with verified text — never silently invented.',
    where: '/app/opportunities/opp-tender-urgent/studio',
    to: '/app/opportunities/opp-tender-urgent/studio',
    status: 'Implemented',
  },
  {
    name: 'Word count tracking against funder limits',
    description: 'Calculates live word count per section against the extracted or configured funder word limit and flags over-limit text.',
    where: '/app/opportunities/:id/studio',
    to: '/app/opportunities/opp-grant-review/studio',
    status: 'Implemented',
  },
  {
    name: 'Live Readiness Score & exact blocker list',
    description: 'Deterministic 0–100 score built from checklist completion (30), documents (20), cleared placeholders (20), section approvals (20), and deadline buffer (10).',
    where: '/app/opportunities/:id and /app/opportunities/:id/studio',
    to: '/app/opportunities/opp-tender-urgent',
    status: 'Implemented',
  },
  {
    name: 'Section collaboration & Reviewer approval gate',
    description: 'Assign teammates, post comments, submit sections to IN_REVIEW, and enforce that only Reviewer can approve or request changes.',
    where: '/app/opportunities/opp-grant-review/studio (switch role to Reviewer)',
    to: '/app/opportunities/opp-grant-review/studio',
    status: 'Implemented',
  },
  {
    name: 'Strict Opportunity & Section state machines',
    description: 'Enforces legal transitions and blocks READY unless mandatory checklist items are done, mandatory sections are approved, and zero placeholders remain.',
    where: '/app/opportunities/:id (rejected transitions log an audit event)',
    to: '/app/opportunities/opp-tender-urgent',
    status: 'Implemented',
  },
  {
    name: 'Manual submission recording & timeline',
    description: 'Records external submission date, funder reference number, and notes in the timeline. Never submits automatically.',
    where: '/app/opportunities/opp-tender-ready ("Record submission")',
    to: '/app/opportunities/opp-tender-ready',
    status: 'Implemented',
  },
  {
    name: 'Clean print/PDF & Markdown proposal export',
    description: 'Prints a clean formatted proposal via browser print stylesheet and downloads a structured .md file including source labels.',
    where: '/app/opportunities/opp-tender-ready/studio ("Print / PDF" & "Download .md")',
    to: '/app/opportunities/opp-tender-ready/studio',
    status: 'Implemented',
  },
  {
    name: 'Reusable Answer Library with immutable snapshots',
    description: 'Searchable, taggable approved answers with create, edit, and delete; editing bumps version without altering already-approved sections.',
    where: '/app/library',
    to: '/app/library',
    status: 'Implemented',
  },
  {
    name: 'Organization Profile (single source of truth)',
    description: 'Editable legal details, years operating, budget, audited years, registrations, certifications, policies, and past projects feeding fit checks and drafts.',
    where: '/app/profile',
    to: '/app/profile',
    status: 'Implemented',
  },
  {
    name: 'Calendar & Deadlines with overdue flagging',
    description: 'Month grid and schedule list for submission deadlines, internal review gates, and expected result dates; overdue items flagged red.',
    where: '/app/calendar',
    to: '/app/calendar',
    status: 'Implemented',
  },
  {
    name: 'Deterministic Analytics',
    description: 'Win rate by opportunity type, readiness bar comparison, most common open requirements, and notice-to-ready turnaround computed directly from state.',
    where: '/app/analytics',
    to: '/app/analytics',
    status: 'Implemented',
  },
  {
    name: 'Governance, RBAC switcher, audit log & JSON export',
    description: 'Switch between Proposal Lead, Writer, Reviewer, and Viewer with live permission enforcement, audit trail, gateway log, JSON download, and Reset demo data.',
    where: '/app/governance',
    to: '/app/governance',
    status: 'Implemented',
  },
  {
    name: 'Browser localStorage persistence',
    description: 'All edits, extractions, comments, approvals, and recorded submissions persist across page refreshes in the browser.',
    where: 'Workspace-wide (reset via /app/governance)',
    to: '/app/governance',
    status: 'Implemented',
  },
  {
    name: 'Seeded opportunities, profile & past outcomes',
    description: 'Pre-loaded grant call, RFP with 2 gaps, urgent 3-day tender, WON/LOST records, teammates, and ShasthyaTech Foundation profile.',
    where: '/app/inbox and /app/profile',
    to: '/app/inbox',
    status: 'Simulated',
  },
  {
    name: 'Live external LLM extraction & drafting',
    description: 'No external LLM API key is connected in this public browser demo; all automated runs use the clearly labelled rule-based fallback.',
    where: 'Not active in this public demo',
    status: 'Planned',
  },
  {
    name: 'Binary PDF/DOCX file upload & OCR ingestion',
    description: 'Uploading raw PDF/Word files with OCR is not implemented in this browser-only demo. Use paste-text ingestion instead.',
    where: 'Not implemented',
    status: 'Planned',
  },
  {
    name: 'Multi-user cloud database, auth & email reminders',
    description: 'Production team authentication, cloud sync, and automated deadline emails require a backend server and are outside this client demo.',
    where: 'Not implemented',
    status: 'Planned',
  },
  {
    name: 'Cloudflare Workers + D1 REST backend deployment',
    description: 'Hono TypeScript API and SQLite D1 schema are authored in backend/, ready to deploy via Wrangler. Live cloud deployment is pending Cloudflare CLI sign-in (wrangler login) on the host machine; frontend currently runs cleanly on the seeded localStorage fallback.',
    where: 'backend/src/index.ts & backend/schema.sql',
    status: 'Planned',
  },
  {
    name: 'Direct external funder portal submission',
    description: 'Excluded by the GrantPilot safety boundary — humans always review, approve, and submit externally.',
    where: 'Excluded by design',
    status: 'Planned',
  },
];

export const FeaturesPage: React.FC = () => {
  const counts = {
    Implemented: FEATURES.filter((f) => f.status === 'Implemented').length,
    Simulated: FEATURES.filter((f) => f.status === 'Simulated').length,
    Planned: FEATURES.filter((f) => f.status === 'Planned').length,
  };

  return (
    <PublicLayout>
      <PageMeta
        title="Verified Features — GrantPilot"
        description="Honest, numbered feature matrix distinguishing Implemented, Simulated, and Planned capabilities."
        canonicalPath="/features"
      />

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
            Features &amp; honesty ledger
          </h1>
          <p className="text-sm sm:text-base text-ink-muted max-w-2xl leading-relaxed">
            Every feature below lists exactly what it does, where to test it in the live demo, and its honest status. Claims marked <strong>Implemented</strong> can be executed end to end right now with no login.
          </p>
          <div className="flex flex-wrap gap-2 pt-1 tabular">
            <Badge tone="ok">{counts.Implemented} Implemented</Badge>
            <Badge tone="warn">{counts.Simulated} Simulated</Badge>
            <Badge tone="neutral">{counts.Planned} Planned</Badge>
          </div>
        </div>

        <GlassCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-ink/10 bg-white/60 text-left text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Feature</th>
                  <th className="py-3 px-4">What it does</th>
                  <th className="py-3 px-4">Where to try it</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {FEATURES.map((f, i) => (
                  <tr key={f.name} className="align-top hover:bg-white/50">
                    <td className="py-3.5 px-4 text-xs font-semibold text-ink-subtle tabular">
                      {i + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-ink whitespace-nowrap sm:whitespace-normal">
                      {f.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs sm:text-sm text-ink-muted leading-relaxed min-w-[220px]">
                      {f.description}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-muted min-w-[170px]">
                      {f.to ? (
                        <Link to={f.to} className="text-teal-brand font-medium hover:underline">
                          {f.where}
                        </Link>
                      ) : (
                        <span>{f.where}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <Badge
                        tone={
                          f.status === 'Implemented'
                            ? 'ok'
                            : f.status === 'Simulated'
                              ? 'warn'
                              : 'neutral'
                        }
                      >
                        {f.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </section>
    </PublicLayout>
  );
};
