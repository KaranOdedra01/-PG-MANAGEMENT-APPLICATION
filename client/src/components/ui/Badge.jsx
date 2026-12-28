import React from 'react';
import { cn } from '../../utils/cn';

const TONES = {
  neutral: 'bg-surface-muted text-ink-muted border-line',
  brand: 'bg-brand-soft text-brand-text border-brand/25',
  accent: 'bg-accent-soft text-accent border-accent/25',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  warning: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  danger: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  info: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
};

const DOT_TONES = {
  neutral: 'bg-stone-400',
  brand: 'bg-brand',
  accent: 'bg-accent',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-sky-500',
};

export const Badge = ({ tone = 'neutral', dot = false, className, children }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold leading-5 whitespace-nowrap',
      TONES[tone] || TONES.neutral,
      className
    )}
  >
    {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', DOT_TONES[tone] || DOT_TONES.neutral)} />}
    {children}
  </span>
);

const STATUS_MAP = {
  // Invoices
  paid: { tone: 'success', label: 'Paid' },
  pending: { tone: 'warning', label: 'Pending' },
  partially_paid: { tone: 'info', label: 'Partial' },
  payment_under_review: { tone: 'warning', label: 'Under Review' },
  overdue: { tone: 'danger', label: 'Overdue' },
  cancelled: { tone: 'neutral', label: 'Voided' },
  // Complaints
  open: { tone: 'danger', label: 'Open' },
  assigned: { tone: 'info', label: 'Assigned' },
  'in-progress': { tone: 'warning', label: 'In Progress' },
  'waiting-for-parts': { tone: 'warning', label: 'Waiting Parts' },
  resolved: { tone: 'success', label: 'Resolved' },
  closed: { tone: 'neutral', label: 'Closed' },
  // Tenants / Rooms / Visitors / Staff
  active: { tone: 'success', label: 'Active' },
  'notice-period': { tone: 'warning', label: 'Notice Period' },
  'checked-out': { tone: 'neutral', label: 'Checked Out' },
  available: { tone: 'success', label: 'Available' },
  occupied: { tone: 'brand', label: 'Occupied' },
  maintenance: { tone: 'danger', label: 'Maintenance' },
  inside: { tone: 'success', label: 'Inside' },
  expected: { tone: 'info', label: 'Expected' },
  inactive: { tone: 'neutral', label: 'Inactive' },
  // Priority
  low: { tone: 'neutral', label: 'Low' },
  medium: { tone: 'info', label: 'Medium' },
  high: { tone: 'warning', label: 'High' },
  urgent: { tone: 'danger', label: 'Urgent' },
};

export const StatusBadge = ({ status, label, dot = true, className }) => {
  const key = String(status || '').toLowerCase();
  const mapped = STATUS_MAP[key] || { tone: 'neutral', label: status || 'Unknown' };
  return (
    <Badge tone={mapped.tone} dot={dot} className={className}>
      {label || mapped.label}
    </Badge>
  );
};
