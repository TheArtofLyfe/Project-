import '@testing-library/jest-dom/vitest';

import { vi } from 'vitest';

// jsdom implements neither matchMedia nor scrollTo, both of which the app uses.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
});

window.scrollTo = vi.fn();

if (!window.crypto?.randomUUID) {
  Object.defineProperty(window, 'crypto', {
    value: { ...window.crypto, randomUUID: () => Math.random().toString(36).slice(2) },
  });
}
