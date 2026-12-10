import { Menu, Monitor, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { type Theme, useUiStore } from '@/store/ui-store';

const THEME_OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light theme', icon: Sun },
  { value: 'dark', label: 'Dark theme', icon: Moon },
  { value: 'system', label: 'Match system theme', icon: Monitor },
];

function ThemeToggle() {
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className="border-border-subtle bg-surface flex items-center gap-0.5 rounded-lg border p-0.5"
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          title={label}
          onClick={() => setTheme(value)}
          className={cn(
            'flex size-7 items-center justify-center rounded-md transition-colors',
            theme === value
              ? 'bg-brand-50 text-brand-700'
              : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
          )}
        >
          <Icon className="size-3.5" aria-hidden />
        </button>
      ))}
    </div>
  );
}

export function Header() {
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  return (
    <header className="border-border-subtle bg-surface/85 sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 backdrop-blur-sm sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={toggleSidebar}
        aria-label="Open navigation"
      >
        <Menu className="size-5" aria-hidden />
      </Button>

      <Link to="/" className="text-ink text-sm font-semibold lg:hidden">
        Northside Clinic
      </Link>

      <div className="ml-auto flex items-center gap-3">
        <ThemeToggle />
        <span className="hidden items-center gap-2 sm:flex">
          <span className="bg-brand-100 text-brand-700 flex size-8 items-center justify-center rounded-full text-xs font-semibold">
            AW
          </span>
          <span className="text-xs leading-tight">
            <span className="text-ink block font-medium">Dr. A. Whitfield</span>
            <span className="text-ink-muted block">Attending physician</span>
          </span>
        </span>
      </div>
    </header>
  );
}
