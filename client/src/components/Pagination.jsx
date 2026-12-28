import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './ui/Button';

export const Pagination = ({
  currentPage,
  totalItems,
  pageSize = 12,
  onPageChange,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line text-xs text-ink-subtle">
      <span className="tabular-nums">
        Showing <strong className="text-ink font-semibold">{startIdx}–{endIdx}</strong> of{' '}
        <strong className="text-ink font-semibold">{totalItems}</strong>
      </span>

      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="xs"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </Button>

        <span className="px-3 py-1.5 rounded-lg bg-surface-muted border border-line font-semibold text-ink tabular-nums">
          {safePage} / {totalPages}
        </span>

        <Button
          variant="secondary"
          size="xs"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
};
