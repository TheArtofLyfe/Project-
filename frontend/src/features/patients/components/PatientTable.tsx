import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, UserPlus } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { NativeSelect } from '@/components/ui/Field';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { PatientRow } from '@/features/patients/components/PatientRow';
import { cn } from '@/lib/utils';
import type { Patient, PatientSortField, SortOrder } from '@/types/api';

/** Above this many rows the list is windowed instead of fully rendered. */
const VIRTUALIZE_THRESHOLD = 30;
const ESTIMATED_ROW_HEIGHT = 69;
const VIRTUAL_VIEWPORT_CLASS = 'max-h-[70dvh] overflow-y-auto scrollbar-thin';

const COLUMNS: { key: PatientSortField | null; label: string; className: string }[] = [
  { key: 'name', label: 'Patient', className: 'min-w-0' },
  { key: 'age', label: 'Age', className: '' },
  { key: 'status', label: 'Status', className: '' },
  { key: 'last_visit', label: 'Last visit', className: '' },
  { key: null, label: 'Conditions', className: '' },
  { key: null, label: '', className: '' },
];

type SortableColumn = (typeof COLUMNS)[number] & { key: PatientSortField };

const SORTABLE_COLUMNS = COLUMNS.filter((column): column is SortableColumn => Boolean(column.key));

interface PatientTableProps {
  patients: Patient[];
  loading: boolean;
  sortBy: PatientSortField;
  sortOrder: SortOrder;
  onSortChange: (field: PatientSortField) => void;
  hasFilters: boolean;
  onClearFilters: () => void;
}

function SortableHeader({
  column,
  sortBy,
  sortOrder,
  onSortChange,
}: {
  column: (typeof COLUMNS)[number];
  sortBy: PatientSortField;
  sortOrder: SortOrder;
  onSortChange: (field: PatientSortField) => void;
}) {
  if (!column.key) {
    return <span className={column.className}>{column.label}</span>;
  }

  const active = sortBy === column.key;
  const Icon = sortOrder === 'asc' ? ArrowUp : ArrowDown;

  return (
    <button
      type="button"
      onClick={() => onSortChange(column.key as PatientSortField)}
      aria-sort={active ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={cn(
        'hover:text-ink flex items-center gap-1 text-left transition-colors',
        active && 'text-ink',
        column.className,
      )}
    >
      {column.label}
      {active && <Icon className="size-3" aria-hidden />}
    </button>
  );
}

/**
 * The column headers are the only way to sort, and they are hidden below `md` where
 * the rows collapse into cards. These are the same two controls in a shape that fits
 * a phone: pick a field, then flip the direction.
 */
function MobileSortControls({
  sortBy,
  sortOrder,
  onSortChange,
}: {
  sortBy: PatientSortField;
  sortOrder: SortOrder;
  onSortChange: (field: PatientSortField) => void;
}) {
  const Icon = sortOrder === 'asc' ? ArrowUp : ArrowDown;
  const ascending = sortOrder === 'asc';

  return (
    <div className="border-border-subtle bg-surface-muted/60 flex items-center gap-2 border-b px-4 py-2 md:hidden">
      <label htmlFor="patient-sort-field" className="text-ink-muted shrink-0 text-xs font-medium">
        Sort by
      </label>
      <NativeSelect
        id="patient-sort-field"
        className="h-9 flex-1 text-sm"
        value={sortBy}
        onChange={(event) => onSortChange(event.target.value as PatientSortField)}
      >
        {SORTABLE_COLUMNS.map((column) => (
          <option key={column.key} value={column.key}>
            {column.label}
          </option>
        ))}
      </NativeSelect>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="shrink-0"
        // Re-selecting the active field is what the header click does to flip direction.
        onClick={() => onSortChange(sortBy)}
        aria-label={ascending ? 'Sort descending' : 'Sort ascending'}
      >
        <Icon className="size-3.5" aria-hidden />
        {ascending ? 'Asc' : 'Desc'}
      </Button>
    </div>
  );
}

export function PatientTable({
  patients,
  loading,
  sortBy,
  sortOrder,
  onSortChange,
  hasFilters,
  onClearFilters,
}: PatientTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const shouldVirtualize = patients.length > VIRTUALIZE_THRESHOLD;

  const virtualizer = useVirtualizer({
    count: patients.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    overscan: 8,
    enabled: shouldVirtualize,
  });

  if (loading && patients.length === 0) {
    return (
      <div className="divide-border-subtle divide-y" aria-busy="true">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3.5">
            <Skeleton className="size-9 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-2.5 w-56" />
            </div>
            <Skeleton className="hidden h-5 w-20 rounded-full md:block" />
          </div>
        ))}
      </div>
    );
  }

  if (patients.length === 0) {
    return (
      <EmptyState
        title={hasFilters ? 'No patients match these filters' : 'No patients yet'}
        description={
          hasFilters
            ? 'Try a different search term, or clear the filters to see the full list.'
            : 'Add the first patient to start building the practice register.'
        }
        icon={UserPlus}
        action={
          hasFilters ? (
            <Button size="sm" variant="outline" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button size="sm" asChild>
              <Link to="/patients/new">Add patient</Link>
            </Button>
          )
        }
      />
    );
  }

  return (
    <div>
      <MobileSortControls sortBy={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />

      {/* Column headers (desktop only; the mobile rows are self-labelling). */}
      <div className="border-border-subtle bg-surface-muted/60 text-ink-muted hidden grid-cols-[minmax(0,2.2fr)_5rem_8rem_8rem_minmax(0,2fr)_1.5rem] gap-4 border-b px-4 py-2 text-xs font-medium md:grid">
        {COLUMNS.map((column) => (
          <SortableHeader
            key={column.label || 'actions'}
            column={column}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={onSortChange}
          />
        ))}
      </div>

      <div
        ref={scrollRef}
        className={cn(shouldVirtualize && VIRTUAL_VIEWPORT_CLASS, loading && 'opacity-60')}
      >
        {shouldVirtualize ? (
          <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const patient = patients[virtualRow.index];
              if (!patient) return null;
              return (
                <div
                  key={patient.id}
                  ref={virtualizer.measureElement}
                  data-index={virtualRow.index}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  <PatientRow patient={patient} />
                </div>
              );
            })}
          </div>
        ) : (
          patients.map((patient) => <PatientRow key={patient.id} patient={patient} />)
        )}
      </div>
    </div>
  );
}
