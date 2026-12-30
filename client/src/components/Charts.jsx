import React, { useId } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatCurrency } from '../config/brand';

const CustomChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  const seen = new Set();
  const entries = payload.filter((entry) => {
    if (entry.value === null || entry.value === undefined) return false;
    const key = entry.name;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return (
    <div className="bg-surface/95 backdrop-blur-md border border-line dark:border-white/10 rounded-xl px-3.5 py-2.5 shadow-popover text-xs">
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <p className="font-semibold text-ink">{label}</p>
        {row?.isOpenPeriod && (
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            Open cycle
          </span>
        )}
      </div>
      <div className="space-y-1">
        {entries.map((entry) => (
          <div key={`${entry.dataKey}-${entry.name}`} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-ink-muted">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-semibold text-ink tabular-nums">{formatCurrency(entry.value)}</span>
          </div>
        ))}
        {row?.pendingAmount > 0 && (
          <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-line text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <span className="w-2 h-2 rounded-full border-2 border-amber-500 bg-transparent" />
              Pending dues
            </span>
            <span className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
              {formatCurrency(row.pendingAmount)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

const formatCompact = (value) => {
  const num = Number(value) || 0;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(0)}k`;
  return `₹${num}`;
};

const formatCategoryLabel = (raw = '') =>
  String(raw)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

const computeNiceAxis = (rows, keys, tickCount = 4) => {
  let max = 0;
  for (const row of rows) {
    for (const k of keys) {
      const v = Number(row[k]) || 0;
      if (v > max) max = v;
    }
  }
  if (max <= 0) return { domain: [0, 1000], ticks: [0, 500, 1000] };
  const rawStep = max / tickCount;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const residual = rawStep / magnitude;
  let niceFactor = 1;
  if (residual <= 1) niceFactor = 1;
  else if (residual <= 2) niceFactor = 2;
  else if (residual <= 2.5) niceFactor = 2.5;
  else if (residual <= 5) niceFactor = 5;
  else niceFactor = 10;
  const step = niceFactor * magnitude;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + step * 0.001; v += step) {
    ticks.push(Math.round(v));
  }
  return { domain: [0, top], ticks };
};

/**
 * Interactive dual-bar Recharts visualization for Revenue vs Expenses with soft gradients.
 * Distinguishes trailing open billing cycles with pending dues instead of looking like zero revenue.
 */
export const RevenueExpenseChart = ({ data = [], pendingByMonth = {}, height = 260 }) => {
  const gradId = useId().replace(/:/g, '');
  if (!data || data.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-ink-subtle border border-dashed border-line-strong rounded-xl">
        No monthly financial data available yet
      </div>
    );
  }

  const normalized = data.map((d, idx) => {
    const key = d.month || d.label || '';
    const revenue = Number(d.revenue) || 0;
    const expenses = Number(d.expenses) || 0;
    const pendingAmount = Number(pendingByMonth?.[key]) || 0;
    const isTrailingOpen =
      idx === data.length - 1 &&
      revenue === 0 &&
      (pendingAmount > 0 || (d.invoiceCount ?? 0) === 0);
    return {
      label: d.label || d.month || '',
      shortLabel: isTrailingOpen ? `${d.shortLabel || d.label || d.month || ''}*` : (d.shortLabel || d.label || d.month || ''),
      revenue,
      expenses,
      pendingAmount,
      pendingBar: isTrailingOpen && pendingAmount > 0 ? pendingAmount : 0,
      isOpenPeriod: isTrailingOpen,
    };
  });
  const hasOpenPeriod = normalized.some((r) => r.isOpenPeriod);
  const { domain, ticks } = computeNiceAxis(normalized, ['revenue', 'expenses', 'pendingBar']);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-end gap-4 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#4465f6]" /> Revenue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ec6437]" /> Expenses
        </span>
        {hasOpenPeriod && (
          <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-amber-500" /> Pending (*)
          </span>
        )}
      </div>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={normalized} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={6}>
            <defs>
              <linearGradient id={`revGrad-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4465f6" stopOpacity={1} />
                <stop offset="100%" stopColor="#1c3ab6" stopOpacity={0.78} />
              </linearGradient>
              <linearGradient id={`expGrad-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ec6437" stopOpacity={1} />
                <stop offset="100%" stopColor="#b84c29" stopOpacity={0.78} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="rgb(var(--color-line))" strokeOpacity={0.75} />
            <XAxis
              dataKey="shortLabel"
              tick={{ fill: 'rgb(var(--color-ink-subtle))', fontSize: 11 }}
              axisLine={{ stroke: 'rgb(var(--color-line))' }}
              tickLine={false}
            />
            <YAxis
              domain={domain}
              ticks={ticks}
              tickFormatter={formatCompact}
              tick={{ fill: 'rgb(var(--color-ink-subtle))', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={52}
            />
            <Tooltip content={<CustomChartTooltip />} cursor={{ fill: 'rgb(var(--color-surface-muted) / 0.55)', radius: 8 }} />
            <Bar dataKey="revenue" stackId="rev" name="Revenue" fill={`url(#revGrad-${gradId})`} radius={[8, 8, 2, 2]} maxBarSize={36} isAnimationActive={false} />
            {normalized.some((r) => r.pendingBar > 0) && (
              <Bar
                dataKey="pendingBar"
                stackId="rev"
                name="Pending dues"
                fill="#f59e0b"
                fillOpacity={0.22}
                stroke="#f59e0b"
                strokeDasharray="4 3"
                strokeWidth={1.5}
                radius={[8, 8, 2, 2]}
                maxBarSize={36}
                isAnimationActive={false}
              />
            )}
            <Bar dataKey="expenses" name="Expenses" fill={`url(#expGrad-${gradId})`} radius={[8, 8, 2, 2]} maxBarSize={36} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

/**
 * Horizontal bar chart for expense categories / breakdowns.
 */
export const CategoryBreakdownChart = ({ data = [], height = 240 }) => {
  const gradId = useId().replace(/:/g, '');
  if (!data || data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-ink-subtle border border-dashed border-line-strong rounded-xl">
        No category data available yet
      </div>
    );
  }

  const normalized = data.map((d) => ({
    ...d,
    name: formatCategoryLabel(d.name),
  }));

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={normalized} layout="vertical" margin={{ top: 4, right: 16, left: 12, bottom: 4 }}>
          <defs>
            <linearGradient id={`catGrad-${gradId}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgb(var(--color-brand))" stopOpacity={0.78} />
              <stop offset="100%" stopColor="rgb(var(--color-brand))" stopOpacity={1} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 4" horizontal={false} stroke="rgb(var(--color-line))" strokeOpacity={0.75} />
          <XAxis
            type="number"
            tickFormatter={formatCompact}
            tick={{ fill: 'rgb(var(--color-ink-subtle))', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            tick={{ fill: 'rgb(var(--color-ink-muted))', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={92}
          />
          <Tooltip content={<CustomChartTooltip />} cursor={{ fill: 'rgb(var(--color-surface-muted) / 0.55)', radius: 6 }} />
          <Bar dataKey="value" name="Amount" fill={`url(#catGrad-${gradId})`} radius={[0, 8, 8, 0]} maxBarSize={22} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
