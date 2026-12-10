import { Activity, LayoutDashboard, UserPlus, Users } from 'lucide-react';
import { NavLink } from 'react-router-dom';

import { cn } from '@/lib/utils';
import { useUiStore } from '@/store/ui-store';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/patients', label: 'Patients', icon: Users, end: false },
  { to: '/patients/new', label: 'Add patient', icon: UserPlus, end: true },
] as const;

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-1 p-3">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-brand-50 text-brand-700'
                : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
            )
          }
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <div className="border-border-subtle flex items-center gap-2.5 border-b px-5 py-4">
      <span className="bg-brand-600 flex size-8 items-center justify-center rounded-lg text-white">
        <Activity className="size-4" aria-hidden />
      </span>
      <div className="leading-tight">
        <p className="text-ink text-sm font-semibold">Northside Clinic</p>
        <p className="text-ink-muted text-[11px]">Patient management</p>
      </div>
    </div>
  );
}

export function Sidebar() {
  const open = useUiStore((state) => state.sidebarOpen);
  const setOpen = useUiStore((state) => state.setSidebarOpen);

  return (
    <>
      {/* Desktop: always visible. */}
      <aside className="border-border-subtle bg-surface hidden w-60 shrink-0 border-r lg:block">
        <div className="sticky top-0">
          <Brand />
          <NavItems />
        </div>
      </aside>

      {/* Mobile: slide-over drawer. */}
      <div
        className={cn(
          'fixed inset-0 z-40 lg:hidden',
          open ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        aria-hidden={!open}
      >
        <button
          type="button"
          tabIndex={open ? 0 : -1}
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
          className={cn(
            'absolute inset-0 bg-black/40 transition-opacity',
            open ? 'opacity-100' : 'opacity-0',
          )}
        />
        <aside
          className={cn(
            'border-border-subtle bg-surface absolute inset-y-0 left-0 w-64 border-r transition-transform duration-200',
            open ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <Brand />
          <NavItems onNavigate={() => setOpen(false)} />
        </aside>
      </div>
    </>
  );
}
