import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  FileCheck2,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Menu,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { ROLE_LABELS } from '../../lib/stateMachine';
import { useGrantStore } from '../../store/useGrantStore';
import type { Role } from '../../types/grantpilot';
import { ToastContainer } from '../ui/Primitives';
import { useEffect } from 'react';

const PRIMARY_NAV = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/inbox', label: 'Inbox', icon: Inbox },
  { to: '/app/library', label: 'Library', icon: BookOpen },
  { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
];

const SECONDARY_NAV = [
  { to: '/app/profile', label: 'Organization', icon: Building2 },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/app/governance', label: 'Governance', icon: ShieldCheck },
];

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, globalSearch, setGlobalSearch, setActiveRole, toasts, dismissToast } =
    useGrantStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) robots.setAttribute('content', 'noindex, nofollow');
    return () => {
      const r = document.querySelector('meta[name="robots"]');
      if (r) r.setAttribute('content', 'index, follow, max-image-preview:large, max-snippet:-1');
    };
  }, []);

  const openSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      navigate('/app/inbox');
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 glass-panel border-y-0 border-l-0 rounded-none z-30">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-ink/10 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 text-ink font-semibold">
            <span className="h-8 w-8 rounded-[9px] bg-teal-brand text-white flex items-center justify-center">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[16px] tracking-tight">GrantPilot</span>
          </Link>
          <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded bg-status-warn-bg text-status-warn border border-status-warn/25">
            DEMO
          </span>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-3 min-h-[42px] rounded-[10px] text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-teal-brand text-white'
                        : 'text-ink-muted hover:text-ink hover:bg-ink/5'
                    )
                  }
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-xs font-medium text-ink-subtle">Workspace</p>
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-3 min-h-[42px] rounded-[10px] text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-teal-brand text-white'
                        : 'text-ink-muted hover:text-ink hover:bg-ink/5'
                    )
                  }
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="space-y-1 pt-2 border-t border-ink/10">
            <NavLink
              to="/features"
              className="flex items-center gap-3 px-3 min-h-[38px] rounded-[10px] text-sm text-ink-muted hover:text-ink hover:bg-ink/5"
            >
              <ListChecks className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
              <span>Features honesty page</span>
            </NavLink>
          </div>
        </nav>

        <div className="p-3 border-t border-ink/10 bg-white/50">
          <label htmlFor="sidebar-role-select" className="block text-xs font-medium text-ink-muted mb-1.5">
            Active role
          </label>
          <select
            id="sidebar-role-select"
            value={state.activeRole}
            onChange={(e) => setActiveRole(e.target.value as Role)}
            className="w-full min-h-[40px] px-3 rounded-[9px] bg-white border border-ink/15 text-sm font-medium text-ink"
          >
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 glass-panel border-x-0 border-t-0 rounded-none h-16 px-4 sm:px-6 flex items-center gap-3">
          <Link to="/" className="lg:hidden flex items-center gap-2 text-ink font-semibold shrink-0">
            <span className="h-8 w-8 rounded-[9px] bg-teal-brand text-white flex items-center justify-center">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>

          <form onSubmit={openSearchSubmit} className="flex-1 max-w-md min-w-0">
            <div className="relative">
              <Search
                className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search opportunities, funders..."
                aria-label="Search opportunities and funders"
                className="w-full min-h-[40px] pl-9 pr-3 rounded-[10px] bg-white/90 border border-ink/15 text-sm text-ink placeholder:text-ink-subtle"
              />
            </div>
          </form>

          <div className="hidden sm:flex items-center gap-2 ml-auto shrink-0">
            <span className="text-xs font-medium text-ink-muted">
              Simulated data
            </span>
            <Link
              to="/docs"
              className="text-xs font-medium text-teal-brand hover:underline px-2 py-1"
            >
              Safety boundary
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open workspace menu"
            className="lg:hidden touch-target flex items-center justify-center rounded-[10px] text-ink hover:bg-ink/5 shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 glass-panel border-x-0 border-b-0 rounded-none grid grid-cols-5 h-16 px-1"
      >
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] rounded-lg',
                  isActive ? 'text-teal-brand bg-teal-tint/80' : 'text-ink-muted'
                )
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="More navigation options"
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] rounded-lg text-ink-muted"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex justify-end bg-ink/40">
          <div className="fixed inset-0" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-l border-ink/15 p-4 flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-ink/10">
              <span className="font-semibold text-ink">Workspace menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="touch-target flex items-center justify-center rounded-lg text-ink-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label htmlFor="mobile-role-select" className="block text-xs font-medium text-ink-muted mb-1.5">
                Active role
              </label>
              <select
                id="mobile-role-select"
                value={state.activeRole}
                onChange={(e) => setActiveRole(e.target.value as Role)}
                className="w-full min-h-[44px] px-3 rounded-[10px] bg-white border border-ink/15 text-sm font-medium text-ink"
              >
                {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              {[...SECONDARY_NAV, { to: '/features', label: 'Features page', icon: ListChecks }, { to: '/docs', label: 'Docs & safety', icon: FileCheck2 }].map(
                (item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 px-3 min-h-[44px] rounded-[10px] text-sm font-medium',
                          isActive
                            ? 'bg-teal-brand text-white'
                            : 'text-ink-muted hover:text-ink hover:bg-ink/5'
                        )
                      }
                    >
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                }
              )}
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
