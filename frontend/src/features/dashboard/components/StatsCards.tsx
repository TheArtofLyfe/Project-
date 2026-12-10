import { Activity, CalendarCheck, HeartPulse, Users } from 'lucide-react';

import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Feedback';
import type { PatientStats } from '@/types/api';

interface Tile {
  label: string;
  value: string;
  hint: string;
  icon: typeof Users;
  accent: string;
}

function buildTiles(stats: PatientStats): Tile[] {
  return [
    {
      label: 'Total patients',
      value: String(stats.total),
      hint: 'On the practice register',
      icon: Users,
      accent: 'text-brand-600',
    },
    {
      label: 'Active',
      value: String(stats.by_status.active ?? 0),
      hint: 'Currently under care',
      icon: Activity,
      accent: 'text-status-active',
    },
    {
      label: 'Critical',
      value: String(stats.by_status.critical ?? 0),
      hint: 'Need close monitoring',
      icon: HeartPulse,
      accent: 'text-status-critical',
    },
    {
      label: 'Seen in 30 days',
      value: String(stats.visits_last_30_days),
      hint:
        stats.average_age === null
          ? 'No visits recorded'
          : `Average age ${stats.average_age} years`,
      icon: CalendarCheck,
      accent: 'text-status-discharged',
    },
  ];
}

export function StatsCards({ stats, loading }: { stats?: PatientStats; loading: boolean }) {
  if (loading || !stats) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-7 w-16" />
            <Skeleton className="mt-3 h-2.5 w-32" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {buildTiles(stats).map(({ label, value, hint, icon: Icon, accent }) => (
        <Card key={label} className="p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-ink-muted text-xs font-medium">{label}</p>
            <Icon className={`size-4 ${accent}`} aria-hidden />
          </div>
          <p className="text-ink mt-2 text-2xl font-semibold tracking-tight">{value}</p>
          <p className="text-ink-muted mt-1 text-xs">{hint}</p>
        </Card>
      ))}
    </div>
  );
}
