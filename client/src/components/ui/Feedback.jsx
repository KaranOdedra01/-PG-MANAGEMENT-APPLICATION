import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';

export const Skeleton = ({ className }) => (
  <div aria-hidden="true" className={cn('rounded-lg sd-skeleton', className)} />
);

export const CardGridSkeleton = ({ count = 4, className }) => (
  <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4', className)}>
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="bg-surface border border-line rounded-2xl p-5 space-y-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-3 w-40" />
      </div>
    ))}
  </div>
);

export const ListSkeleton = ({ rows = 5 }) => (
  <div className="bg-surface border border-line rounded-2xl divide-y divide-line">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="p-4 flex items-center gap-4">
        <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-1/3" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <Skeleton className="h-7 w-20 rounded-full shrink-0" />
      </div>
    ))}
  </div>
);

export const EmptyState = ({ icon: Icon = Inbox, title = 'Nothing here yet', description, action, className }) => (
  <div className={cn('bg-surface border border-dashed border-line-strong rounded-2xl px-6 py-12 text-center', className)}>
    <div className="w-12 h-12 rounded-2xl bg-surface-muted text-ink-subtle flex items-center justify-center mx-auto mb-4">
      <Icon className="w-6 h-6" />
    </div>
    <h3 className="text-sm font-bold text-ink">{title}</h3>
    {description && <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">{description}</p>}
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const ErrorState = ({ title = 'Unable to load data', message, onRetry, className }) => (
  <div
    role="alert"
    className={cn(
      'bg-rose-50/80 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4',
      className
    )}
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
      <div>
        <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200">{title}</h3>
        {message && <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{message}</p>}
      </div>
    </div>
    {onRetry && (
      <Button variant="secondary" size="sm" onClick={onRetry}>
        <RefreshCw className="w-3.5 h-3.5" />
        Retry
      </Button>
    )}
  </div>
);
