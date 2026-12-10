import { cn } from '@/lib/utils';
import type { PatientStatus } from '@/types/api';

const STATUS_STYLES: Record<PatientStatus, string> = {
  active: 'bg-status-active/12 text-status-active',
  inactive: 'bg-status-inactive/15 text-status-inactive',
  critical: 'bg-status-critical/12 text-status-critical',
  discharged: 'bg-status-discharged/12 text-status-discharged',
};

const STATUS_LABELS: Record<PatientStatus, string> = {
  active: 'Active',
  inactive: 'Inactive',
  critical: 'Critical',
  discharged: 'Discharged',
};

export function StatusBadge({ status, className }: { status: PatientStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        STATUS_STYLES[status],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'bg-surface-muted text-ink-muted inline-flex items-center rounded-md px-2 py-0.5 text-xs',
        className,
      )}
    >
      {children}
    </span>
  );
}

export { STATUS_LABELS };
