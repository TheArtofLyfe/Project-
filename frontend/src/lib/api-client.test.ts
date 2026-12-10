import { describe, expect, it } from 'vitest';

import { ApiError, buildQueryString } from '@/lib/api-client';

describe('buildQueryString', () => {
  it('omits empty values', () => {
    expect(buildQueryString({ page: 1, search: '', condition: undefined, allergy: null })).toBe(
      '?page=1',
    );
  });

  it('repeats a key for array values', () => {
    expect(buildQueryString({ status: ['active', 'critical'] })).toBe(
      '?status=active&status=critical',
    );
  });

  it('returns an empty string when nothing is set', () => {
    expect(buildQueryString({ search: undefined })).toBe('');
  });
});

describe('ApiError', () => {
  it('indexes per-field validation details by field name', () => {
    const error = new ApiError(422, {
      error: 'validation_error',
      message: 'Invalid',
      details: [
        { field: 'first_name', message: 'First name is required' },
        { field: null, message: 'Unattributed problem' },
      ],
    });

    expect(error.isValidation).toBe(true);
    expect(error.fieldErrors).toEqual({ first_name: 'First name is required' });
  });

  it('flags a 404 separately from other failures', () => {
    const error = new ApiError(404, { error: 'not_found', message: 'Gone', details: [] });

    expect(error.isNotFound).toBe(true);
    expect(error.isValidation).toBe(false);
    expect(error.message).toBe('Gone');
  });
});
