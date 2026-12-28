import React from 'react';
import { cn } from '../../utils/cn';

export const DataTable = ({ columns = [], rows = [], rowKey = '_id', className, emptyState }) => {
  if (!rows.length && emptyState) return emptyState;

  return (
    <div className={cn('bg-surface border border-line rounded-2xl shadow-card overflow-hidden', className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-muted/70 border-b border-line">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-ink-subtle whitespace-nowrap',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center',
                    col.headerClassName
                  )}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row, idx) => (
              <tr
                key={typeof rowKey === 'function' ? rowKey(row) : row[rowKey] ?? idx}
                className="hover:bg-surface-muted/40 transition-colors"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3.5 text-sm text-ink align-middle',
                      col.align === 'right' && 'text-right',
                      col.align === 'center' && 'text-center',
                      col.className
                    )}
                  >
                    {col.render ? col.render(row, idx) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
