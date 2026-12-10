import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { usePatient, useUpdatePatient } from '@/features/patients/api';
import { PatientForm } from '@/features/patients/components/PatientForm';
import { toast } from '@/store/toast-store';
import type { PatientWritePayload } from '@/types/api';

export default function PatientEditPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const patientQuery = usePatient(patientId);
  const updatePatient = useUpdatePatient(patientId ?? '');

  const handleSubmit = async (payload: PatientWritePayload) => {
    const updated = await updatePatient.mutateAsync(payload);
    toast.success('Changes saved', `${updated.full_name}'s record has been updated.`);
    void navigate(`/patients/${updated.id}`, { replace: true });
  };

  if (patientQuery.isPending) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4" aria-busy="true">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="rounded-card h-80 w-full" />
      </div>
    );
  }

  if (patientQuery.isError || !patientQuery.data) {
    return (
      <div className="mx-auto max-w-2xl">
        <ErrorState error={patientQuery.error} onRetry={() => void patientQuery.refetch()} />
      </div>
    );
  }

  const patient = patientQuery.data;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link to={`/patients/${patient.id}`}>
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to {patient.full_name}
        </Link>
      </Button>

      <header>
        <h1 className="text-ink text-xl font-semibold tracking-tight">Edit patient</h1>
        <p className="text-ink-muted mt-1 text-sm">{patient.full_name}</p>
      </header>

      <PatientForm
        patient={patient}
        submitLabel="Save changes"
        submitting={updatePatient.isPending}
        onSubmit={handleSubmit}
        onCancel={() => void navigate(`/patients/${patient.id}`)}
      />
    </div>
  );
}
