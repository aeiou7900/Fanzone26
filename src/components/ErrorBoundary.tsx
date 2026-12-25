import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(message);
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
      }
    } catch {
      // Keep original message
    }
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('FanZone26 ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#EF232A]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                Connection interrupted
              </h2>
            </div>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              FanZone26 encountered an unexpected error while syncing data. You can reload to restore
              your session.
            </p>
            <p className="text-xs font-mono text-rose-300/90 bg-[#09090B] border border-[#262730] rounded-lg p-3 break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#EF232A] text-white hover:bg-[#DC2626] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reload FanZone26
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
