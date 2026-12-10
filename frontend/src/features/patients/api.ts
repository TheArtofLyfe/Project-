import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';

import { apiClient, buildQueryString } from '@/lib/api-client';
import type {
  Page,
  Patient,
  PatientListParams,
  PatientStats,
  PatientWritePayload,
} from '@/types/api';

export const patientKeys = {
  all: ['patients'] as const,
  list: (params: PatientListParams) => [...patientKeys.all, 'list', params] as const,
  detail: (id: string) => [...patientKeys.all, 'detail', id] as const,
  stats: () => [...patientKeys.all, 'stats'] as const,
};

function listPath(params: PatientListParams): string {
  return `/patients${buildQueryString({
    page: params.page,
    page_size: params.page_size,
    search: params.search,
    status: params.status,
    blood_type: params.blood_type,
    condition: params.condition,
    allergy: params.allergy,
    min_age: params.min_age,
    max_age: params.max_age,
    sort_by: params.sort_by,
    sort_order: params.sort_order,
  })}`;
}

export function usePatients(params: PatientListParams): UseQueryResult<Page<Patient>> {
  return useQuery({
    queryKey: patientKeys.list(params),
    queryFn: ({ signal }) => apiClient.get<Page<Patient>>(listPath(params), signal),
    // Keeps the previous page on screen while the next one loads, so paging and
    // searching never flash an empty table.
    placeholderData: keepPreviousData,
  });
}

export function usePatient(id: string | undefined) {
  return useQuery({
    queryKey: patientKeys.detail(id ?? ''),
    queryFn: ({ signal }) => apiClient.get<Patient>(`/patients/${id}`, signal),
    enabled: Boolean(id),
  });
}

export function usePatientStats() {
  return useQuery({
    queryKey: patientKeys.stats(),
    queryFn: ({ signal }) => apiClient.get<PatientStats>('/patients/stats', signal),
    staleTime: 60_000,
  });
}

export function useCreatePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PatientWritePayload) => apiClient.post<Patient>('/patients', payload),
    onSuccess: (created) => {
      queryClient.setQueryData(patientKeys.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: patientKeys.all });
    },
  });
}

export function useUpdatePatient(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<PatientWritePayload>) =>
      apiClient.put<Patient>(`/patients/${id}`, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(patientKeys.detail(id), updated);
      void queryClient.invalidateQueries({ queryKey: patientKeys.all });
    },
  });
}

export function useDeletePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/patients/${id}`),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: patientKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: patientKeys.all });
    },
  });
}
