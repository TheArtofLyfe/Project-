import { ArrowLeft, Mail, MapPin, Pencil, Phone, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Chip, StatusBadge } from '@/components/ui/StatusBadge';
import { NotesSection } from '@/features/notes/components/NotesSection';
import { SummaryPanel } from '@/features/notes/components/SummaryPanel';
import { useDeletePatient, usePatient } from '@/features/patients/api';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatRelative } from '@/lib/format';
import { initials } from '@/lib/utils';
import { toast } from '@/store/toast-store';
import type { Patient } from '@/types/api';

function ProfileCard({ patient }: { patient: Patient }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 pt-2 sm:grid-cols-2">
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-ink-muted text-xs">Date of birth</dt>
            <dd className="text-ink">
              {formatDate(patient.date_of_birth)} ({patient.age} years)
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted text-xs">Blood type</dt>
            <dd className="text-ink">
              {patient.blood_type === 'unknown' ? 'Unknown' : patient.blood_type}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted text-xs">Last visit</dt>
            <dd className="text-ink">
              {formatDate(patient.last_visit_at, 'Never')}
              {patient.last_visit_at && (
                <span className="text-ink-muted"> · {formatRelative(patient.last_visit_at)}</span>
              )}
            </dd>
          </div>
        </dl>

        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-ink-muted text-xs">Contact</dt>
            <dd className="text-ink space-y-1">
              {patient.email ? (
                <a
                  href={`mailto:${patient.email}`}
                  className="flex items-center gap-2 hover:underline"
                >
                  <Mail className="text-ink-muted size-3.5" aria-hidden />
                  {patient.email}
                </a>
              ) : null}
              {patient.phone ? (
                <a
                  href={`tel:${patient.phone}`}
                  className="flex items-center gap-2 hover:underline"
                >
                  <Phone className="text-ink-muted size-3.5" aria-hidden />
                  {patient.phone}
                </a>
              ) : null}
              {!patient.email && !patient.phone && (
                <span className="text-ink-muted">No contact details on file</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted text-xs">Address</dt>
            <dd className="text-ink flex items-start gap-2">
              <MapPin className="text-ink-muted mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                {[patient.address_line1, patient.city, patient.state, patient.postal_code]
                  .filter(Boolean)
                  .join(', ') || 'Not recorded'}
              </span>
            </dd>
          </div>
        </dl>

        <div className="sm:col-span-2">
          <p className="text-ink-muted text-xs">Conditions</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {patient.conditions.length === 0 ? (
              <span className="text-ink-muted text-sm">None recorded</span>
            ) : (
              patient.conditions.map((condition) => <Chip key={condition}>{condition}</Chip>)
            )}
          </div>
        </div>

        <div className="sm:col-span-2">
          <p className="text-ink-muted text-xs">Allergies</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {patient.allergies.length === 0 ? (
              <span className="text-ink-muted text-sm">None recorded</span>
            ) : (
              patient.allergies.map((allergy) => (
                <Chip key={allergy} className="bg-status-critical/10 text-status-critical">
                  {allergy}
                </Chip>
              ))
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function PatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const patientQuery = usePatient(patientId);
  const deletePatient = useDeletePatient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (patientQuery.isPending) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-4" aria-busy="true">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="rounded-card h-44 w-full" />
        <Skeleton className="rounded-card h-64 w-full" />
      </div>
    );
  }

  if (patientQuery.isError || !patientQuery.data) {
    return (
      <div className="mx-auto max-w-2xl">
        <ErrorState error={patientQuery.error} onRetry={() => void patientQuery.refetch()} />
        <Button variant="ghost" size="sm" className="mt-3" asChild>
          <Link to="/patients">
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to patients
          </Link>
        </Button>
      </div>
    );
  }

  const patient = patientQuery.data;

  const handleDelete = async () => {
    try {
      await deletePatient.mutateAsync(patient.id);
      toast.success('Patient deleted', `${patient.full_name} was removed from the register.`);
      void navigate('/patients', { replace: true });
    } catch (error) {
      toast.error('Could not delete the patient', errorMessage(error));
    } finally {
      setConfirmOpen(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link to="/patients">
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to patients
        </Link>
      </Button>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span
            className="bg-brand-100 text-brand-700 flex size-14 items-center justify-center rounded-full text-lg font-semibold"
            aria-hidden
          >
            {initials(patient.first_name, patient.last_name)}
          </span>
          <div>
            <h1 className="text-ink text-xl font-semibold tracking-tight">{patient.full_name}</h1>
            <div className="text-ink-muted mt-1.5 flex flex-wrap items-center gap-2 text-sm">
              <StatusBadge status={patient.status} />
              <span>{patient.age} years</span>
              <span aria-hidden>·</span>
              <span>Last seen {formatRelative(patient.last_visit_at)}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to={`/patients/${patient.id}/edit`}>
              <Pencil className="size-4" aria-hidden />
              Edit
            </Link>
          </Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            <Trash2 className="size-4" aria-hidden />
            Delete
          </Button>
        </div>
      </header>

      <SummaryPanel patientId={patient.id} />
      <ProfileCard patient={patient} />
      <NotesSection patientId={patient.id} />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete ${patient.full_name}?`}
        description="The patient record and all of their clinical notes will be permanently deleted. This cannot be undone."
        confirmLabel="Delete patient"
        loading={deletePatient.isPending}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
