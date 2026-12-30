import React, { useState } from 'react';
import { formatCurrency } from '../config/brand';
import { TrendingUp } from 'lucide-react';
import { Card, CardHeader } from './ui';

const monthName = key => new Date(key + '-01T12:00:00').toLocaleString('en-IN', { month: 'short', year: 'numeric' });

export function DashboardCashflow({ months }) {
  const [selection, select] = useState('');
  const selected = months?.find(item => item.month === selection) || months?.at(-1);
  const index = months?.indexOf(selected) ?? -1;
  // Anchor groups at the newest month so tapping a bar never shifts its neighbors.
  const count = months?.length || 0;
  const end = count - Math.floor((count - 1 - index) / 6) * 6;
  const visible = months?.slice(Math.max(0, end - 6), end) || [];
  const peak = Math.max(1, ...visible.flatMap(item => [item.revenue, item.expenses, item.pending || 0]));
  return (
    <Card className="cashflow">
      <CardHeader icon={TrendingUp} title="Cashflow" actions={selected && (
        <select className="bg-input-bg rounded-xl text-ink border border-line-strong px-2 py-2 text-sm"
          aria-label="Cashflow month" value={selected.month} onChange={event => select(event.target.value)}>
          {months.map(row => <option key={row.month} value={row.month}>{monthName(row.month)}</option>)}
        </select>
      )}/>
      {months === undefined ? <div className="sd-skeleton h-48 rounded-lg m-4" /> : !selected ? (
        <p className="p-5 text-sm text-ink-muted">{months === null ? 'Cashflow unavailable. Refresh to retry.' : 'No monthly cashflow history yet.'}</p>
      ) : (
        <div className="dashboard-pad">
          <div className="grid grid-cols-2 gap-2 text-xs text-ink-muted" aria-live="polite">
            <div><span className="swatch bg-brand"/>Collected<strong>{formatCurrency(selected.revenue)}</strong></div>
            <div><span className="swatch bg-orange-500"/>Expenses<strong>{formatCurrency(selected.expenses)}</strong></div>
          </div>
          <div className="periods" role="group" aria-label="Compare monthly receipts and expenses">
            {visible.map(row => (
              <button type="button" key={row.month} aria-pressed={row === selected}
                aria-label={monthName(row.month) + ', collected ' + formatCurrency(row.revenue) + ', expenses ' + formatCurrency(row.expenses) + ', pending ' + formatCurrency(row.pending)}
                onClick={() => select(row.month)}>
                <span className="period-bars" aria-hidden="true">
                  <span className="bg-brand" style={{height: row.revenue / peak * 100 + '%'}}/>
                  <span className="bg-orange-500" style={{height: row.expenses / peak * 100 + '%'}}/>
                  <span className="bg-amber-400" style={{height: (row.pending || 0) / peak * 100 + '%'}}/>
                </span>
                <span>{monthName(row.month).slice(0,3)}</span>
                <span className="text-[10px]">{row.month.slice(0,4)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs mt-3 text-ink-muted">
            <span>Net <b className="text-ink">{formatCurrency(selected.revenue - selected.expenses)}</b></span>
            <span><span className="swatch bg-amber-400"/>Pending <b className="text-ink">{formatCurrency(selected.pending)}</b></span>
          </div>
        </div>
      )}
    </Card>
  );
}
