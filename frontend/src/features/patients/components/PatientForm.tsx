import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Field, Input, NativeSelect } from '@/components/ui/Field';
import { ErrorState } from '@/components/ui/Feedback';
import { STATUS_LABELS } from '@/components/ui/StatusBadge';
import { parseTags, patientFormSchema, type PatientFormValues } from '@/features/patients/schema';
import { ApiError } from '@/lib/api-client';
import { toDateInputValue, toDateTimeInputValue } from '@/lib/format';
import { BLOOD_TYPES, PATIENT_STATUSES, type Patient, type PatientWritePayload } from '@/types/api';

/** Maps a server field path (`date_of_birth`) onto the form field of the same name. */
const FORM_FIELDS = [
  'first_name',
  'last_name',
  'date_of_birth',
  'email',
  'phone',
  'address_line1',
  'city',
  'state',
  'postal_code',
  'blood_type',
  'status',
  'allergies',
  'conditions',
  'last_visit_at',
] as const;

function toDefaults(patient?: Patient): PatientFormValues {
  return {
    first_name: patient?.first_name ?? '',
    last_name: patient?.last_name ?? '',
    date_of_birth: toDateInputValue(patient?.date_of_birth) || '',
    email: patient?.email ?? '',
    phone: patient?.phone ?? '',
    address_line1: patient?.address_line1 ?? '',
    city: patient?.city ?? '',
    state: patient?.state ?? '',
    postal_code: patient?.postal_code ?? '',
    blood_type: patient?.blood_type ?? 'unknown',
    status: patient?.status ?? 'active',
    allergies: patient?.allergies.join(', ') ?? '',
    conditions: patient?.conditions.join(', ') ?? '',
    last_visit_at: toDateTimeInputValue(patient?.last_visit_at),
  };
}

/** Empty strings become `null` so the API stores an absent value, not "". */
const orNull = (value: string): string | null => (value.trim() ? value.trim() : null);

function toPayload(values: PatientFormValues): PatientWritePayload {
  return {
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    date_of_birth: values.date_of_birth,
    email: orNull(values.email),
    phone: orNull(values.phone),
    address_line1: orNull(values.address_line1),
    city: orNull(values.city),
    state: orNull(values.state),
    postal_code: orNull(values.postal_code),
    blood_type: values.blood_type,
    status: values.status,
    allergies: parseTags(values.allergies),
    conditions: parseTags(values.conditions),
    // `datetime-local` carries no zone; send it as UTC so the API accepts it.
    last_visit_at: values.last_visit_at ? new Date(values.last_visit_at).toISOString() : null,
  };
}

interface PatientFormProps {
  patient?: Patient;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (payload: PatientWritePayload) => Promise<unknown>;
  onCancel: () => void;
}

export function PatientForm({
  patient,
  submitLabel,
  submitting,
  onSubmit,
  onCancel,
}: PatientFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: toDefaults(patient),
    mode: 'onBlur',
  });

  const rootError = errors.root?.serverError?.message;
  const busy = submitting || isSubmitting;

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(toPayload(values));
    } catch (error) {
      // Server-side validation wins: surface it on the matching inputs.
      if (error instanceof ApiError && error.isValidation) {
        let matched = false;
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          const name = field.split('.')[0] as (typeof FORM_FIELDS)[number];
          if (FORM_FIELDS.includes(name)) {
            setError(name, { type: 'server', message });
            matched = true;
          }
        }
        if (matched) {
          setError('root.serverError', {
            message: 'Please correct the highlighted fields and try again.',
          });
          return;
        }
      }
      setError('root.serverError', {
        message:
          error instanceof Error ? error.message : 'Saving failed. Please try again in a moment.',
      });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {rootError && <ErrorState error={new Error(rootError)} />}

      <Card>
        <CardHeader>
          <CardTitle>Personal information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 pt-1 sm:grid-cols-2">
          <Field label="First name" error={errors.first_name?.message} required>
            <Input
              {...register('first_name')}
              aria-invalid={Boolean(errors.first_name)}
              autoComplete="given-name"
            />
          </Field>
          <Field label="Last name" error={errors.last_name?.message} required>
            <Input
              {...register('last_name')}
              aria-invalid={Boolean(errors.last_name)}
              autoComplete="family-name"
            />
          </Field>
          <Field label="Date of birth" error={errors.date_of_birth?.message} required>
            <Input
              type="date"
              {...register('date_of_birth')}
              aria-invalid={Boolean(errors.date_of_birth)}
            />
          </Field>
          <Field
            label="Last visit"
            error={errors.last_visit_at?.message}
            hint="Leave empty if the patient has not been seen yet."
          >
            <Input
              type="datetime-local"
              {...register('last_visit_at')}
              aria-invalid={Boolean(errors.last_visit_at)}
            />
          </Field>
          <Field label="Email" error={errors.email?.message}>
            <Input
              type="email"
              {...register('email')}
              aria-invalid={Boolean(errors.email)}
              autoComplete="email"
              placeholder="name@example.com"
            />
          </Field>
          <Field label="Phone" error={errors.phone?.message}>
            <Input
              type="tel"
              {...register('phone')}
              aria-invalid={Boolean(errors.phone)}
              autoComplete="tel"
              placeholder="+1 (555) 010-2030"
            />
          </Field>
          <Field label="Address" error={errors.address_line1?.message} className="sm:col-span-2">
            <Input {...register('address_line1')} autoComplete="address-line1" />
          </Field>
          <Field label="City" error={errors.city?.message}>
            <Input {...register('city')} autoComplete="address-level2" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="State" error={errors.state?.message}>
              <Input {...register('state')} autoComplete="address-level1" />
            </Field>
            <Field label="Postal code" error={errors.postal_code?.message}>
              <Input {...register('postal_code')} autoComplete="postal-code" />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Medical information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 pt-1 sm:grid-cols-2">
          <Field label="Blood type" error={errors.blood_type?.message}>
            <NativeSelect {...register('blood_type')}>
              {BLOOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type === 'unknown' ? 'Unknown' : type}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Status" error={errors.status?.message}>
            <NativeSelect {...register('status')}>
              {PATIENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field
            label="Conditions"
            error={errors.conditions?.message}
            hint="Separate several entries with commas."
            className="sm:col-span-2"
          >
            <Input {...register('conditions')} placeholder="Hypertension, Type 2 diabetes" />
          </Field>
          <Field
            label="Allergies"
            error={errors.allergies?.message}
            hint="Separate several entries with commas."
            className="sm:col-span-2"
          >
            <Input {...register('allergies')} placeholder="Penicillin, Shellfish" />
          </Field>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
