import {AlertTriangle, CalendarDays, RotateCw} from 'lucide-react';
import React from 'react';
import type {LanguageMode} from '../data/types';

interface TabErrorBoundaryProps {
  lang: LanguageMode;
  resetKey: string;
  onReturnToJantri: () => void;
  children: React.ReactNode;
}

interface TabErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class TabErrorBoundary extends React.Component<
  TabErrorBoundaryProps,
  TabErrorBoundaryState
> {
  constructor(props: TabErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, errorMessage: ''};
  }

  static getDerivedStateFromError(error: unknown): TabErrorBoundaryState {
    const message = error instanceof Error ? error.message : String(error ?? '');
    return {hasError: true, errorMessage: message};
  }

  componentDidUpdate(prevProps: TabErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({hasError: false, errorMessage: ''});
    }
  }

  private handleReload = async (): Promise<void> => {
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Proceed with reload even if cache cleanup is unavailable
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isPa = this.props.lang === 'pa';
    return (
      <section
        role="alert"
        data-testid="tab-error-fallback"
        className="no-print min-h-[360px] flex flex-col items-center justify-center text-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-6 sm:p-10 space-y-4"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--accent-primary)]/30 bg-[var(--accent-primary-tint)] text-[var(--accent-primary-text)]">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h1 className="font-display text-2xl font-semibold text-[var(--text-heading)]">
            {isPa ? 'ਇਹ ਭਾਗ ਲੋਡ ਨਹੀਂ ਹੋ ਸਕਿਆ' : 'Unable to Load This View'}
          </h1>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            {isPa
              ? 'ਤਾਜ਼ਾ ਅਪਡੇਟ ਜਾਂ ਨੈੱਟਵਰਕ ਰੁਕਾਵਟ ਕਾਰਨ ਇਹ ਟੈਬ ਲੋਡ ਨਹੀਂ ਹੋ ਸਕੀ। ਤੁਸੀਂ ਸਿੱਧਾ ਮਹੀਨਾਵਾਰ ਜੰਤਰੀ ਕੈਲੰਡਰ ਖੋਲ੍ਹ ਸਕਦੇ ਹੋ ਜਾਂ ਪੰਨਾ ਰੀਲੋਡ ਕਰ ਸਕਦੇ ਹੋ।'
              : 'A cached file mismatch or temporary network interruption prevented this tab from loading. Open the default Jantri calendar or reload the page.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              this.setState({hasError: false, errorMessage: ''});
              this.props.onReturnToJantri();
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[var(--accent-navy)] text-[var(--accent-on-navy)] hover:bg-[var(--accent-navy-hover)] transition-colors cursor-pointer"
          >
            <CalendarDays className="w-4 h-4" aria-hidden="true" />
            <span>{isPa ? 'ਮੁੱਖ ਜੰਤਰੀ ਕੈਲੰਡਰ ਖੋਲ੍ਹੋ' : 'Open Jantri Calendar'}</span>
          </button>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-heading)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <RotateCw className="w-4 h-4 text-[var(--accent-primary-text)]" aria-hidden="true" />
            <span>{isPa ? 'ਪੰਨਾ ਰੀਲੋਡ ਕਰੋ' : 'Reload Page'}</span>
          </button>
        </div>
      </section>
    );
  }
}
