import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

import { cn } from '@/lib/utils';
import { type ToastVariant, useToastStore } from '@/store/toast-store';

const ICONS: Record<ToastVariant, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const ACCENTS: Record<ToastVariant, string> = {
  success: 'text-status-active',
  error: 'text-status-critical',
  info: 'text-brand-600',
};

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((item) => {
        const Icon = ICONS[item.variant];
        return (
          <div
            key={item.id}
            role={item.variant === 'error' ? 'alert' : 'status'}
            className="rounded-card border-border-subtle bg-surface pointer-events-auto flex w-full max-w-sm items-start gap-3 border p-3 shadow-lg"
          >
            <Icon className={cn('mt-0.5 size-4 shrink-0', ACCENTS[item.variant])} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-ink text-sm font-medium">{item.title}</p>
              {item.description && (
                <p className="text-ink-muted mt-0.5 text-xs break-words">{item.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="text-ink-muted hover:bg-surface-muted hover:text-ink rounded p-1"
              aria-label="Dismiss notification"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
