import { useEffect, useState } from 'react';

/**
 * Debounce a rapidly changing value (search input) so the typed value stays
 * instant in the UI while the network request waits for the user to pause.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
