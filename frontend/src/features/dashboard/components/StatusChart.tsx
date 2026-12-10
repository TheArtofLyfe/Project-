import { Link } from 'react-router-dom';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Feedback';
import { STATUS_LABELS } from '@/components/ui/StatusBadge';
import { PATIENT_STATUSES, type PatientStats, type PatientStatus } from '@/types/api';

const SIZE = 168;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const STATUS_COLOURS: Record<PatientStatus, string> = {
  active: 'var(--color-status-active)',
  inactive: 'var(--color-status-inactive)',
  critical: 'var(--color-status-critical)',
  discharged: 'var(--color-status-discharged)',
};

/**
 * Hand-rolled SVG donut. A charting library would have been a lot of bytes for
 * one ring, and the arcs pick up the theme because they are coloured with CSS
 * variables. The same numbers are repeated underneath as a list, which is what a
 * screen reader reads out.
 */
export function StatusChart({ stats, loading }: { stats?: PatientStats; loading: boolean }) {
  if (loading || !stats) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Patients by status</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-6">
          <Skeleton className="size-[168px] rounded-full" />
          <div className="flex-1 space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-3 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const total = stats.total;
  let offset = 0;

  const segments = PATIENT_STATUSES.map((status) => {
    const count = stats.by_status[status] ?? 0;
    const fraction = total === 0 ? 0 : count / total;
    const segment = {
      status,
      count,
      fraction,
      dash: fraction * CIRCUMFERENCE,
      offset,
    };
    offset += segment.dash;
    return segment;
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Patients by status</CardTitle>
          <p className="text-ink-muted mt-0.5 text-xs">Share of the register</p>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-6 pt-2 sm:flex-row sm:items-center">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="shrink-0 -rotate-90"
          role="img"
          aria-label={`Donut chart of ${total} patients by status`}
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--color-surface-muted)"
            strokeWidth={STROKE}
          />
          {segments.map(
            (segment) =>
              segment.count > 0 && (
                <circle
                  key={segment.status}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={RADIUS}
                  fill="none"
                  stroke={STATUS_COLOURS[segment.status]}
                  strokeWidth={STROKE}
                  strokeDasharray={`${segment.dash} ${CIRCUMFERENCE - segment.dash}`}
                  strokeDashoffset={-segment.offset}
                  strokeLinecap="butt"
                />
              ),
          )}
          <text
            x={SIZE / 2}
            y={SIZE / 2}
            textAnchor="middle"
            dominantBaseline="central"
            className="rotate-90 fill-[var(--color-ink)] text-xl font-semibold"
            style={{ transformOrigin: 'center' }}
          >
            {total}
          </text>
        </svg>

        <ul className="w-full space-y-2">
          {segments.map((segment) => (
            <li key={segment.status}>
              <Link
                to={`/patients?status=${segment.status}`}
                className="hover:bg-surface-muted flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: STATUS_COLOURS[segment.status] }}
                  aria-hidden
                />
                <span className="text-ink flex-1">{STATUS_LABELS[segment.status]}</span>
                <span className="text-ink-muted">
                  {segment.count}
                  <span className="ml-1.5 text-xs">({Math.round(segment.fraction * 100)}%)</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
