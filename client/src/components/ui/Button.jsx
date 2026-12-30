import React from 'react';
import { cn } from '../../utils/cn';

const VARIANTS = {
  primary: 'bg-brand text-white hover:bg-brand-hover shadow-sm shadow-brand/25 hover:shadow-brand-glow border border-transparent',
  secondary: 'bg-surface text-ink hover:bg-surface-muted border border-line dark:border-white/[0.09] hover:border-line-strong shadow-sm',
  ghost: 'bg-transparent text-ink-muted hover:bg-surface-muted hover:text-ink border border-transparent',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-600/25 border border-transparent',
  'danger-soft': 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25 dark:hover:bg-rose-500/20',
  success: 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm shadow-emerald-600/25 border border-transparent',
};

const SIZES = {
  xs: 'px-2.5 py-1.5 text-xs rounded-lg gap-1.5',
  sm: 'px-3.5 py-2.5 text-[13px] rounded-xl gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-5 py-3 text-sm rounded-xl gap-2',
  icon: 'p-2 rounded-xl',
  'icon-sm': 'p-1.5 rounded-lg',
};

export const Button = React.forwardRef(({
  as: Component = 'button',
  className,
  variant = 'primary',
  size = 'sm',
  loading = false,
  disabled = false,
  type = 'button',
  children,
  ...props
}, ref) => (
  <Component
    ref={ref}
    {...(Component === 'button' ? { type, disabled: disabled || loading } : {})}
    className={cn(
      'inline-flex items-center justify-center font-semibold transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 select-none whitespace-nowrap',
      VARIANTS[variant] || VARIANTS.primary,
      SIZES[size] || SIZES.sm,
      className
    )}
    {...props}
  >
    {loading && (
      <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
    )}
    {children}
  </Component>
));
Button.displayName = 'Button';
