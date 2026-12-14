import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NAKSH AI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B1022] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#10172F] border border-[#263D78] rounded-xl p-8">
            <p className="text-xs font-mono uppercase tracking-wider text-[#F2BB58] mb-2">
              Recovery Notice
            </p>
            <h1 className="text-2xl font-semibold mb-3">
              Something interrupted your session
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm hover:bg-[#49D3F0] transition-colors cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
