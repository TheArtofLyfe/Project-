import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
      <span className="bg-surface-muted flex size-12 items-center justify-center rounded-full">
        <Compass className="text-ink-muted size-5" aria-hidden />
      </span>
      <div>
        <p className="text-ink-muted text-sm font-medium">404</p>
        <h1 className="text-ink mt-1 text-xl font-semibold tracking-tight">Page not found</h1>
        <p className="text-ink-muted mt-2 text-sm">
          The page you asked for does not exist. It may have been moved or the link may be wrong.
        </p>
      </div>
      <div className="flex gap-2">
        <Button asChild>
          <Link to="/">Go to dashboard</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/patients">Browse patients</Link>
        </Button>
      </div>
    </div>
  );
}
