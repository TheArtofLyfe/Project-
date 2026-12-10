import { RefreshCw, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Chip } from '@/components/ui/StatusBadge';
import { usePatientSummary } from '@/features/notes/api';
import { formatDateTime } from '@/lib/format';

export function SummaryPanel({ patientId }: { patientId: string }) {
  const summaryQuery = usePatientSummary(patientId);

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="text-brand-600 size-4" aria-hidden />
            Patient summary
          </CardTitle>
          <p className="text-ink-muted mt-0.5 text-xs">Synthesised from the profile and notes</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void summaryQuery.refetch()}
          loading={summaryQuery.isFetching}
        >
          <RefreshCw className="size-3.5" aria-hidden />
          Regenerate
        </Button>
      </CardHeader>

      <CardContent className="pt-3">
        {summaryQuery.isPending ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : summaryQuery.isError ? (
          <ErrorState error={summaryQuery.error} onRetry={() => void summaryQuery.refetch()} />
        ) : summaryQuery.data ? (
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-ink-muted">Patient</dt>
                <dd className="text-ink mt-0.5 font-medium">{summaryQuery.data.full_name}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Age</dt>
                <dd className="text-ink mt-0.5 font-medium">{summaryQuery.data.age} years</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Blood type</dt>
                <dd className="text-ink mt-0.5 font-medium">
                  {summaryQuery.data.blood_type === 'unknown'
                    ? 'Unknown'
                    : summaryQuery.data.blood_type}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Notes used</dt>
                <dd className="text-ink mt-0.5 font-medium">{summaryQuery.data.note_count}</dd>
              </div>
            </dl>

            <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
              <div className="min-w-0">
                <p className="text-ink-muted text-xs">Conditions</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {summaryQuery.data.conditions.length === 0 ? (
                    <span className="text-ink-muted text-xs">None recorded</span>
                  ) : (
                    summaryQuery.data.conditions.map((condition) => (
                      <Chip key={condition}>{condition}</Chip>
                    ))
                  )}
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-ink-muted text-xs">Allergies</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {summaryQuery.data.allergies.length === 0 ? (
                    <span className="text-ink-muted text-xs">None recorded</span>
                  ) : (
                    summaryQuery.data.allergies.map((allergy) => (
                      <Chip key={allergy} className="bg-status-critical/10 text-status-critical">
                        {allergy}
                      </Chip>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="border-border-subtle bg-surface-muted/50 rounded-lg border p-4">
              {summaryQuery.data.narrative.split('\n\n').map((paragraph, index) => (
                <p key={index} className="text-ink text-sm leading-relaxed not-first:mt-3">
                  {paragraph}
                </p>
              ))}
            </div>

            <p className="text-ink-muted text-[11px]">
              Generated {formatDateTime(summaryQuery.data.generated_at)}
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
