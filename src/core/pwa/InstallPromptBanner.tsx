import React, { useEffect, useState } from 'react';
import { Download, ShieldCheck, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallPromptBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem('my_install_dismissed') === '1'
  );

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isStandalone) return;

    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    if (isIos) {
      setShowIosGuide(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  if (dismissed || (!deferredPrompt && !showIosGuide)) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem('my_install_dismissed', '1');
  };

  return (
    <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/90 p-3.5 text-xs text-blue-900 dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-100">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
        <div className="space-y-1">
          <div className="font-extrabold">نصب روی صفحه اصلی برای حفظ دائمی اطلاعات و اجرای آفلاین</div>
          {deferredPrompt ? (
            <p className="leading-5 opacity-90">
              با نصب نسخه وب‌اپلیکیشن (PWA)، معلم‌یار بدون اینترنت اجرا می‌شود و حافظه آن در برابر پاک‌شدن محافظت می‌گردد.
            </p>
          ) : (
            <p className="leading-5 opacity-90">
              در آیفون (Safari) دکمه <strong>Share</strong> پایین صفحه و سپس{' '}
              <strong>Add to Home Screen</strong> را بزنید تا سافاری اطلاعات شما را پس از ۷ روز پاک نکند.
            </p>
          )}
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              نصب معلم‌یار روی دستگاه
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        className="rounded-lg p-1 text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/50"
        title="بستن"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
