import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PatientTable } from '@/features/patients/components/PatientTable';
import { buildPatient, renderWithProviders } from '@/test/utils';

const baseProps = {
  loading: false,
  sortBy: 'name' as const,
  sortOrder: 'asc' as const,
  onSortChange: vi.fn(),
  hasFilters: false,
  onClearFilters: vi.fn(),
};

describe('PatientTable', () => {
  it('renders a row per patient with name, age and status', () => {
    const patients = [
      buildPatient({ full_name: 'Amara Okafor', age: 67, status: 'active' }),
      buildPatient({ full_name: 'Jonas Lindqvist', age: 79, status: 'critical' }),
    ];

    renderWithProviders(<PatientTable {...baseProps} patients={patients} />);

    expect(screen.getByText('Amara Okafor')).toBeInTheDocument();
    expect(screen.getByText('Jonas Lindqvist')).toBeInTheDocument();
    expect(screen.getAllByText('Active').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Critical').length).toBeGreaterThan(0);
  });

  it('links each row to the patient detail route', () => {
    const patient = buildPatient({ full_name: 'Mei Chen' });
    renderWithProviders(<PatientTable {...baseProps} patients={[patient]} />);

    expect(screen.getByRole('link', { name: /Mei Chen/ })).toHaveAttribute(
      'href',
      `/patients/${patient.id}`,
    );
  });

  it('reports the active sort column to assistive technology', () => {
    renderWithProviders(
      <PatientTable {...baseProps} patients={[buildPatient()]} sortBy="age" sortOrder="desc" />,
    );

    expect(screen.getByRole('button', { name: /Age/ })).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByRole('button', { name: /Patient/ })).toHaveAttribute('aria-sort', 'none');
  });

  it('asks for a new sort field when a header is clicked', async () => {
    const onSortChange = vi.fn();
    renderWithProviders(
      <PatientTable {...baseProps} patients={[buildPatient()]} onSortChange={onSortChange} />,
    );

    await userEvent.click(screen.getByRole('button', { name: /Last visit/ }));

    expect(onSortChange).toHaveBeenCalledWith('last_visit');
  });

  it('offers to clear the filters when a filtered search returns nothing', async () => {
    const onClearFilters = vi.fn();
    renderWithProviders(
      <PatientTable {...baseProps} patients={[]} hasFilters onClearFilters={onClearFilters} />,
    );

    expect(screen.getByText('No patients match these filters')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClearFilters).toHaveBeenCalled();
  });

  it('invites the first patient when the register is empty', () => {
    renderWithProviders(<PatientTable {...baseProps} patients={[]} />);

    expect(screen.getByText('No patients yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add patient' })).toHaveAttribute(
      'href',
      '/patients/new',
    );
  });

  it('shows skeleton rows while the first page is loading', () => {
    const { container } = renderWithProviders(
      <PatientTable {...baseProps} patients={[]} loading />,
    );

    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  // The column headers disappear below `md`, so these two controls are the only
  // way to sort on a phone.
  it('changes the sort field from the narrow-screen control', async () => {
    const onSortChange = vi.fn();
    renderWithProviders(
      <PatientTable {...baseProps} patients={[buildPatient()]} onSortChange={onSortChange} />,
    );

    const field = screen.getByLabelText('Sort by');
    expect(field).toHaveValue('name');

    await userEvent.selectOptions(field, 'last_visit');

    expect(onSortChange).toHaveBeenCalledWith('last_visit');
  });

  it('flips the sort direction from the narrow-screen control', async () => {
    const onSortChange = vi.fn();
    renderWithProviders(
      <PatientTable
        {...baseProps}
        patients={[buildPatient()]}
        sortBy="age"
        onSortChange={onSortChange}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Sort descending' }));

    expect(onSortChange).toHaveBeenCalledWith('age');
  });
});
