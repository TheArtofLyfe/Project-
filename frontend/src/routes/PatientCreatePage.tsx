import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { useCreatePatient } from '@/features/patients/api';
import { PatientForm } from '@/features/patients/components/PatientForm';
import { toast } from '@/store/toast-store';
import type { PatientWritePayload } from '@/types/api';

export default function PatientCreatePage() {
  const navigate = useNavigate();
  const createPatient = useCreatePatient();

  const handleSubmit = async (payload: PatientWritePayload) => {
    const created = await createPatient.mutateAsync(payload);
    toast.success('Patient created', `${created.full_name} was added to the register.`);
    void navigate(`/patients/${created.id}`, { replace: true });
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link to="/patients">
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to patients
        </Link>
      </Button>

      <header>
        <h1 className="text-ink text-xl font-semibold tracking-tight">Add patient</h1>
        <p className="text-ink-muted mt-1 text-sm">Required fields are marked with an asterisk.</p>
      </header>

      <PatientForm
        submitLabel="Create patient"
        submitting={createPatient.isPending}
        onSubmit={handleSubmit}
        onCancel={() => void navigate('/patients')}
      />
    </div>
  );
}
