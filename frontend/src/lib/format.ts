import { format, formatDistanceToNowStrict, isValid, parseISO } from 'date-fns';

export function formatDate(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback;
  const parsed = parseISO(value);
  return isValid(parsed) ? format(parsed, 'd MMM yyyy') : fallback;
}

export function formatDateTime(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback;
  const parsed = parseISO(value);
  return isValid(parsed) ? format(parsed, "d MMM yyyy 'at' HH:mm") : fallback;
}

export function formatRelative(value: string | null | undefined, fallback = 'Never'): string {
  if (!value) return fallback;
  const parsed = parseISO(value);
  if (!isValid(parsed)) return fallback;
  return `${formatDistanceToNowStrict(parsed)} ago`;
}

/** `2024-07-09T10:30:00Z` -> `2024-07-09T10:30` for a datetime-local input. */
export function toDateTimeInputValue(value: string | null | undefined): string {
  if (!value) return '';
  const parsed = parseISO(value);
  return isValid(parsed) ? format(parsed, "yyyy-MM-dd'T'HH:mm") : '';
}

export function toDateInputValue(value: string | null | undefined): string {
  if (!value) return '';
  const parsed = parseISO(value);
  return isValid(parsed) ? format(parsed, 'yyyy-MM-dd') : '';
}

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
