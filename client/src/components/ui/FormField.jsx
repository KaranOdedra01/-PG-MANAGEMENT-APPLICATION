import React, { useId } from 'react';
import { cn } from '../../utils/cn';

const inputBase =
  'w-full bg-input-bg border border-line-strong/80 dark:border-white/[0.14] rounded-xl px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle/65 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all duration-150 disabled:opacity-60 disabled:bg-surface-muted shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.28)]';

export const FormField = ({ label, required, hint, error, className, children }) => {
  const autoId = useId();
  const child = React.isValidElement(children)
    ? React.cloneElement(children, { id: children.props.id || autoId })
    : children;
  const fieldId = React.isValidElement(children) ? children.props.id || autoId : autoId;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={fieldId} className="block text-xs font-semibold text-ink-muted">
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}
      {child}
      {error ? (
        <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-ink-subtle">{hint}</p>
      ) : null}
    </div>
  );
};

export const Input = React.forwardRef(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(inputBase, className)} {...props} />
));
Input.displayName = 'Input';

export const Select = React.forwardRef(({ className, children, ...props }, ref) => (
  <select ref={ref} className={cn(inputBase, 'cursor-pointer', className)} {...props}>
    {children}
  </select>
));
Select.displayName = 'Select';

export const Textarea = React.forwardRef(({ className, rows = 3, ...props }, ref) => (
  <textarea ref={ref} rows={rows} className={cn(inputBase, 'resize-y', className)} {...props} />
));
Textarea.displayName = 'Textarea';
