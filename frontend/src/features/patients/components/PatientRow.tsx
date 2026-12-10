import { ChevronRight } from 'lucide-react';
import { memo } from 'react';
import { Link } from 'react-router-dom';

import { Chip, StatusBadge } from '@/components/ui/StatusBadge';
import { formatDate, formatRelative } from '@/lib/format';
import { initials } from '@/lib/utils';
import type { Patient } from '@/types/api';

/**
 * Memoised so that re-rendering the list (sorting, paging, a sibling row's
 * hover state) does not re-render every row's subtree.
 */
export const PatientRow = memo(function PatientRow({ patient }: { patient: Patient }) {
  return (
    <Link
      to={`/patients/${patient.id}`}
      className="border-border-subtle hover:bg-surface-muted grid grid-cols-[1fr_auto] items-center gap-3 border-b px-4 py-3 transition-colors last:border-b-0 md:grid-cols-[minmax(0,2.2fr)_5rem_8rem_8rem_minmax(0,2fr)_1.5rem] md:gap-4"
    >
      {/* Name + contact */}
      <span className="flex min-w-0 items-center gap-3">
        <span
          className="bg-brand-100 text-brand-700 flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
          aria-hidden
        >
          {initials(patient.first_name, patient.last_name)}
        </span>
        <span className="min-w-0">
          <span className="text-ink block truncate text-sm font-medium">{patient.full_name}</span>
          <span className="text-ink-muted block truncate text-xs">
            {patient.email ?? patient.phone ?? 'No contact details'}
          </span>
          {/* Mobile-only secondary line */}
          <span className="text-ink-muted mt-1 flex items-center gap-2 text-xs md:hidden">
            <StatusBadge status={patient.status} />
            <span>{patient.age} yrs</span>
            <span aria-hidden>·</span>
            <span>{formatRelative(patient.last_visit_at)}</span>
          </span>
        </span>
      </span>

      <span className="text-ink-muted hidden text-sm md:block">
        {patient.age}
        <span className="sr-only"> years old</span>
      </span>

      <span className="hidden md:block">
        <StatusBadge status={patient.status} />
      </span>

      <span className="text-ink-muted hidden text-sm md:block">
        <span className="block">{formatDate(patient.last_visit_at, 'Never')}</span>
        <span className="block text-[11px]">{formatRelative(patient.last_visit_at, '')}</span>
      </span>

      <span className="hidden min-w-0 flex-wrap gap-1 md:flex">
        {patient.conditions.length === 0 ? (
          <span className="text-ink-muted text-xs">None recorded</span>
        ) : (
          <>
            {patient.conditions.slice(0, 2).map((condition) => (
              <Chip key={condition}>{condition}</Chip>
            ))}
            {patient.conditions.length > 2 && <Chip>+{patient.conditions.length - 2}</Chip>}
          </>
        )}
      </span>

      <ChevronRight className="text-ink-muted size-4 shrink-0" aria-hidden />
    </Link>
  );
});
