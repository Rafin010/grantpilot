import React, { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { daysUntil } from '../../lib/engine';
import { OPPORTUNITY_STATE_LABELS, SECTION_STATE_LABELS } from '../../lib/stateMachine';
import type {
  FitVerdictType,
  OpportunityState,
  SectionState,
  ToastMessage,
} from '../../types/grantpilot';

const SITE_ORIGIN = 'https://grantpilot-app-five.vercel.app';

export function PageMeta({
  title,
  description,
  canonicalPath,
  robots,
}: {
  title: string;
  description?: string;
  canonicalPath?: string;
  robots?: string;
}) {
  useEffect(() => {
    document.title = title;

    const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const isAppRoute = window.location.pathname.startsWith('/app');
    const resolvedRobots =
      robots ?? (isAppRoute ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1');

    const fullUrl = canonicalPath
      ? `${SITE_ORIGIN}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`
      : `${SITE_ORIGIN}${window.location.pathname}`;

    setMeta('meta[name="robots"]', 'name', 'robots', resolvedRobots);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMeta('meta[property="og:url"]', 'property', 'og:url', fullUrl);
    setMeta('meta[name="twitter:url"]', 'name', 'twitter:url', fullUrl);

    if (description) {
      setMeta('meta[name="description"]', 'name', 'description', description);
      setMeta('meta[property="og:description"]', 'property', 'og:description', description);
      setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    }

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', fullUrl);
  }, [title, description, canonicalPath, robots]);
  return null;
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}) => {
  const variants = {
    primary: 'bg-teal-brand text-white hover:bg-teal-hover border border-teal-brand disabled:opacity-50',
    secondary:
      'bg-white/85 text-ink hover:bg-white border border-ink/15 disabled:opacity-50',
    ghost:
      'bg-transparent text-ink-muted hover:text-ink hover:bg-ink/5 border border-transparent disabled:opacity-50',
    danger:
      'bg-status-danger text-white hover:bg-[#8E2522] border border-status-danger disabled:opacity-50',
  };
  const sizes = {
    sm: 'text-sm px-3 min-h-[38px] rounded-[9px]',
    md: 'text-sm px-4 min-h-[44px] rounded-[10px]',
    lg: 'text-[15px] px-5 min-h-[48px] rounded-[10px]',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-visible:outline-none disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
};

export const GlassCard: React.FC<React.HTMLAttributes<HTMLDivElement> & { subtle?: boolean }> = ({
  className,
  subtle = false,
  ...props
}) => (
  <div
    className={cn(subtle ? 'glass-subtle rounded-[14px]' : 'glass-panel rounded-[14px]', className)}
    {...props}
  />
);

export const Badge: React.FC<{
  tone?: 'neutral' | 'teal' | 'ok' | 'warn' | 'danger' | 'info';
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className }) => {
  const tones = {
    neutral: 'bg-ink/5 text-ink-muted border-ink/10',
    teal: 'bg-teal-tint text-teal-brand border-teal-brand/20',
    ok: 'bg-status-ok-bg text-status-ok border-status-ok/20',
    warn: 'bg-status-warn-bg text-status-warn border-status-warn/25',
    danger: 'bg-status-danger-bg text-status-danger border-status-danger/25',
    info: 'bg-status-info-bg text-status-info border-status-info/20',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
};

export const OpportunityStateBadge: React.FC<{ state: OpportunityState }> = ({ state }) => {
  const map: Record<OpportunityState, 'neutral' | 'teal' | 'ok' | 'warn' | 'danger' | 'info'> = {
    NEW: 'neutral',
    ANALYZING: 'info',
    DRAFTING: 'teal',
    IN_REVIEW: 'warn',
    READY: 'ok',
    SUBMITTED: 'info',
    WON: 'ok',
    LOST: 'danger',
    WITHDRAWN: 'neutral',
  };
  return <Badge tone={map[state]}>{OPPORTUNITY_STATE_LABELS[state]}</Badge>;
};

export const SectionStateBadge: React.FC<{ state: SectionState }> = ({ state }) => {
  const map: Record<SectionState, 'neutral' | 'warn' | 'ok' | 'info'> = {
    DRAFT: 'neutral',
    IN_REVIEW: 'info',
    CHANGES_REQUESTED: 'warn',
    APPROVED: 'ok',
  };
  return <Badge tone={map[state]}>{SECTION_STATE_LABELS[state]}</Badge>;
};

export const FitBadge: React.FC<{ verdict: FitVerdictType; score?: number }> = ({ verdict, score }) => {
  const labelMap: Record<FitVerdictType, { label: string; tone: 'ok' | 'warn' | 'danger' | 'neutral' }> = {
    ELIGIBLE: { label: 'Eligible', tone: 'ok' },
    PARTIALLY_ELIGIBLE: { label: 'Partially eligible', tone: 'warn' },
    NOT_ELIGIBLE: { label: 'Not eligible', tone: 'danger' },
    NOT_EVALUATED: { label: 'Not checked', tone: 'neutral' },
  };
  const info = labelMap[verdict];
  return (
    <Badge tone={info.tone} className="tabular">
      {info.label}
      {typeof score === 'number' && verdict !== 'NOT_EVALUATED' ? ` (${score}%)` : ''}
    </Badge>
  );
};

export const DeadlineChip: React.FC<{ isoDate: string; closed?: boolean }> = ({ isoDate, closed }) => {
  if (closed) {
    return (
      <Badge tone="neutral" className="tabular">
        Closed
      </Badge>
    );
  }
  const d = daysUntil(isoDate);
  if (d < 0) {
    return (
      <Badge tone="danger" className="tabular">
        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Overdue {Math.abs(d)}d
      </Badge>
    );
  }
  if (d <= 3) {
    return (
      <Badge tone="danger" className="tabular">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        {d === 0 ? 'Due today' : `${d}d left`}
      </Badge>
    );
  }
  if (d <= 7) {
    return (
      <Badge tone="warn" className="tabular">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        {d}d left
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" className="tabular">
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      {d}d left
    </Badge>
  );
};

export const ReadinessRing: React.FC<{ score: number; size?: number; strokeWidth?: number }> = ({
  score,
  size = 88,
  strokeWidth = 8,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;
  const strokeColor = clamped >= 85 ? '#1B6B45' : clamped >= 50 ? '#8F5808' : '#0F5C54';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Readiness score ${clamped} percent`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(28, 36, 34, 0.1)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-200 ease-out"
        />
      </svg>
      <span className="absolute text-lg font-bold text-ink tabular">{clamped}%</span>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <GlassCard className="p-8 text-center flex flex-col items-center justify-center gap-3">
    <div className="h-11 w-11 rounded-full bg-teal-tint text-teal-brand flex items-center justify-center">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-ink">{title}</h3>
    <p className="text-sm text-ink-muted max-w-md">{description}</p>
    {action && <div className="mt-1">{action}</div>}
  </GlassCard>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, children, maxWidthClass = 'max-w-xl' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div
        className={cn(
          'relative z-10 w-full bg-white rounded-t-[18px] sm:rounded-[18px] border border-ink/15 shadow-glass max-h-[90vh] flex flex-col',
          maxWidthClass
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-ink/10 shrink-0">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="touch-target flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-ink/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel, danger = true, onConfirm, onCancel }) => (
  <Modal open={open} onClose={onCancel} title={title} maxWidthClass="max-w-md">
    <p className="text-sm text-ink-muted leading-relaxed mb-5">{description}</p>
    <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button
        variant={danger ? 'danger' : 'primary'}
        onClick={() => {
          onConfirm();
          onCancel();
        }}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  const iconMap = {
    success: <CheckCircle2 className="h-4 w-4 text-status-ok shrink-0 mt-0.5" />,
    error: <AlertCircle className="h-4 w-4 text-status-danger shrink-0 mt-0.5" />,
    warning: <AlertTriangle className="h-4 w-4 text-status-warn shrink-0 mt-0.5" />,
    info: <Info className="h-4 w-4 text-status-info shrink-0 mt-0.5" />,
  };
  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-20 lg:bottom-5 right-4 left-4 sm:left-auto z-50 flex flex-col gap-2 sm:w-96 pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto bg-white border border-ink/15 rounded-[12px] shadow-glass px-4 py-3 flex items-start gap-3"
        >
          {iconMap[t.type]}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{t.title}</p>
            {t.description && <p className="text-xs text-ink-muted mt-0.5">{t.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            className="text-ink-muted hover:text-ink p-1 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 max-w-xl mx-auto">
          <GlassCard className="p-6 space-y-3 border-status-danger/30">
            <h2 className="text-lg font-semibold text-status-danger">Something went wrong</h2>
            <p className="text-sm text-ink-muted">{this.state.message}</p>
            <Button
              variant="secondary"
              onClick={() => this.setState({ hasError: false, message: '' })}
            >
              Try again
            </Button>
          </GlassCard>
        </div>
      );
    }
    return this.props.children;
  }
}
