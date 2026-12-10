import { Component, type ErrorInfo, type ReactNode } from 'react';

import { Button } from '@/components/ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Last-resort boundary: a render error in one route must not blank the whole app.
 * Data-fetching errors are handled locally by each query's error state.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled render error', error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-ink text-lg font-semibold">This page stopped working</h1>
        <p className="text-ink-muted max-w-md text-sm">{error.message}</p>
        <Button onClick={() => window.location.reload()}>Reload the dashboard</Button>
      </div>
    );
  }
}
