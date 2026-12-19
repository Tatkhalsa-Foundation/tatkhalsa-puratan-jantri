import {Download, Share, Smartphone, X} from 'lucide-react';
import React, {useEffect} from 'react';

interface PWAInstallGuideModalProps {
  isPa: boolean;
  isIOS: boolean;
  onClose: () => void;
}

export const PWAInstallGuideModal: React.FC<PWAInstallGuideModalProps> = ({
  isPa,
  isIOS,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-backdrop)] backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="pwa-install-guide-modal"
        className="w-full max-w-sm rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-5 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone
              className="w-5 h-5 text-[var(--accent-primary-text)] shrink-0"
              aria-hidden="true"
            />
            <h2
              id="pwa-install-guide-title"
              className="font-display text-xl font-semibold text-[var(--text-heading)] leading-tight"
            >
              {isIOS
                ? isPa
                  ? 'iPhone / iPad ’ਤੇ ਐਪ ਇੰਸਟਾਲ ਕਰੋ'
                  : 'Install on iPhone or iPad'
                : isPa
                  ? 'ਤੱਤਖ਼ਾਲਸਾ ਪੁਰਾਤਨ ਜੰਤਰੀ ਐਪ ਇੰਸਟਾਲ ਕਰੋ'
                  : 'Install Tat Khalsa Puratan Jantri'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isPa ? 'ਬੰਦ ਕਰੋ' : 'Close install guide'}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-2.5 text-sm text-[var(--text-primary)] leading-relaxed">
            <li className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
              <span className="font-mono-tabular font-semibold text-[var(--accent-primary-text)]">
                1.
              </span>
              <span>
                {isPa ? (
                  <>
                    Safari ਦੇ ਹੇਠਾਂ <strong>Share (⎙)</strong> ਆਈਕਨ ’ਤੇ ਟੈਪ ਕਰੋ।
                  </>
                ) : (
                  <>
                    Tap the <strong>Share icon (⎙)</strong> at the bottom of Safari.
                  </>
                )}
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
              <span className="font-mono-tabular font-semibold text-[var(--accent-primary-text)]">
                2.
              </span>
              <span>
                {isPa ? (
                  <>
                    ਹੇਠਾਂ ਸਕ੍ਰੋਲ ਕਰੋ ਅਤੇ <strong>“Add to Home Screen”</strong> ’ਤੇ ਟੈਪ ਕਰੋ।
                  </>
                ) : (
                  <>
                    Tap <strong>“Add to Home Screen”</strong> to open Puratan Jantri offline anytime.
                  </>
                )}
              </span>
            </li>
          </ol>
        ) : (
          <div className="space-y-3 text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3 space-y-1">
              <p className="font-semibold text-[var(--text-heading)] flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-[var(--accent-primary-text)]" aria-hidden="true" />
                <span>{isPa ? 'Android / Chrome / Edge:' : 'Android / Chrome / Edge:'}</span>
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {isPa
                  ? 'ਬ੍ਰਾਊਜ਼ਰ ਮੀਨੂ (⋮) ਜਾਂ ਐਡਰੈੱਸ ਬਾਰ ਵਿੱਚ “Install App” / “Add to Home screen” ਚੁਣੋ।'
                  : 'Open the browser menu (⋮) or click the Install icon in the address bar and choose “Install App”.'}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3 space-y-1">
              <p className="font-semibold text-[var(--text-heading)] flex items-center gap-1.5">
                <Share className="w-3.5 h-3.5 text-[var(--accent-primary-text)]" aria-hidden="true" />
                <span>{isPa ? 'iPhone / iPad (Safari):' : 'iPhone / iPad (Safari):'}</span>
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {isPa
                  ? 'Safari ਦੇ ਹੇਠਾਂ Share ਆਈਕਨ (⎙) ’ਤੇ ਟੈਪ ਕਰੋ → “Add to Home Screen” ਚੁਣੋ।'
                  : 'Tap the Share icon (⎙) at the bottom of Safari → Tap “Add to Home Screen”.'}
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] rounded-lg bg-[var(--accent-navy)] text-[var(--accent-on-navy)] text-sm font-medium hover:bg-[var(--accent-navy-hover)] transition-colors cursor-pointer"
        >
          {isPa ? 'ਸਮਝ ਗਿਆ' : 'Got it'}
        </button>
      </div>
    </div>
  );
};
