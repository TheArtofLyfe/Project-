import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PatientForm } from '@/features/patients/components/PatientForm';
import { ApiError } from '@/lib/api-client';
import { buildPatient, renderWithProviders } from '@/test/utils';

function renderForm(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  const onCancel = vi.fn();
  renderWithProviders(
    <PatientForm
      submitLabel="Create patient"
      submitting={false}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />,
  );
  return { onSubmit, onCancel };
}

describe('PatientForm', () => {
  it('blocks submission and reports which required fields are missing', async () => {
    const { onSubmit } = renderForm();

    await userEvent.click(screen.getByRole('button', { name: 'Create patient' }));

    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Last name is required')).toBeInTheDocument();
    expect(screen.getByText('Date of birth is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an invalid email address', async () => {
    const { onSubmit } = renderForm();

    await userEvent.type(screen.getByLabelText(/First name/), 'Ada');
    await userEvent.type(screen.getByLabelText(/Last name/), 'Lovelace');
    await userEvent.type(screen.getByLabelText(/Date of birth/), '1985-12-10');
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Create patient' }));

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a date of birth in the future', async () => {
    const { onSubmit } = renderForm();

    await userEvent.type(screen.getByLabelText(/First name/), 'Ada');
    await userEvent.type(screen.getByLabelText(/Last name/), 'Lovelace');
    await userEvent.type(screen.getByLabelText(/Date of birth/), '2999-01-01');
    await userEvent.click(screen.getByRole('button', { name: 'Create patient' }));

    expect(await screen.findByText('Date of birth cannot be in the future')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a normalised payload, splitting comma-separated tags', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    renderForm(onSubmit);

    await userEvent.type(screen.getByLabelText(/First name/), 'Ada');
    await userEvent.type(screen.getByLabelText(/Last name/), 'Lovelace');
    await userEvent.type(screen.getByLabelText(/Date of birth/), '1985-12-10');
    await userEvent.type(screen.getByLabelText('Conditions'), 'Asthma, Asthma , Eczema');
    await userEvent.click(screen.getByRole('button', { name: 'Create patient' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      first_name: 'Ada',
      last_name: 'Lovelace',
      date_of_birth: '1985-12-10',
      conditions: ['Asthma', 'Eczema'],
      status: 'active',
      blood_type: 'unknown',
    });
  });

  it('maps a server validation error onto the matching field', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError(422, {
        error: 'validation_error',
        message: 'The submitted data is invalid.',
        details: [{ field: 'date_of_birth', message: 'Date of birth cannot be in the future' }],
      }),
    );
    renderForm(onSubmit);

    await userEvent.type(screen.getByLabelText(/First name/), 'Ada');
    await userEvent.type(screen.getByLabelText(/Last name/), 'Lovelace');
    // A date the client-side schema accepts, so the message can only be the server's.
    await userEvent.type(screen.getByLabelText(/Date of birth/), '1985-12-10');
    await userEvent.click(screen.getByRole('button', { name: 'Create patient' }));

    expect(await screen.findByText('Date of birth cannot be in the future')).toBeInTheDocument();
    expect(
      screen.getByText('Please correct the highlighted fields and try again.'),
    ).toBeInTheDocument();
  });

  it('surfaces a network failure without losing the entered values', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Could not reach the server.'));
    renderForm(onSubmit);

    await userEvent.type(screen.getByLabelText(/First name/), 'Ada');
    await userEvent.type(screen.getByLabelText(/Last name/), 'Lovelace');
    await userEvent.type(screen.getByLabelText(/Date of birth/), '1985-12-10');
    await userEvent.click(screen.getByRole('button', { name: 'Create patient' }));

    expect(await screen.findByText('Could not reach the server.')).toBeInTheDocument();
    expect(screen.getByLabelText(/First name/)).toHaveValue('Ada');
  });

  it('pre-fills the form when editing an existing patient', () => {
    renderWithProviders(
      <PatientForm
        patient={buildPatient({ first_name: 'Mei', last_name: 'Chen', blood_type: 'O-' })}
        submitLabel="Save changes"
        submitting={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/First name/)).toHaveValue('Mei');
    expect(screen.getByLabelText(/Last name/)).toHaveValue('Chen');
    expect(screen.getByLabelText('Blood type')).toHaveValue('O-');
    expect(screen.getByLabelText('Conditions')).toHaveValue('Type 2 diabetes, Hypertension');
  });
});
