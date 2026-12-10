import type { PatientStatus } from '@/types/api';

/** Raw filter state as held by the inputs and mirrored in the URL. */
export interface FilterValues {
  search: string;
  statuses: PatientStatus[];
  bloodType: string;
  condition: string;
  allergy: string;
  minAge: string;
  maxAge: string;
}

export const EMPTY_FILTERS: FilterValues = {
  search: '',
  statuses: [],
  bloodType: '',
  condition: '',
  allergy: '',
  minAge: '',
  maxAge: '',
};

export function countActiveFilters(filters: FilterValues): number {
  return (
    (filters.search ? 1 : 0) +
    filters.statuses.length +
    (filters.bloodType ? 1 : 0) +
    (filters.condition ? 1 : 0) +
    (filters.allergy ? 1 : 0) +
    (filters.minAge ? 1 : 0) +
    (filters.maxAge ? 1 : 0)
  );
}
