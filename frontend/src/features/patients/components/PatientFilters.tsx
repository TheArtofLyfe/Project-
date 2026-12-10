import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Field, Input, NativeSelect } from '@/components/ui/Field';
import { STATUS_LABELS } from '@/components/ui/StatusBadge';
import { countActiveFilters, type FilterValues } from '@/features/patients/filters';
import { cn } from '@/lib/utils';
import { BLOOD_TYPES, PATIENT_STATUSES, type PatientStatus } from '@/types/api';

interface PatientFiltersProps {
  values: FilterValues;
  onChange: (next: FilterValues) => void;
  onClear: () => void;
  searching: boolean;
  resultCount: number | undefined;
}

export function PatientFilters({
  values,
  onChange,
  onClear,
  searching,
  resultCount,
}: PatientFiltersProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const searchId = useId();
  const panelId = useId();
  const activeCount = countActiveFilters(values);

  const toggleStatus = (status: PatientStatus) => {
    const next = values.statuses.includes(status)
      ? values.statuses.filter((entry) => entry !== status)
      : [...values.statuses, status];
    onChange({ ...values, statuses: next });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search
            className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            id={searchId}
            type="search"
            value={values.search}
            onChange={(event) => onChange({ ...values, search: event.target.value })}
            placeholder="Search by name or email"
            aria-label="Search patients"
            className="pl-9"
          />
        </div>

        <Button
          variant="outline"
          size="md"
          aria-expanded={advancedOpen}
          aria-controls={panelId}
          onClick={() => setAdvancedOpen((open) => !open)}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Filters
          {activeCount > 0 && (
            <span className="bg-brand-100 text-brand-700 ml-0.5 rounded-full px-1.5 text-[11px] font-semibold">
              {activeCount}
            </span>
          )}
        </Button>

        {activeCount > 0 && (
          <Button variant="ghost" size="md" onClick={onClear}>
            <X className="size-4" aria-hidden />
            Clear
          </Button>
        )}

        <p className="text-ink-muted ml-auto text-xs" aria-live="polite">
          {searching
            ? 'Searching…'
            : resultCount === undefined
              ? ''
              : `${resultCount} ${resultCount === 1 ? 'patient' : 'patients'}`}
        </p>
      </div>

      {/* Status quick filters */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {PATIENT_STATUSES.map((status) => {
          const selected = values.statuses.includes(status);
          return (
            <button
              key={status}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleStatus(status)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                selected
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-border-subtle text-ink-muted hover:bg-surface-muted hover:text-ink',
              )}
            >
              {STATUS_LABELS[status]}
            </button>
          );
        })}
      </div>

      {advancedOpen && (
        <div
          id={panelId}
          className="rounded-card border-border-subtle bg-surface grid gap-3 border p-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <Field label="Blood type">
            <NativeSelect
              value={values.bloodType}
              onChange={(event) => onChange({ ...values, bloodType: event.target.value })}
              aria-label="Filter by blood type"
            >
              <option value="">Any</option>
              {BLOOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type === 'unknown' ? 'Unknown' : type}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field label="Condition contains">
            <Input
              value={values.condition}
              onChange={(event) => onChange({ ...values, condition: event.target.value })}
              placeholder="e.g. diabetes"
            />
          </Field>

          <Field label="Allergy contains">
            <Input
              value={values.allergy}
              onChange={(event) => onChange({ ...values, allergy: event.target.value })}
              placeholder="e.g. penicillin"
            />
          </Field>

          <Field label="Minimum age">
            <Input
              type="number"
              min={0}
              max={130}
              value={values.minAge}
              onChange={(event) => onChange({ ...values, minAge: event.target.value })}
              placeholder="0"
            />
          </Field>

          <Field label="Maximum age">
            <Input
              type="number"
              min={0}
              max={130}
              value={values.maxAge}
              onChange={(event) => onChange({ ...values, maxAge: event.target.value })}
              placeholder="130"
            />
          </Field>
        </div>
      )}
    </div>
  );
}
