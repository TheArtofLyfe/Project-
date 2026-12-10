import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { patientKeys } from '@/features/patients/api';
import { apiClient } from '@/lib/api-client';
import type { Note, NoteWritePayload, PatientSummary } from '@/types/api';

export const noteKeys = {
  list: (patientId: string) => ['patients', patientId, 'notes'] as const,
  summary: (patientId: string) => ['patients', patientId, 'summary'] as const,
};

export function useNotes(patientId: string | undefined) {
  return useQuery({
    queryKey: noteKeys.list(patientId ?? ''),
    queryFn: ({ signal }) => apiClient.get<Note[]>(`/patients/${patientId}/notes`, signal),
    enabled: Boolean(patientId),
  });
}

export function usePatientSummary(patientId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: noteKeys.summary(patientId ?? ''),
    queryFn: ({ signal }) =>
      apiClient.get<PatientSummary>(`/patients/${patientId}/summary`, signal),
    enabled: Boolean(patientId) && enabled,
    // The narrative is derived from the notes, so it should not be served stale
    // after a note is added or removed.
    staleTime: 0,
  });
}

function invalidateNoteDerivedData(
  queryClient: ReturnType<typeof useQueryClient>,
  patientId: string,
) {
  void queryClient.invalidateQueries({ queryKey: noteKeys.list(patientId) });
  void queryClient.invalidateQueries({ queryKey: noteKeys.summary(patientId) });
  void queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) });
}

export function useCreateNote(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: NoteWritePayload) =>
      apiClient.post<Note>(`/patients/${patientId}/notes`, payload),
    onSuccess: () => invalidateNoteDerivedData(queryClient, patientId),
  });
}

export function useDeleteNote(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (noteId: string) => apiClient.delete(`/patients/${patientId}/notes/${noteId}`),
    onSuccess: () => invalidateNoteDerivedData(queryClient, patientId),
  });
}
