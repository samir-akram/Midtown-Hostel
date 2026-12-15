import React from 'react';
import { Button } from '../ui/button.tsx';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading this view.';
      if (this.state.message.includes('PERMISSION_DENIED') || this.state.message.includes('insufficient permissions')) {
        friendly = 'You do not have permission to view or update this record. Please sign in with an authorized account.';
      }
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-6 py-16">
          <div className="max-w-md w-full rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-8 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100">
              Unable to load view
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              {friendly}
            </p>
            <Button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
              }}
            >
              Try Again
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
