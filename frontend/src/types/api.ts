/** Hand-written mirror of the FastAPI response models. */

export const PATIENT_STATUSES = ['active', 'inactive', 'critical', 'discharged'] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

export interface Patient {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  age: number;
  date_of_birth: string;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  blood_type: BloodType;
  status: PatientStatus;
  allergies: string[];
  conditions: string[];
  last_visit_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PatientWritePayload {
  first_name: string;
  last_name: string;
  date_of_birth: string;
  email?: string | null;
  phone?: string | null;
  address_line1?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  blood_type: BloodType;
  status: PatientStatus;
  allergies: string[];
  conditions: string[];
  last_visit_at?: string | null;
}

export interface Note {
  id: string;
  patient_id: string;
  content: string;
  author: string | null;
  recorded_at: string;
  created_at: string;
}

export interface NoteWritePayload {
  content: string;
  author?: string | null;
  recorded_at?: string | null;
}

export interface PatientSummary {
  patient_id: string;
  full_name: string;
  age: number;
  date_of_birth: string;
  blood_type: string;
  status: string;
  conditions: string[];
  allergies: string[];
  note_count: number;
  last_visit_at: string | null;
  narrative: string;
  generated_at: string;
}

export interface PatientStats {
  total: number;
  by_status: Record<PatientStatus, number>;
  average_age: number | null;
  visits_last_30_days: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
}

export type PatientSortField = 'name' | 'age' | 'last_visit' | 'status' | 'created_at';
export type SortOrder = 'asc' | 'desc';

export interface PatientListParams {
  page: number;
  page_size: number;
  search?: string;
  status?: PatientStatus[];
  blood_type?: BloodType[];
  condition?: string;
  allergy?: string;
  min_age?: number;
  max_age?: number;
  sort_by: PatientSortField;
  sort_order: SortOrder;
}

/** Error envelope returned by every non-2xx response. */
export interface ApiErrorBody {
  error: string;
  message: string;
  details: { field: string | null; message: string }[];
}
