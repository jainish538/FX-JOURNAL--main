import React from 'react';
import { ShieldAlert, RefreshCw, Copy, ChevronDown, ChevronUp } from 'lucide-react';

// Lazy import Sentry so it doesn't break if package isn't installed in dev
let sentryCapture: ((e: Error, ctx?: any) => void) | null = null;
if (import.meta.env.PROD) {
  import('@sentry/react').then((Sentry) => {
    sentryCapture = (error, ctx) => Sentry.captureException(error, { extra: ctx });
  }).catch(() => {
    // Sentry not configured – fail silently
  });
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  showStack: boolean;
  copied: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, showStack: false, copied: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[FX Journal] Fatal crash caught by ErrorBoundary:', error, errorInfo);
    this.setState({ errorInfo });
    // Report to Sentry in production
    if (sentryCapture) {
      sentryCapture(error, { componentStack: errorInfo.componentStack });
    }
  }

  handleCopy = () => {
    const { error, errorInfo } = this.state;
    const text = `Error: ${error?.message}\n\nStack:\n${error?.stack}\n\nComponent Stack:\n${errorInfo?.componentStack}`;
    navigator.clipboard.writeText(text).then(() => {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2000);
    });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      const { error, errorInfo, showStack, copied } = this.state;

      return (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#080a0d] p-6 overflow-auto">
          {/* Animated background glow */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-red-900/10 rounded-full blur-3xl animate-pulse" />
          </div>

          <div className="relative z-10 max-w-lg w-full bg-[#0f1217] border border-red-500/20 rounded-3xl p-8 shadow-2xl shadow-red-900/20 space-y-6">
            {/* Icon + Title */}
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="relative">
                <div className="absolute inset-0 bg-red-500/20 rounded-2xl blur-xl animate-pulse" />
                <div className="relative w-16 h-16 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center justify-center">
                  <ShieldAlert className="w-8 h-8 text-red-400" />
                </div>
              </div>
              <div>
                <h1 className="text-xl font-black text-white tracking-tight">Something went wrong</h1>
                <p className="text-sm text-white/40 mt-1">
                  The app encountered a fatal error. Your data is safe — this was a display crash.
                </p>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div className="bg-red-950/30 border border-red-500/20 rounded-xl p-4">
                <p className="text-xs font-mono text-red-300 break-all leading-relaxed">
                  {error.message || 'Unknown error'}
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                id="error-boundary-reload"
                onClick={() => window.location.reload()}
                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-white text-black text-xs font-black uppercase tracking-widest rounded-xl hover:bg-white/90 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reload App
              </button>
              <button
                id="error-boundary-go-home"
                onClick={() => { window.location.href = '/'; }}
                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-white/5 border border-white/10 text-white/70 text-xs font-black uppercase tracking-widest rounded-xl hover:bg-white/10 transition-all"
              >
                Go to Home
              </button>
            </div>

            {/* Dev: Stack Trace Toggle */}
            <div className="border-t border-white/5 pt-4">
              <div className="flex items-center justify-between">
                <button
                  id="error-boundary-stack-toggle"
                  onClick={() => this.setState(s => ({ showStack: !s.showStack }))}
                  className="flex items-center gap-1.5 text-[10px] font-bold text-white/30 uppercase tracking-widest hover:text-white/60 transition-colors"
                >
                  {showStack ? <ChevronUp className="w-3 h-3"/> : <ChevronDown className="w-3 h-3"/>}
                  {showStack ? 'Hide' : 'Show'} Stack Trace
                </button>
                <button
                  id="error-boundary-copy"
                  onClick={this.handleCopy}
                  className="flex items-center gap-1.5 text-[10px] font-bold text-white/30 uppercase tracking-widest hover:text-white/60 transition-colors"
                >
                  <Copy className="w-3 h-3" />
                  {copied ? 'Copied!' : 'Copy Error'}
                </button>
              </div>

              {showStack && (
                <pre className="mt-3 p-4 bg-black/60 border border-white/5 rounded-xl text-[9px] text-red-400/80 overflow-auto max-h-48 font-mono leading-relaxed whitespace-pre-wrap break-all">
                  {error?.stack}
                  {errorInfo?.componentStack && (
                    `\n\n── Component Stack ──${errorInfo.componentStack}`
                  )}
                </pre>
              )}
            </div>
          </div>

          <p className="relative z-10 mt-6 text-[10px] text-white/20 text-center">
            FX Journal — Error logged automatically. If this persists, contact support.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}
