import { Plus } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/Feedback';
import { usePatients } from '@/features/patients/api';
import { Pagination } from '@/features/patients/components/Pagination';
import { PatientFilters } from '@/features/patients/components/PatientFilters';
import { countActiveFilters, EMPTY_FILTERS, type FilterValues } from '@/features/patients/filters';
import { PatientTable } from '@/features/patients/components/PatientTable';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import {
  BLOOD_TYPES,
  PATIENT_STATUSES,
  type BloodType,
  type PatientListParams,
  type PatientSortField,
  type PatientStatus,
  type SortOrder,
} from '@/types/api';

const DEFAULT_PAGE_SIZE = 20;
const SORT_FIELDS: PatientSortField[] = ['name', 'age', 'last_visit', 'status', 'created_at'];

function isBloodType(value: string): value is BloodType {
  return (BLOOD_TYPES as readonly string[]).includes(value);
}

/**
 * The list state lives in the URL rather than in component state. A filtered view
 * can be bookmarked or pasted to someone else, the back button restores it, and
 * React Query keys its cache off the same object.
 */
function readFilters(params: URLSearchParams): FilterValues {
  const statuses = params
    .getAll('status')
    .filter((value): value is PatientStatus => PATIENT_STATUSES.includes(value as PatientStatus));

  return {
    search: params.get('search') ?? '',
    statuses,
    bloodType: params.get('blood_type') ?? '',
    condition: params.get('condition') ?? '',
    allergy: params.get('allergy') ?? '',
    minAge: params.get('min_age') ?? '',
    maxAge: params.get('max_age') ?? '',
  };
}

function writeParams(
  filters: FilterValues,
  page: number,
  pageSize: number,
  sort: string,
  order: string,
) {
  const next = new URLSearchParams();
  if (filters.search) next.set('search', filters.search);
  filters.statuses.forEach((status) => next.append('status', status));
  if (filters.bloodType) next.set('blood_type', filters.bloodType);
  if (filters.condition) next.set('condition', filters.condition);
  if (filters.allergy) next.set('allergy', filters.allergy);
  if (filters.minAge) next.set('min_age', filters.minAge);
  if (filters.maxAge) next.set('max_age', filters.maxAge);
  if (page > 1) next.set('page', String(page));
  if (pageSize !== DEFAULT_PAGE_SIZE) next.set('page_size', String(pageSize));
  if (sort !== 'name') next.set('sort_by', sort);
  if (order !== 'asc') next.set('sort_order', order);
  return next;
}

function positiveInt(value: string | null, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export default function PatientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const page = positiveInt(searchParams.get('page'), 1);
  const pageSize = positiveInt(searchParams.get('page_size'), DEFAULT_PAGE_SIZE);
  const sortParam = searchParams.get('sort_by');
  const sortBy: PatientSortField = SORT_FIELDS.includes(sortParam as PatientSortField)
    ? (sortParam as PatientSortField)
    : 'name';
  const sortOrder: SortOrder = searchParams.get('sort_order') === 'desc' ? 'desc' : 'asc';

  // The typed search term updates the URL immediately (so the input stays
  // responsive) but the request waits until typing pauses.
  const debouncedSearch = useDebouncedValue(filters.search, 300);
  const debouncedCondition = useDebouncedValue(filters.condition, 300);
  const debouncedAllergy = useDebouncedValue(filters.allergy, 300);

  const queryParams: PatientListParams = useMemo(
    () => ({
      page,
      page_size: pageSize,
      search: debouncedSearch || undefined,
      status: filters.statuses.length > 0 ? filters.statuses : undefined,
      blood_type: isBloodType(filters.bloodType) ? [filters.bloodType] : undefined,
      condition: debouncedCondition || undefined,
      allergy: debouncedAllergy || undefined,
      min_age: filters.minAge ? Number(filters.minAge) : undefined,
      max_age: filters.maxAge ? Number(filters.maxAge) : undefined,
      sort_by: sortBy,
      sort_order: sortOrder,
    }),
    [
      page,
      pageSize,
      debouncedSearch,
      debouncedCondition,
      debouncedAllergy,
      filters.statuses,
      filters.bloodType,
      filters.minAge,
      filters.maxAge,
      sortBy,
      sortOrder,
    ],
  );

  const patientsQuery = usePatients(queryParams);

  const updateFilters = useCallback(
    (next: FilterValues) => {
      // Any filter change resets to the first page.
      setSearchParams(writeParams(next, 1, pageSize, sortBy, sortOrder), { replace: true });
    },
    [pageSize, setSearchParams, sortBy, sortOrder],
  );

  const clearFilters = useCallback(() => {
    setSearchParams(writeParams(EMPTY_FILTERS, 1, pageSize, sortBy, sortOrder), { replace: true });
  }, [pageSize, setSearchParams, sortBy, sortOrder]);

  const changePage = useCallback(
    (nextPage: number) => {
      setSearchParams(writeParams(filters, nextPage, pageSize, sortBy, sortOrder));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [filters, pageSize, setSearchParams, sortBy, sortOrder],
  );

  const changePageSize = useCallback(
    (nextSize: number) => {
      setSearchParams(writeParams(filters, 1, nextSize, sortBy, sortOrder), { replace: true });
    },
    [filters, setSearchParams, sortBy, sortOrder],
  );

  const changeSort = useCallback(
    (field: PatientSortField) => {
      const nextOrder = sortBy === field && sortOrder === 'asc' ? 'desc' : 'asc';
      setSearchParams(writeParams(filters, 1, pageSize, field, nextOrder), { replace: true });
    },
    [filters, pageSize, setSearchParams, sortBy, sortOrder],
  );

  const hasFilters = countActiveFilters(filters) > 0;
  const pageData = patientsQuery.data;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-ink text-xl font-semibold tracking-tight">Patients</h1>
          <p className="text-ink-muted mt-1 text-sm">Search, filter and open any patient record.</p>
        </div>
        <Button asChild>
          <Link to="/patients/new">
            <Plus className="size-4" aria-hidden />
            Add patient
          </Link>
        </Button>
      </header>

      <PatientFilters
        values={filters}
        onChange={updateFilters}
        onClear={clearFilters}
        searching={patientsQuery.isFetching}
        resultCount={pageData?.total}
      />

      {patientsQuery.isError ? (
        <ErrorState error={patientsQuery.error} onRetry={() => void patientsQuery.refetch()} />
      ) : (
        <Card className="overflow-hidden">
          <PatientTable
            patients={pageData?.items ?? []}
            loading={patientsQuery.isPending || patientsQuery.isFetching}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={changeSort}
            hasFilters={hasFilters}
            onClearFilters={clearFilters}
          />
          {pageData && pageData.total > 0 && (
            <Pagination
              page={pageData}
              onPageChange={changePage}
              onPageSizeChange={changePageSize}
            />
          )}
        </Card>
      )}
    </div>
  );
}
