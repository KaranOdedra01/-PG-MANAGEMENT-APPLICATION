import React from 'react';
import { cn } from '../../utils/cn';
import { AnimatedNumber } from './Motion';

export const Card = ({ className, children, hover = false, ...props }) => (
  <div
    className={cn(
      'bg-surface border border-line dark:border-white/[0.07] rounded-2xl shadow-card transition-all duration-200 ease-out',
      hover && 'hover:border-line-strong dark:hover:border-white/[0.13] hover:shadow-card-hover hover:-translate-y-0.5',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export const CardHeader = ({ className, title, subtitle, icon: Icon, actions }) => (
  <div className={cn('px-5 py-4 border-b border-line flex items-center justify-between gap-3', className)}>
    <div className="flex items-center gap-3 min-w-0">
      {Icon && (
        <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand-text ring-1 ring-inset ring-brand/20 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4" />
        </div>
      )}
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-ink truncate">{title}</h3>
        {subtitle && <p className="text-xs text-ink-subtle truncate mt-0.5">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

const STAT_TONES = {
  brand: {
    icon: 'bg-brand-soft text-brand-text ring-brand/20',
    glow: 'from-brand/50',
  },
  accent: {
    icon: 'bg-accent-soft text-accent ring-accent/25',
    glow: 'from-accent/50',
  },
  success: {
    icon: 'bg-emerald-50 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/20',
    glow: 'from-emerald-500/45',
  },
  warning: {
    icon: 'bg-amber-50 text-amber-700 ring-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/20',
    glow: 'from-amber-500/45',
  },
  danger: {
    icon: 'bg-rose-50 text-rose-700 ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/20',
    glow: 'from-rose-500/45',
  },
  info: {
    icon: 'bg-sky-50 text-sky-700 ring-sky-500/20 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/20',
    glow: 'from-sky-500/45',
  },
};

export const StatCard = ({
  label,
  value,
  numericValue,
  formatValue,
  hint,
  icon: Icon,
  tone = 'brand',
  footer,
  className,
}) => {
  const style = STAT_TONES[tone] || STAT_TONES.brand;

  return (
    <Card hover className={cn('group relative overflow-hidden p-3.5 sm:p-5 flex flex-col justify-between gap-3', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300',
          style.glow
        )}
      />
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] sm:text-[11px] font-semibold text-ink-subtle uppercase tracking-wide sm:tracking-wider leading-snug break-words">{label}</p>
          <p className="mt-1.5 sm:mt-2 text-2xl sm:text-[28px] font-bold font-display text-ink tabular-nums tracking-[-0.03em] truncate leading-tight">
            {numericValue !== undefined ? (
              <AnimatedNumber value={numericValue} format={formatValue} />
            ) : (
              value
            )}
          </p>
          {hint && <p className="mt-1 text-xs text-ink-muted leading-snug">{hint}</p>}
        </div>
        {Icon && (
          <div className={cn('w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl ring-1 ring-inset flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105', style.icon)}>
            <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          </div>
        )}
      </div>
      {footer && (
        <div className="pt-3 border-t border-line text-xs text-ink-subtle flex items-center justify-between gap-2">
          {footer}
        </div>
      )}
    </Card>
  );
};

export const PageHeader = ({ badge, title, subtitle, actions, className }) => (
  <div className={cn('flex flex-col sm:flex-row sm:items-end justify-between gap-4', className)}>
    <div className="min-w-0">
      {badge && (
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-brand-text bg-brand-soft ring-1 ring-inset ring-brand/20 px-2.5 py-0.5 rounded-full mb-2.5">
          {badge}
        </span>
      )}
      <h1 className="text-2xl sm:text-[30px] font-bold font-display text-ink tracking-[-0.03em] leading-tight">
        {title}
      </h1>
      {subtitle && <p className="text-sm text-ink-muted mt-1.5 max-w-2xl leading-relaxed">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
  </div>
);
