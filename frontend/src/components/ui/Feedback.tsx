import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { errorMessage, errorTitle } from '@/lib/errors';
import { cn } from '@/lib/utils';

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label}>
      <Loader2 className={cn('text-ink-muted size-5 animate-spin', className)} aria-hidden />
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('bg-surface-muted animate-pulse rounded-md', className)} aria-hidden />;
}

export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Inbox,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: typeof Inbox;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="bg-surface-muted flex size-11 items-center justify-center rounded-full">
        <Icon className="text-ink-muted size-5" aria-hidden />
      </span>
      <div>
        <p className="text-ink text-sm font-medium">{title}</p>
        {description && <p className="text-ink-muted mt-1 max-w-sm text-xs">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Turns any thrown error into a readable message plus an optional retry. */
export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-card border-status-critical/30 bg-status-critical/5 flex flex-col items-start gap-3 border p-4',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="text-status-critical mt-0.5 size-4 shrink-0" aria-hidden />
        <div>
          <p className="text-ink text-sm font-medium">{errorTitle(error)}</p>
          <p className="text-ink-muted mt-0.5 text-xs">{errorMessage(error)}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="size-3.5" aria-hidden />
          Try again
        </Button>
      )}
    </div>
  );
}
