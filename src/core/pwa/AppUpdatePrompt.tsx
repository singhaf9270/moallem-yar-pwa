import React, { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { CheckCircle2, Download, RefreshCw, Sparkles, WifiOff, X } from 'lucide-react';
import packageInfo from '../../../package.json';

interface ReleaseNotes {
  version?: string;
  title?: string;
  notes?: string[];
}

export const AppUpdatePrompt: React.FC = () => {
  const registrationRef = useRef<ServiceWorkerRegistration>();
  const [dismissed, setDismissed] = useState(false);
  const [releaseNotes, setReleaseNotes] = useState<ReleaseNotes | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW: (_swUrl, registration) => {
      if (registration) registrationRef.current = registration;
    }
  });

  // Check periodically and whenever the device comes back online.
  useEffect(() => {
    const checkForUpdate = () => {
      if (navigator.onLine) {
        void registrationRef.current?.update().catch(() => undefined);
      }
    };

    const intervalId = window.setInterval(checkForUpdate, 60 * 60 * 1000);
    window.addEventListener('online', checkForUpdate);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('online', checkForUpdate);
    };
  }, []);

  // The release notes are fetched from the deployed site, not from the app cache.
  useEffect(() => {
    if (!needRefresh || !navigator.onLine) return;

    const controller = new AbortController();
    const url = `${import.meta.env.BASE_URL}release-notes.json?check=${Date.now()}`;

    fetch(url, { cache: 'no-store', signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Release notes unavailable');
        return response.json() as Promise<ReleaseNotes>;
      })
      .then(setReleaseNotes)
      .catch(() => setReleaseNotes(null));

    return () => controller.abort();
  }, [needRefresh]);

  useEffect(() => {
    if (needRefresh) setDismissed(false);
  }, [needRefresh]);

  if (!needRefresh || dismissed) return null;

  const handleUpdate = async () => {
    if (!navigator.onLine || isUpdating) return;
    setIsUpdating(true);
    try {
      await updateServiceWorker(true);
    } catch {
      setIsUpdating(false);
    }
  };

  return (
    <section
      role="dialog"
      aria-live="polite"
      aria-label="به‌روزرسانی معلم‌یار"
      className="fixed inset-x-3 bottom-20 z-[70] mx-auto max-w-lg rounded-2xl border border-blue-200 bg-white p-4 shadow-2xl shadow-slate-900/15 dark:border-blue-900 dark:bg-slate-900 md:bottom-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-300">
          <Sparkles className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                نسخه جدید معلم‌یار آماده است
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {releaseNotes?.title || 'به‌روزرسانی تازه‌ای برای معلم‌یار منتشر شده است.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="بعداً یادآوری کن"
              title="بعداً"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {releaseNotes?.notes && releaseNotes.notes.length > 0 && (
            <ul className="mt-3 space-y-1.5 text-xs leading-5 text-slate-600 dark:text-slate-300">
              {releaseNotes.notes.map((note, index) => (
                <li key={index} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              نسخه نصب‌شده: {packageInfo.version}
              {releaseNotes?.version ? ` · نسخه جدید: ${releaseNotes.version}` : ''}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDismissed(true)}
                className="rounded-xl px-3 py-2 text-xs font-bold text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                بعداً
              </button>
              <button
                type="button"
                onClick={handleUpdate}
                disabled={!navigator.onLine || isUpdating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isUpdating ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : navigator.onLine ? (
                  <Download className="h-3.5 w-3.5" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" />
                )}
                {isUpdating ? 'در حال به‌روزرسانی...' : navigator.onLine ? 'دریافت و نصب' : 'اتصال اینترنت لازم است'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
