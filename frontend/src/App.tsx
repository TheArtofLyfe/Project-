import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

import { AppShell } from '@/components/layout/AppShell';
import { Spinner } from '@/components/ui/Feedback';
import { useThemeEffect } from '@/hooks/use-theme';

// Route-level code splitting: the dashboard shell loads first and each page
// arrives as its own chunk.
const DashboardPage = lazy(() => import('@/routes/DashboardPage'));
const PatientsPage = lazy(() => import('@/routes/PatientsPage'));
const PatientDetailPage = lazy(() => import('@/routes/PatientDetailPage'));
const PatientCreatePage = lazy(() => import('@/routes/PatientCreatePage'));
const PatientEditPage = lazy(() => import('@/routes/PatientEditPage'));
const NotFoundPage = lazy(() => import('@/routes/NotFoundPage'));

function RouteFallback() {
  return (
    <div className="flex min-h-60 items-center justify-center">
      <Spinner label="Loading page" />
    </div>
  );
}

export default function App() {
  useThemeEffect();

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route
          index
          element={
            <Suspense fallback={<RouteFallback />}>
              <DashboardPage />
            </Suspense>
          }
        />
        <Route
          path="patients"
          element={
            <Suspense fallback={<RouteFallback />}>
              <PatientsPage />
            </Suspense>
          }
        />
        <Route
          path="patients/new"
          element={
            <Suspense fallback={<RouteFallback />}>
              <PatientCreatePage />
            </Suspense>
          }
        />
        <Route
          path="patients/:patientId"
          element={
            <Suspense fallback={<RouteFallback />}>
              <PatientDetailPage />
            </Suspense>
          }
        />
        <Route
          path="patients/:patientId/edit"
          element={
            <Suspense fallback={<RouteFallback />}>
              <PatientEditPage />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <Suspense fallback={<RouteFallback />}>
              <NotFoundPage />
            </Suspense>
          }
        />
      </Route>
    </Routes>
  );
}
