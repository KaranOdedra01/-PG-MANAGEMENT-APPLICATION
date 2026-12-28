import React, { useEffect, useState, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/cn';
import { EASE_OUT, SPRING_SNAPPY } from './motionTokens';

export const PageTransition = ({ children, className }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.26, ease: EASE_OUT }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerGrid = ({ children, className, delay = 0.03, stagger = 0.045 }) => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={{
      hidden: {},
      show: {
        transition: {
          delayChildren: delay,
          staggerChildren: stagger,
        },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem = ({ children, className }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 12, scale: 0.988 },
      show: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.3, ease: EASE_OUT },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const RevealSection = ({ children, className, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 18 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 'some' }}
    transition={{ duration: 0.42, delay, ease: EASE_OUT }}
    className={className}
  >
    {children}
  </motion.div>
);

/**
 * Exact finite-duration cubic-out tween counter (450ms flat).
 * Guarantees crisp arrival on the exact numeric value with zero asymptotic drift.
 */
export const AnimatedNumber = ({
  value = 0,
  duration = 450,
  format = (v) => Math.round(v).toLocaleString('en-IN'),
}) => {
  const prefersReduced = useReducedMotion();
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState(() => format(prefersReduced ? target : 0));
  const prevRef = useRef(prefersReduced ? target : 0);

  useEffect(() => {
    if (prefersReduced) {
      prevRef.current = target;
      setDisplay(format(target));
      return;
    }

    const from = prevRef.current;
    if (from === target) {
      setDisplay(format(target));
      return;
    }

    let rafId;
    const start = performance.now();
    const tick = (now) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (target - from) * eased;
      setDisplay(format(t >= 1 ? target : current));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration, prefersReduced, format]);

  return <span className="tabular-nums">{display}</span>;
};

/**
 * Segmented tabs with smooth Framer Motion layoutId gliding active indicator.
 */
export const GlidingTabs = ({ items = [], value, onChange, layoutId = 'gliding-tab', variant = 'pill', className }) => {
  if (variant === 'underline') {
    return (
      <div className={cn('flex items-center gap-1 overflow-x-auto scrollbar-none border-b border-line', className)} role="tablist">
        {items.map((tab) => {
          const active = value === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={cn(
                'relative inline-flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors',
                active ? 'text-brand-text font-semibold' : 'text-ink-muted hover:text-ink'
              )}
            >
              {Icon && <Icon className="w-4 h-4 shrink-0" />}
              <span>{tab.label}</span>
              {active && (
                <motion.span
                  layoutId={layoutId}
                  transition={SPRING_SNAPPY}
                  className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-brand"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 p-1 rounded-xl bg-surface-muted/80 border border-line overflow-x-auto scrollbar-none',
        className
      )}
      role="tablist"
    >
      {items.map((tab) => {
        const active = value === tab.id;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors',
              active ? 'text-white' : 'text-ink-muted hover:text-ink'
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-brand shadow-sm shadow-brand/30"
              />
            )}
            {Icon && <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};
