import { useState } from 'react';
import { Download, Share, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { UiDictionary } from '../utils/i18n';

interface PWAInstallPromptProps {
  dict: UiDictionary;
}

export function PWAInstallButton({ dict }: PWAInstallPromptProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#9A6B1E]/30 bg-[#FFFDF9] px-4 py-2 text-xs font-semibold text-[#9A6B1E] transition-all duration-200 hover:border-[#9A6B1E]/60 hover:bg-[#F4EEE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-amber-400/25 dark:bg-[#15181E] dark:text-[#D4AF37] dark:hover:border-amber-400/50 dark:hover:bg-[#1C2029]"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>{dict.pwa.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E6DEC8] bg-[#FFFDF9] px-4 py-2 text-xs font-medium text-[#1C1917] transition-all duration-200 hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] dark:border-amber-500/15 dark:bg-[#15181E] dark:text-[#F5F3EF] dark:hover:bg-[#1C2029]"
        >
          <Share className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
          <span>{dict.pwa.installIos}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 backdrop-blur-xs sm:items-center"
          >
            <div className="pb-safe w-full max-w-sm rounded-2xl border border-[#E6DEC8] bg-[#FFFDF9] p-6 text-start shadow-xl dark:border-amber-500/20 dark:bg-[#15181E]">
              <h3
                id="ios-install-title"
                className="font-display text-lg font-semibold text-[#1C1917] dark:text-[#F5F3EF]"
              >
                {dict.pwa.iosGuideTitle}
              </h3>
              <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm leading-relaxed text-[#57534E] dark:text-[#9CA3AF]">
                <li>{dict.pwa.iosGuideStep1}</li>
                <li>{dict.pwa.iosGuideStep2}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#9A6B1E] px-4 py-2.5 text-sm font-semibold text-[#FFFDF9] transition-all duration-200 hover:bg-[#825816] dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2BF4C]"
              >
                {dict.pwa.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator({ dict }: PWAInstallPromptProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 start-4 z-50 inline-flex items-center gap-2 rounded-xl border border-[#9A6B1E]/35 bg-[#FFFDF9] px-3.5 py-2 text-xs font-medium text-[#7F1D1D] shadow-md dark:border-amber-400/30 dark:bg-[#15181E] dark:text-[#FBBF24] md:bottom-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{dict.pwa.offlineBadge}</span>
    </div>
  );
}
