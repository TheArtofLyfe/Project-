import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { StatsCards } from '@/features/dashboard/components/StatsCards';
import { StatusChart } from '@/features/dashboard/components/StatusChart';
import { usePatients, usePatientStats } from '@/features/patients/api';
import { PatientRow } from '@/features/patients/components/PatientRow';

export default function DashboardPage() {
  const statsQuery = usePatientStats();
  const recentQuery = usePatients({
    page: 1,
    page_size: 6,
    sort_by: 'last_visit',
    sort_order: 'desc',
  });

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <header>
        <h1 className="text-ink text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-ink-muted mt-1 text-sm">
          A snapshot of the practice register and the most recent visits.
        </p>
      </header>

      {statsQuery.isError ? (
        <ErrorState error={statsQuery.error} onRetry={() => void statsQuery.refetch()} />
      ) : (
        <StatsCards stats={statsQuery.data} loading={statsQuery.isPending} />
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <StatusChart stats={statsQuery.data} loading={statsQuery.isPending} />

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Recent visits</CardTitle>
              <p className="text-ink-muted mt-0.5 text-xs">Patients seen most recently</p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/patients?sort_by=last_visit&sort_order=desc">
                View all
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-0 pt-3 pb-0">
            {recentQuery.isPending ? (
              <div className="space-y-3 px-5 pb-5" aria-busy="true">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-11 w-full" />
                ))}
              </div>
            ) : recentQuery.isError ? (
              <div className="p-5">
                <ErrorState error={recentQuery.error} onRetry={() => void recentQuery.refetch()} />
              </div>
            ) : recentQuery.data && recentQuery.data.items.length > 0 ? (
              <div className="border-border-subtle border-t">
                {recentQuery.data.items.map((patient) => (
                  <PatientRow key={patient.id} patient={patient} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No patients yet"
                description="Add a patient to see activity here."
                action={
                  <Button size="sm" asChild>
                    <Link to="/patients/new">Add patient</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
