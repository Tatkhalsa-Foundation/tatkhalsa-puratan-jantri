import {Download, Smartphone} from 'lucide-react';
import React, {Suspense, useState} from 'react';
import type {LanguageMode} from '../data/types';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {lazyWithRetry} from '../utils/lazyWithRetry';

const PWAInstallGuideModal = lazyWithRetry(() =>
  import('./PWAInstallGuideModal').then((m) => ({default: m.PWAInstallGuideModal})),
);

interface PWAInstallButtonProps {
  lang: LanguageMode;
  variant?: 'header' | 'footer' | 'inline';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'inline',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const isPa = lang === 'pa';

  // Automatically hide whenever running in standalone / installed PWA mode
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClassName =
    variant === 'header'
      ? 'inline-flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] px-2 sm:px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-heading)] hover:bg-[var(--bg-hover)] hover:border-[var(--accent-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]'
      : variant === 'footer'
        ? 'inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-heading)] hover:bg-[var(--bg-hover)] hover:text-[var(--accent-primary-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        : 'inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-[var(--text-heading)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-hover)] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  const label = isPa ? 'ਐਪ ਇੰਸਟਾਲ ਕਰੋ' : 'Install App';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={label}
        title={label}
        data-testid={`pwa-install-btn-${variant}`}
        className={buttonClassName}
      >
        {variant === 'header' ? (
          <Smartphone className="w-4 h-4 text-[var(--accent-primary-text)] shrink-0" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5 text-[var(--accent-primary-text)] shrink-0" aria-hidden="true" />
        )}
        <span className={variant === 'header' ? 'hidden sm:inline' : ''}>{label}</span>
      </button>

      {showGuide && (
        <Suspense fallback={null}>
          <PWAInstallGuideModal
            isPa={isPa}
            isIOS={isIOS}
            onClose={() => setShowGuide(false)}
          />
        </Suspense>
      )}
    </>
  );
};
