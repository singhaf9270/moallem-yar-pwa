import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Home,
  CalendarDays,
  MonitorPlay,
  Moon,
  Search,
  Settings,
  Sun,
  Users,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { openPresenterWindow } from '../presenter/presenterChannel';
import { CommandPalette } from './CommandPalette';
import { InstallPromptBanner } from '../pwa/InstallPromptBanner';
import { AppVersionInfo } from './AppVersionInfo';

const NAV_ITEMS = [
  { path: '/', label: 'امروز', icon: Home },
  { path: '/calendar', label: 'تقویم', icon: CalendarDays },
  { path: '/classes', label: 'کلاس‌ها', icon: Users },
  { path: '/tools', label: 'ابزارها', icon: Wrench },
  { path: '/settings', label: 'تنظیمات', icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    classes,
    activeClassId,
    setActiveClassId,
    privacyShield,
    togglePrivacyShield,
    theme,
    toggleTheme,
    currentPath,
    navigate,
    toasts,
  } = useApp();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const isActiveNav = (path: string) => {
    if (path === '/') return currentPath === '/' || currentPath === '';
    if (path === '/tools') return currentPath.startsWith('/tools');
    return currentPath.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* نوار بالای ثابت */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
          {/* لوگو و انتخاب‌گر سریع کلاس */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex shrink-0 items-center gap-2"
            >
              <img src="./favicon.svg" alt="معلم‌یار" className="h-8 w-8 rounded-xl shadow-sm" />
              <span className="hidden text-base font-black tracking-tight sm:inline">معلم‌یار</span>
            </button>

            {classes.length > 0 && (
              <select
                value={activeClassId}
                onChange={(e) => setActiveClassId(e.target.value)}
                aria-label="انتخاب کلاس فعال"
                className="max-w-[165px] truncate rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 sm:max-w-[230px]"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* ابزارهای هدر */}
          <div className="flex items-center gap-1.5">
            {isOffline && (
              <span
                className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                title="در حال کار به‌صورت کاملاً آفلاین"
              >
                <WifiOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">آفلاین</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 sm:flex"
              title="جستجوی سریع (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5" />
              <span>جستجو...</span>
              <kbd className="rounded bg-white px-1 text-[10px] dark:bg-slate-900">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={togglePrivacyShield}
              className={`rounded-xl p-2 transition ${
                privacyShield
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
              title="سپر حریم خصوصی — مخفی‌سازی آنی نمرات و شماره‌ها (Alt+P)"
            >
              {privacyShield ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => openPresenterWindow()}
              className="hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:inline-flex"
              title="پنجره ارائه امن برای اسکرین‌شیر در کلاس مجازی"
            >
              <MonitorPlay className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              title="تغییر حالت شب و روز"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* چیدمان بدنه (سایدبار دسکتاپ + محتوای اصلی) */}
      <div className="mx-auto flex max-w-6xl gap-5 px-3 py-4 sm:px-5 sm:py-6">
        <aside className="hidden w-52 shrink-0 md:block">
          <nav className="sticky top-20 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActiveNav(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* فاصله پایین کافی برای عدم تداخل با نوار ناوبری موبایل */}
        <main className="min-w-0 flex-1 pb-24 md:pb-8">
          <InstallPromptBanner />
          {children}
          <AppVersionInfo />
        </main>
      </div>

      {/* نوار ناوبری پایین موبایل (با رعایت safe-area-inset-bottom) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActiveNav(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* اعلان‌های شناور (Toasts) */}
      <div className="pointer-events-none fixed bottom-20 left-4 right-4 z-50 flex flex-col items-center gap-2 md:bottom-6 md:items-end">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-lg ${
              t.tone === 'success'
                ? 'bg-emerald-600'
                : t.tone === 'warn'
                ? 'bg-amber-600'
                : t.tone === 'error'
                ? 'bg-rose-600'
                : 'bg-slate-900 dark:bg-slate-700'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
};
