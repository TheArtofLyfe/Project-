import { ApiError, NetworkError } from '@/lib/api-client';

/** Short headline for an error, suitable for a toast title or alert heading. */
export function errorTitle(error: unknown): string {
  if (error instanceof NetworkError) return 'Connection problem';
  if (error instanceof ApiError) {
    if (error.isNotFound) return 'Not found';
    if (error.isValidation) return 'Invalid request';
    if (error.status >= 500) return 'Server error';
    return 'Request failed';
  }
  return 'Something went wrong';
}

/** User-facing detail for an error, never a stack trace. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof NetworkError) return error.message;
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred. Please try again.';
}
