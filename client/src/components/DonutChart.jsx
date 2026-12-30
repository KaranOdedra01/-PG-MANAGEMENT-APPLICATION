import React from 'react';

const TONE_HEX = {
  'text-emerald-500': '#0f8c6c',
  'text-teal-500': '#0f6b5d',
  'text-amber-500': '#d97706',
  'text-rose-500': '#c94a3e',
  'text-sky-500': '#0284c7',
};

/**
 * Simple SVG ring for occupancy / collection ratios.
 */
export const DonutChart = ({
  percentage = 0,
  label = 'Occupied',
  sublabel = '',
  colorClass = 'text-emerald-500',
  color,
  size = 132,
  strokeWidth = 10,
}) => {
  const clamped = Math.max(0, Math.min(100, Number(percentage) || 0));
  const fill = color || TONE_HEX[colorClass] || 'rgb(var(--color-brand))';
  const radius = (size - strokeWidth) / 2 - 4;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(clamped)}% ${label}${sublabel ? ` (${sublabel})` : ''}`}
    >
      <svg width={size} height={size} fill="none" strokeWidth={strokeWidth} aria-hidden="true">
        <circle cx="50%" cy="50%" r={radius} stroke="rgb(var(--color-line))" />
        <circle cx="50%" cy="50%" r={radius} pathLength="100" stroke={fill}
          strokeDasharray={clamped + ' 100'} transform={`rotate(-90 ${size/2} ${size/2})`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-xl sm:text-2xl font-bold font-display text-ink tabular-nums leading-none">
          {Math.round(clamped)}%
        </span>
        <span className="text-[11px] font-medium text-ink-subtle mt-1 leading-none">{label}</span>
        {sublabel && <span className="text-[10px] text-ink-subtle mt-0.5 tabular-nums">{sublabel}</span>}
      </div>
    </div>
  );
};
