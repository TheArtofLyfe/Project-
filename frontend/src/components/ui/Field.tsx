import * as LabelPrimitive from '@radix-ui/react-label';
import { forwardRef } from 'react';

import { cn } from '@/lib/utils';

const CONTROL_CLASSES =
  'w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink ' +
  'placeholder:text-ink-muted/70 transition-colors ' +
  'focus:border-brand-500 focus:outline-none disabled:opacity-60 ' +
  'aria-[invalid=true]:border-status-critical';

export const Label = LabelPrimitive.Root;

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Label + control + error/hint.
 *
 * The label wraps its control, which associates the two without every call site
 * having to thread an id through `react-hook-form`'s `register()` spread.
 */
export function Field({ label, error, hint, required, className, children }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label className="flex flex-col gap-1.5">
        <span className="text-ink-muted text-xs font-medium">
          {label}
          {required && (
            <span className="text-status-critical ml-0.5" aria-hidden>
              *
            </span>
          )}
        </span>
        {children}
      </Label>
      {error ? (
        <p role="alert" className="text-status-critical text-xs">
          {error}
        </p>
      ) : hint ? (
        <p className="text-ink-muted/80 text-xs">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(CONTROL_CLASSES, className)} {...props} />;
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(CONTROL_CLASSES, 'min-h-24 resize-y', className)}
      {...props}
    />
  );
});

export const NativeSelect = forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function NativeSelect({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(CONTROL_CLASSES, 'pr-8', className)} {...props}>
      {children}
    </select>
  );
});
