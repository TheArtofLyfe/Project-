import { z } from 'zod';

import { BLOOD_TYPES, PATIENT_STATUSES } from '@/types/api';

const MAX_AGE_YEARS = 130;

const optionalText = (max: number) =>
  z.string().trim().max(max, `Must be ${max} characters or fewer`);

/**
 * The schema validates the raw string values held by the inputs and does not
 * transform them, so the form's value type stays a plain record of strings.
 * Conversion to the API payload happens in one place (`toPayload`) instead.
 */
export const patientFormSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(1, 'First name is required')
    .max(80, 'Must be 80 characters or fewer'),
  last_name: z
    .string()
    .trim()
    .min(1, 'Last name is required')
    .max(80, 'Must be 80 characters or fewer'),
  date_of_birth: z
    .string()
    .min(1, 'Date of birth is required')
    .refine((value) => !Number.isNaN(Date.parse(value)), 'Enter a valid date')
    .refine((value) => new Date(value) <= new Date(), 'Date of birth cannot be in the future')
    .refine((value) => {
      const years = (Date.now() - new Date(value).getTime()) / (365.2425 * 24 * 3600 * 1000);
      return years <= MAX_AGE_YEARS;
    }, `Date of birth implies an age above ${MAX_AGE_YEARS}`),
  email: z
    .string()
    .trim()
    .max(255, 'Must be 255 characters or fewer')
    .refine(
      (value) => value === '' || z.string().email().safeParse(value).success,
      'Enter a valid email address',
    ),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^[0-9+()\-.\s]{7,32}$/.test(value),
      'Enter a valid phone number',
    ),
  address_line1: optionalText(160),
  city: optionalText(80),
  state: optionalText(80),
  postal_code: optionalText(16),
  blood_type: z.enum(BLOOD_TYPES),
  status: z.enum(PATIENT_STATUSES),
  allergies: optionalText(2000),
  conditions: optionalText(2000),
  last_visit_at: z
    .string()
    .refine(
      (value) => value === '' || new Date(value) <= new Date(),
      'The last visit cannot be in the future',
    ),
});

export type PatientFormValues = z.infer<typeof patientFormSchema>;

/** `"Asthma, Asthma , Eczema"` -> `["Asthma", "Eczema"]`. */
export function parseTags(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    ),
  );
}
