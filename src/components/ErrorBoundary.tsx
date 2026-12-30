import React from 'react';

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
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected interruption occurred while rendering this page.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application boundary caught error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#161412] text-[#1F1B18] dark:text-[#EFEAE2] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-3xl border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#221E1A] book-cover-shadow p-10 text-center">
            <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-3">
              Magical Love
            </p>
            <h1 className="font-editorial text-2xl mb-3">A quiet pause on this page</h1>
            <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-6 leading-relaxed">
              Something interrupted the reading room. Please reload to continue reading.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-luxury px-7 py-2.5 rounded-full text-sm bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] cursor-pointer"
            >
              Return to Library
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
