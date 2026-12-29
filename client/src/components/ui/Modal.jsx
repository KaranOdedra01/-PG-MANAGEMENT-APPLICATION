import React, { useEffect, useEffectEvent, useId, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { EASE_OUT } from './motionTokens';

const MAX_WIDTHS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

const ICON_TONES = {
  brand: 'bg-brand-soft text-brand-text ring-1 ring-inset ring-brand/25',
  accent: 'bg-accent-soft text-accent ring-1 ring-inset ring-accent/25',
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 ring-1 ring-inset ring-emerald-500/25',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400 ring-1 ring-inset ring-amber-500/25',
  danger: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400 ring-1 ring-inset ring-rose-500/25',
  info: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400 ring-1 ring-inset ring-sky-500/25',
};

export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: Icon,
  tone = 'brand',
  size = 'md',
  busy = false,
  dismissible = true,
  children,
  footer,
}) => {
  const titleId = useId();
  const panelRef = useRef(null);

  // Read the latest dismissal rules without restarting the focus lifecycle
  // when a form re-renders with a new onClose callback.
  const handleEscape = useEffectEvent(() => {
    if (dismissible && !busy) onClose?.();
  });

  useEffect(() => {
    if (!isOpen) return;
    const prevActive = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleEscape();
    };
    document.addEventListener('keydown', onKeyDown);

    const firstFocusable = panelRef.current?.querySelector(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
    );
    firstFocusable?.focus?.();

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
      prevActive?.focus?.();
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#07100D]/60 dark:bg-black/75 backdrop-blur-md overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && dismissible && !busy) onClose?.();
          }}
        >
          <motion.div
            key="modal-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className={cn(
              'w-full bg-surface border border-line dark:border-white/10 rounded-2xl shadow-popover overflow-hidden my-auto',
              MAX_WIDTHS[size] || MAX_WIDTHS.md
            )}
          >
            {(title || dismissible) && (
              <div className="px-6 py-4.5 border-b border-line flex items-start justify-between gap-3 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  {Icon && (
                    <div
                      className={cn(
                        'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                        ICON_TONES[tone] || ICON_TONES.brand
                      )}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 id={titleId} className="text-[15px] font-bold text-ink truncate">
                      {title}
                    </h2>
                    {subtitle && <p className="text-xs text-ink-subtle mt-0.5 line-clamp-2">{subtitle}</p>}
                  </div>
                </div>
                {dismissible && (
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={busy}
                    aria-label="Close dialog"
                    className="p-1.5 rounded-lg text-ink-subtle hover:text-ink hover:bg-surface-muted transition-colors disabled:opacity-40 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            <div className="px-6 py-5 max-h-[75vh] overflow-y-auto">{children}</div>

            {footer && (
              <div className="px-6 py-4 border-t border-line bg-surface-muted/40 flex items-center justify-end gap-2.5">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
