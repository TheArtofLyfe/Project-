import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'dark' | 'system';

interface UiState {
  theme: Theme;
  sidebarOpen: boolean;
  density: 'comfortable' | 'compact';
  setTheme: (theme: Theme) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setDensity: (density: 'comfortable' | 'compact') => void;
}

/**
 * Client-only UI preferences. Anything that came from the API belongs in React
 * Query, not here, so this store has no copy of server data to keep in sync.
 */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'system',
      sidebarOpen: false,
      density: 'comfortable',
      setTheme: (theme) => set({ theme }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      setDensity: (density) => set({ density }),
    }),
    {
      name: 'healthcare-ui',
      partialize: (state) => ({ theme: state.theme, density: state.density }),
    },
  ),
);
