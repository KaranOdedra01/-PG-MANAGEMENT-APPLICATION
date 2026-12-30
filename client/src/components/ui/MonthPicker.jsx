import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { EASE_OUT } from './motionTokens';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const parseYm = (value) => {
  if (!value || typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return null;
  return { year, monthIdx };
};

const formatDisplay = (value) => {
  const parsed = parseYm(value);
  if (!parsed) return '';
  return `${MONTHS_SHORT[parsed.monthIdx]} ${parsed.year}`;
};

const currentYm = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/**
 * Custom animated MonthPicker replacing clunky native `<input type="month">`.
 * Emits `YYYY-MM` string (or `''` when cleared).
 */
export const MonthPicker = ({
  id,
  'aria-describedby': describedBy,
  value = '',
  onChange,
  placeholder = 'All months',
  ariaLabel = 'Select month',
  clearable = true,
  align = 'left',
  className,
}) => {
  const parsed = parseYm(value);
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [effectiveAlign, setEffectiveAlign] = useState(align);
  const [viewYear, setViewYear] = useState(() => parsed?.year ?? new Date().getFullYear());
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const closePicker = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return;
    if (parsed?.year) setViewYear(parsed.year);
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUp(spaceBelow < 285 && spaceAbove > spaceBelow);
      const spaceRight = window.innerWidth - rect.left;
      setEffectiveAlign(align === 'right' || spaceRight < 272 ? 'right' : 'left');
    } else {
      setOpenUp(false);
      setEffectiveAlign(align);
    }
  }, [open, parsed?.year, align]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', onOutside);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [open]);

  const nowParsed = parseYm(currentYm());
  const display = formatDisplay(value);

  const handleSelect = (monthIdx) => {
    onChange?.(viewYear + '-' + String(monthIdx + 1).padStart(2, '0'));
    closePicker();
  };

  const handleClear = () => {
    onChange?.('');
    closePicker();
  };

  return (
    <div
      ref={containerRef}
      className={cn('relative inline-block', className)}
      onKeyDown={e => {
        if (open && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closePicker();
        }
      }}
      onBlur={e => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        ref={triggerRef}
        id={id}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'w-full min-w-[148px] inline-flex items-center justify-between gap-2 bg-input-bg border rounded-xl px-3 py-2 text-xs font-medium cursor-pointer select-none transition-all duration-150',
          open
            ? 'border-brand ring-2 ring-brand/20 text-ink'
            : 'border-line-strong/80 dark:border-white/[0.14] hover:border-line-strong text-ink',
          clearable && display && 'pr-10',
          !display && 'text-ink-subtle'
        )}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Calendar className={cn('w-3.5 h-3.5 shrink-0', display ? 'text-brand' : 'text-ink-subtle')} />
          <span className="truncate tabular-nums">{display || placeholder}</span>
        </span>
        {(!clearable || !display) && (
          <ChevronRight className={cn('w-3.5 h-3.5 text-ink-subtle transition-transform shrink-0', open ? 'rotate-90 text-brand' : '')} />
        )}
      </button>
      {clearable && display && (
        <button type="button" onClick={handleClear} aria-label="Clear month"
          className="absolute right-0 top-0 h-full w-9 flex justify-center items-center rounded-xl text-ink-muted hover:bg-surface-muted">
          <X className="w-4 h-4" />
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Choose month and year"
            initial={{ opacity: 0, y: openUp ? -6 : 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: openUp ? -4 : 4, scale: 0.97 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className={cn(
              'absolute z-50 w-64 bg-surface border border-line dark:border-white/10 rounded-2xl shadow-popover p-3.5 space-y-3',
              openUp ? 'bottom-full mb-2' : 'top-full mt-2',
              effectiveAlign === 'right' ? 'right-0' : 'left-0'
            )}
          >
            {/* Year Selector */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewYear((y) => y - 1)}
                aria-label="Previous year"
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-display text-sm font-bold text-ink tabular-nums">{viewYear}</span>
              <button
                type="button"
                onClick={() => setViewYear((y) => y + 1)}
                aria-label="Next year"
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* 3x4 Month Grid */}
            <div className="grid grid-cols-3 gap-1.5">
              {MONTHS_SHORT.map((label, idx) => {
                const isSelected = parsed && parsed.year === viewYear && parsed.monthIdx === idx;
                const isCurrent = nowParsed && nowParsed.year === viewYear && nowParsed.monthIdx === idx;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-label={`${MONTHS_FULL[idx]} ${viewYear}`}
                    aria-pressed={isSelected}
                    onClick={() => handleSelect(idx)}
                    className={cn(
                      'py-2 rounded-xl text-xs font-semibold transition-all duration-150 active:scale-95',
                      isSelected
                        ? 'bg-brand text-white shadow-sm shadow-brand/30'
                        : isCurrent
                        ? 'bg-brand-soft text-brand ring-1 ring-inset ring-brand/25 hover:bg-brand/15'
                        : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Footer Shortcuts */}
            <div className="pt-2.5 border-t border-line flex items-center justify-between text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  onChange?.(currentYm());
                  closePicker();
                }}
                className="text-brand hover:underline"
              >
                This month
              </button>
              {clearable && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-ink-subtle hover:text-ink transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
