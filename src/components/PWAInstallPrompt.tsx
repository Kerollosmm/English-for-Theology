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
        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#1E3A8A]/25 bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:border-[#60A5FA]/30 dark:bg-[#1E3A8A]/25 dark:text-[#93C5FD] dark:hover:bg-[#1E3A8A]/40"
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
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E2E6EC] bg-white px-4 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#F3F4F6] dark:hover:bg-[#1C2536]"
        >
          <Share className="h-4 w-4 text-[#1E3A8A] dark:text-[#60A5FA]" aria-hidden="true" />
          <span>{dict.pwa.installIos}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
          >
            <div className="pb-safe w-full max-w-sm rounded-2xl border border-[#E2E6EC] bg-white p-6 text-start shadow-xl dark:border-[#232D3F] dark:bg-[#131A26]">
              <h3
                id="ios-install-title"
                className="font-display text-lg font-semibold text-[#111827] dark:text-[#F9FAFB]"
              >
                {dict.pwa.iosGuideTitle}
              </h3>
              <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm leading-relaxed text-[#4B5563] dark:text-[#9CA3AF]">
                <li>{dict.pwa.iosGuideStep1}</li>
                <li>{dict.pwa.iosGuideStep2}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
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
      className="fixed bottom-20 start-4 z-50 inline-flex items-center gap-2 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] px-3.5 py-2 text-xs font-medium text-[#92400E] shadow-md dark:border-[#FBBF24]/30 dark:bg-[#78350F] dark:text-[#FDE68A] md:bottom-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{dict.pwa.offlineBadge}</span>
    </div>
  );
}
