import React, { useId } from 'react';
import { MonthPicker } from './MonthPicker';
import { cn } from '../../utils/cn';

const inputBase =
  'w-full bg-input-bg border border-[#8190ad] dark:border-[#788fb9] rounded-xl px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all duration-150 disabled:opacity-60 disabled:bg-surface-muted shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.28)]';

export const FormField = ({ label, required, hint, error, className, children }) => {
  const autoId = useId();
  // Auth fields wrap their control in a div with a leading icon.
  const wrapped = children?.type === 'div';
  const nodes = wrapped ? React.Children.toArray(children.props.children) : [children];
  const control = nodes.find(node => [Input, Select, Textarea, MonthPicker, 'input', 'select', 'textarea'].includes(node?.type));
  const fieldId = control?.props.id || autoId;
  const linked = control && React.cloneElement(control, {
    id: fieldId,
    'aria-describedby': error || hint ? autoId + '-help' : control.props['aria-describedby'],
  });
  const child = wrapped
    ? React.cloneElement(children, {}, nodes.map(node => node === control ? linked : node))
    : linked || children;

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
        <p id={autoId + '-help'} className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p id={autoId + '-help'} className="text-[11px] text-ink-subtle">{hint}</p>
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
