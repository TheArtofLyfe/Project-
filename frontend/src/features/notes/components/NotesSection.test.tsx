import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotesSection } from '@/features/notes/components/NotesSection';
import { ApiError } from '@/lib/api-client';
import { renderWithProviders } from '@/test/utils';

const createNote = vi.fn();

vi.mock('@/features/notes/api', () => ({
  useNotes: () => ({ data: [], isPending: false, isError: false, isSuccess: true }),
  useCreateNote: () => ({ mutateAsync: createNote, isPending: false }),
  useDeleteNote: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

/** The nearest field wrapper, so an assertion cannot match a message elsewhere. */
function fieldFor(label: string | RegExp): HTMLElement {
  const control = screen.getByLabelText(label);
  const field = control.closest('div.flex.flex-col');
  if (!field) throw new Error(`No field wrapper for ${String(label)}`);
  return field as HTMLElement;
}

describe('NotesSection', () => {
  beforeEach(() => {
    createNote.mockReset();
    createNote.mockResolvedValue(undefined);
  });

  it('reports a future date on the date field, not on the note text', async () => {
    renderWithProviders(<NotesSection patientId="p1" />);

    await userEvent.type(screen.getByLabelText(/New note/), 'Patient reports mild chest pain.');
    await userEvent.type(screen.getByLabelText('Recorded at'), '2099-01-01T09:00');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));

    const message = 'A note cannot be recorded in the future.';
    expect(within(fieldFor('Recorded at')).getByText(message)).toBeInTheDocument();
    expect(within(fieldFor(/New note/)).queryByText(message)).toBeNull();
    expect(screen.getByLabelText('Recorded at')).toHaveAttribute('aria-invalid', 'true');
    expect(createNote).not.toHaveBeenCalled();
  });

  it('keeps an empty-note error on the note text', async () => {
    renderWithProviders(<NotesSection patientId="p1" />);

    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));

    expect(within(fieldFor(/New note/)).getByText('A note cannot be empty.')).toBeInTheDocument();
    expect(createNote).not.toHaveBeenCalled();
  });

  it('puts a server-side field error on the field the API named', async () => {
    createNote.mockRejectedValue(
      new ApiError(422, {
        error: 'validation_error',
        message: 'The submitted data is invalid.',
        details: [{ field: 'recorded_at', message: 'A note cannot be recorded in the future' }],
      }),
    );

    renderWithProviders(<NotesSection patientId="p1" />);

    await userEvent.type(screen.getByLabelText(/New note/), 'Follow-up booked.');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));

    await waitFor(() => {
      expect(
        within(fieldFor('Recorded at')).getByText('A note cannot be recorded in the future'),
      ).toBeInTheDocument();
    });
  });

  it('falls back to a form-level message when the failure names no field', async () => {
    createNote.mockRejectedValue(new Error('Could not reach the server.'));

    renderWithProviders(<NotesSection patientId="p1" />);

    await userEvent.type(screen.getByLabelText(/New note/), 'Follow-up booked.');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));

    await waitFor(() => {
      expect(screen.getByText('Could not reach the server.')).toBeInTheDocument();
    });
    expect(within(fieldFor('Recorded at')).queryByRole('alert')).toBeNull();
  });
});
