import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { FileCheck2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Primitives';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 glass-panel border-x-0 border-t-0 rounded-none">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 text-ink font-semibold shrink-0">
            <span className="h-9 w-9 rounded-[10px] bg-teal-brand text-white flex items-center justify-center">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-[17px] tracking-tight">GrantPilot</span>
          </Link>

          <nav aria-label="Public navigation" className="hidden sm:flex items-center gap-1">
            {[
              { to: '/features', label: 'Features' },
              { to: '/docs', label: 'How it works' },
              { to: '/privacy', label: 'Privacy' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-teal-tint text-teal-brand'
                      : 'text-ink-muted hover:text-ink hover:bg-ink/5'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <Link to="/demo-user">
            <Button size="sm" className="px-3.5 sm:px-4 whitespace-nowrap">
              View live demo
            </Button>
          </Link>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-ink/10 bg-white/60 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-ink-muted">
          <div>
            <p className="font-semibold text-ink">GrantPilot</p>
            <p className="mt-1">
              GrantPilot drafts and checks. It never submits proposals externally; a human reviews and approves every submission.
            </p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2 shrink-0">
            <Link to="/features" className="hover:text-teal-brand underline-offset-4 hover:underline">
              Features
            </Link>
            <Link to="/docs" className="hover:text-teal-brand underline-offset-4 hover:underline">
              Docs
            </Link>
            <Link to="/privacy" className="hover:text-teal-brand underline-offset-4 hover:underline">
              Privacy
            </Link>
            <Link to="/demo-user" className="hover:text-teal-brand underline-offset-4 hover:underline">
              Live demo
            </Link>
            <a href="/llms.txt" className="hover:text-teal-brand underline-offset-4 hover:underline">
              llms.txt
            </a>
            <a href="/sitemap.xml" className="hover:text-teal-brand underline-offset-4 hover:underline">
              Sitemap
            </a>
            <a
              href="https://github.com/Rafin010/grantpilot"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-teal-brand underline-offset-4 hover:underline"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
};
