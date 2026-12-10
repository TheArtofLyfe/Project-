import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import type { Patient } from '@/types/api';

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
      mutations: { retry: false },
    },
  });
}

export function renderWithProviders(
  ui: ReactElement,
  { route = '/', ...options }: RenderOptions & { route?: string } = {},
) {
  const queryClient = createTestQueryClient();

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
      </QueryClientProvider>
    );
  }

  return { queryClient, ...render(ui, { wrapper: Wrapper, ...options }) };
}

export function buildPatient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: crypto.randomUUID(),
    first_name: 'Amara',
    last_name: 'Okafor',
    full_name: 'Amara Okafor',
    age: 67,
    date_of_birth: '1958-03-14',
    email: 'amara.okafor@example.com',
    phone: '+1 (555) 123-4567',
    address_line1: '12 Oak St',
    city: 'Springfield',
    state: 'CA',
    postal_code: '90210',
    blood_type: 'O+',
    status: 'active',
    allergies: ['Penicillin'],
    conditions: ['Type 2 diabetes', 'Hypertension'],
    last_visit_at: '2025-11-20T10:30:00Z',
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-11-20T10:30:00Z',
    ...overrides,
  };
}
