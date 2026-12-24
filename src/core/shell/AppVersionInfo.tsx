import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock3, Info, RefreshCw, Sparkles, X } from 'lucide-react';
import packageInfo from '../../../package.json';

interface ReleaseNotes {
  version?: string;
  title?: string;
  notes?: string[];
}

type UpdateState = 'checking' | 'current' | 'available' | 'offline' | 'unknown';

const compareVersions = (left: string, right: string): number => {
  const a = left.replace(/^v/i, '').split('.').map((part) => Number.parseInt(part, 10) || 0);
  const b = right.replace(/^v/i, '').split('.').map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0 ? 1 : -1;
  }
  return 0;
};

export const AppVersionInfo: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [releaseNotes, setReleaseNotes] = useState<ReleaseNotes | null>(null);
  const [status, setStatus] = useState<UpdateState>('checking');

  const checkVersion = useCallback(async () => {
    if (!navigator.onLine) {
      setStatus('offline');
      return;
    }

    setStatus('checking');
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}release-notes.json?check=${Date.now()}`,
        { cache: 'no-store' }
      );
      if (!response.ok) throw new Error('Release information unavailable');

      const data = (await response.json()) as ReleaseNotes;
      setReleaseNotes(data);
      setStatus(
        data.version && compareVersions(data.version, packageInfo.version) > 0
          ? 'available'
          : 'current'
      );
    } catch {
      setStatus('unknown');
    }
  }, []);

  useEffect(() => {
    void checkVersion();
    window.addEventListener('online', checkVersion);
    window.addEventListener('focus', checkVersion);
    return () => {
      window.removeEventListener('online', checkVersion);
      window.removeEventListener('focus', checkVersion);
    };
  }, [checkVersion]);

  const statusText =
    status === 'available'
      ? 'نسخه جدید'
      : status === 'checking'
        ? 'در حال بررسی'
        : status === 'offline'
          ? 'آفلاین'
          : status === 'unknown'
            ? 'وضعیت نامشخص'
            : 'به‌روز';

  return (
    <>
      <div className="mt-6 border-t border-slate-200/80 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-right transition hover:bg-slate-100 dark:hover:bg-slate-800/70"
          aria-label="نمایش نسخه و تغییرات معلم‌یار"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              نسخه {packageInfo.version}
            </span>
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              status === 'available'
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {statusText}
          </span>
        </button>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-version-title"
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="app-version-title" className="text-sm font-black">درباره و به‌روزرسانی معلم‌یار</h2>
                  <p className="mt-0.5 text-xs text-slate-500">نسخه نصب‌شده: {packageInfo.version}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">وضعیت نسخه</span>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  status === 'available'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-white text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}>
                  {status === 'available' ? 'به‌روزرسانی جدید موجود است' : statusText}
                </span>
              </div>
              {releaseNotes?.version && (
                <p className="mt-2 text-xs text-slate-500">
                  آخرین نسخه اعلام‌شده: <bdi dir="ltr" className="font-bold">{releaseNotes.version}</bdi>
                </p>
              )}
              {status === 'available' && (
                <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                  نسخه جدید شناسایی شده است. پس از آماده‌شدن فایل‌های برنامه، اعلان نصب و راه‌اندازی مجدد نمایش داده می‌شود.
                </p>
              )}
              {status === 'offline' && (
                <p className="mt-2 text-xs text-slate-500">برای بررسی آخرین نسخه، اتصال اینترنت لازم است.</p>
              )}
            </div>

            <div className="mt-4">
              <h3 className="flex items-center gap-2 text-xs font-extrabold">
                <Clock3 className="h-4 w-4 text-blue-500" />
                تغییرات آخرین نسخه
              </h3>
              {releaseNotes?.title && (
                <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">{releaseNotes.title}</p>
              )}
              {releaseNotes?.notes?.length ? (
                <ul className="mt-2 space-y-2">
                  {releaseNotes.notes.map((note, index) => (
                    <li key={index} className="flex items-start gap-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {status === 'unknown'
                    ? 'اطلاعات تغییرات در حال حاضر در دسترس نیست.'
                    : 'هنوز توضیحی برای تغییرات این نسخه ثبت نشده است.'}
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => void checkVersion()}
                disabled={status === 'checking'}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${status === 'checking' ? 'animate-spin' : ''}`} />
                بررسی دوباره
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                بستن
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
};
