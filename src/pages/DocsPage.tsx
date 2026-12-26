import React from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { Badge, Button, GlassCard, PageMeta } from '../components/ui/Primitives';

export const DocsPage: React.FC = () => {
  return (
    <PublicLayout>
      <PageMeta
        title="How GrantPilot Works — Docs & Safety Boundary"
        description="State machine rules, readiness score formula, rule-based fallback transparency, and safety boundary."
        canonicalPath="/docs"
      />

      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
            How GrantPilot works
          </h1>
          <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
            A plain-language reference covering what is real in this browser demo, what is simulated, and the exact rules enforced in code.
          </p>
        </div>

        <GlassCard className="p-6 space-y-3">
          <h2 className="text-lg font-semibold text-ink">Safety boundary</h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            GrantPilot drafts and checks. It never submits proposals externally, never invents organization facts, figures, or registrations, and requires a human Reviewer to approve every mandatory section before an opportunity can move to <strong>READY</strong>.
          </p>
        </GlassCard>

        <GlassCard className="p-6 space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">Honest AI fallback disclosure</h2>
            <Badge tone="warn">Rule-based fallback</Badge>
          </div>
          <p className="text-sm text-ink-muted leading-relaxed">
            No external LLM API key is embedded in this public client-side application. Every automated requirement extraction, fit evaluation, and proposal draft generation runs through a single gateway function (<code className="text-xs bg-canvas px-1.5 py-0.5 rounded">src/lib/engine.ts</code>) using deterministic keyword and structure rules. Every such output is labelled <strong>"Rule-based fallback - not AI-generated."</strong> and logs an entry in Governance &rarr; Gateway Log.
          </p>
        </GlassCard>

        <GlassCard className="p-6 space-y-3">
          <h2 className="text-lg font-semibold text-ink">Enforced state machines</h2>
          <div className="space-y-2 text-sm text-ink-muted leading-relaxed">
            <p>
              <strong className="text-ink">Opportunity states:</strong> NEW &rarr; ANALYZING &rarr; DRAFTING &rarr; IN_REVIEW &rarr; READY &rarr; SUBMITTED &rarr; WON or LOST. WITHDRAWN is permitted from any state prior to SUBMITTED.
            </p>
            <p>
              <strong className="text-ink">Section states:</strong> DRAFT &rarr; IN_REVIEW &rarr; APPROVED, or CHANGES_REQUESTED &rarr; DRAFT. Only the <strong>Reviewer</strong> role may approve sections or request changes.
            </p>
            <p>
              <strong className="text-ink">READY gate invariants:</strong> An opportunity cannot enter READY until all mandatory checklist items are checked, all mandatory sections are APPROVED, and zero unfilled placeholders remain.
            </p>
          </div>
        </GlassCard>

        <GlassCard className="p-6 space-y-3">
          <h2 className="text-lg font-semibold text-ink">Readiness score formula (100 points)</h2>
          <ul className="list-disc pl-5 text-sm text-ink-muted space-y-1">
            <li>Mandatory checklist completion: <strong>30 points</strong></li>
            <li>Required documents verified: <strong>20 points</strong></li>
            <li>Zero unfilled placeholders (each open placeholder deducts 7 pts): <strong>20 points</strong></li>
            <li>Mandatory sections approved by Reviewer: <strong>20 points</strong></li>
            <li>Deadline buffer (overdue = 0, &le;3d = 4, &le;7d = 7, &gt;7d = 10): <strong>10 points</strong></li>
          </ul>
        </GlassCard>

        <GlassCard className="p-6 space-y-3">
          <h2 className="text-lg font-semibold text-ink">Simulated vs. Implemented</h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            The seeded organization (ShasthyaTech Foundation), teammates, funder notices, budgets, and past WON/LOST proposals are <strong>SIMULATED</strong>. All UI actions — filtering, extraction, gap tasks, editing, placeholder replacement, approvals, state validation, JSON/Markdown/Print exports, and persistence — are genuinely <strong>Implemented</strong> in React + TypeScript with localStorage.
          </p>
        </GlassCard>

        <GlassCard className="p-6 space-y-4">
          <h2 className="text-lg font-semibold text-ink">Frequently asked questions</h2>
          <dl className="space-y-4 text-sm leading-relaxed">
            <div>
              <dt className="font-semibold text-ink">Does GrantPilot submit proposals automatically?</dt>
              <dd className="text-ink-muted mt-1">
                No. GrantPilot drafts, checks compliance, and enforces Reviewer approval gates. A human always submits externally and records the date and reference number manually.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Does the live demo require an account or login?</dt>
              <dd className="text-ink-muted mt-1">
                No. Open <Link to="/demo-user" className="text-teal-brand hover:underline">/demo-user</Link> to launch the full workspace immediately with zero login or password.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Is the extraction powered by an external AI model?</dt>
              <dd className="text-ink-muted mt-1">
                No live external LLM API key is connected in this public browser demo. Requirement extraction, fit evaluation, and drafting use a deterministic rule-based fallback labelled &ldquo;Rule-based fallback - not AI-generated.&rdquo;
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Does editing the Answer Library change already-approved sections?</dt>
              <dd className="text-ink-muted mt-1">
                No. Inserting an approved answer saves a versioned snapshot inside the proposal section, so future library edits never alter previously approved text.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Where is my demo progress stored?</dt>
              <dd className="text-ink-muted mt-1">
                All edits persist locally in your browser&apos;s <code className="text-xs bg-canvas px-1.5 py-0.5 rounded">localStorage</code>. You can restore the original seeded dataset anytime from Governance &rarr; Reset demo data.
              </dd>
            </div>
          </dl>
          <div className="pt-2">
            <Link to="/demo-user">
              <Button>Launch live demo</Button>
            </Link>
          </div>
        </GlassCard>
      </article>
    </PublicLayout>
  );
};
