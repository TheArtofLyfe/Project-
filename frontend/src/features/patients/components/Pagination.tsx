import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { NativeSelect } from '@/components/ui/Field';
import type { Page, Patient } from '@/types/api';

const PAGE_SIZES = [10, 20, 50, 100, 200];

interface PaginationProps {
  page: Page<Patient>;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function Pagination({ page, onPageChange, onPageSizeChange }: PaginationProps) {
  const firstRow = page.total === 0 ? 0 : (page.page - 1) * page.page_size + 1;
  const lastRow = Math.min(page.page * page.page_size, page.total);

  return (
    <div className="border-border-subtle flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
      <p className="text-ink-muted text-xs">
        Showing <span className="text-ink font-medium">{firstRow}</span>–
        <span className="text-ink font-medium">{lastRow}</span> of{' '}
        <span className="text-ink font-medium">{page.total}</span>
      </p>

      <div className="flex items-center gap-3">
        <label className="text-ink-muted flex items-center gap-2 text-xs">
          <span className="hidden sm:inline">Rows</span>
          <NativeSelect
            value={page.page_size}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            aria-label="Rows per page"
            className="h-8 w-20 py-0 text-xs"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </NativeSelect>
        </label>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(page.page - 1)}
            disabled={!page.has_previous}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <span className="text-ink-muted px-2 text-xs" aria-live="polite">
            Page {page.page} of {Math.max(page.total_pages, 1)}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(page.page + 1)}
            disabled={!page.has_next}
            aria-label="Next page"
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}
