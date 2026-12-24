import React, { Suspense } from 'react';
import {
  ExternalLink,
  Home,
  Laptop,
  MonitorPlay,
  School,
  ShieldAlert,
  Sparkles,
  Users,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULES } from '../../registry';
import { Card, JalaliDateBar } from '../../sdk/ui/Primitives';
import { ModuleIcon } from '../../sdk/ui/IconMap';
import { toPersianDigits } from '../../sdk/jalali';
import { openPresenterWindow } from '../presenter/presenterChannel';
import { exportBackupFile } from '../backup/backupService';
import { seedDemoClass } from '../db/database';
import { BirthdayWidget } from '../birthdays/BirthdayWidget';
import type { WorkContext } from '../types/core';

const CONTEXTS: { id: WorkContext; label: string; desc: string; icon: React.ReactNode }[] = [
  { id: 'in-class', label: 'کلاس حضوری', desc: 'سرعت عمل با یک دست', icon: <School className="h-4 w-4" /> },
  { id: 'home', label: 'خانه و آماده‌سازی', desc: 'نمره، تحلیل و کارنامه', icon: <Home className="h-4 w-4" /> },
  { id: 'virtual', label: 'کلاس مجازی', desc: 'پنجره ارائه و وایت‌برد', icon: <Laptop className="h-4 w-4" /> },
];

export const DashboardPage: React.FC = () => {
  const {
    classes,
    activeClass,
    activeClassId,
    activeStudents,
    setActiveClassId,
    workContext,
    setWorkContext,
    enabledModuleIds,
    pinnedModuleIds,
    changesSinceBackup,
    navigate,
    notify,
  } = useApp();

  const activeModules = MODULES.filter((m) => enabledModuleIds.includes(m.id));
  const recommendedModules = activeModules.filter(
    (m) => m.contexts.includes(workContext) || pinnedModuleIds.includes(m.id)
  );
  const widgetModules = activeModules.filter((m) => m.dashboardWidget);

  const handleQuickBackup = async () => {
    const res = await exportBackupFile(true);
    notify(
      res === 'shared'
        ? 'پشتیبان ارسال شد.'
        : 'فایل پشتیبان دانلود شد. آن را در پیام‌های ذخیره شده نگهداری کنید.',
      'success'
    );
  };

  const handleSeedDemo = async () => {
    const id = await seedDemoClass();
    setActiveClassId(id);
    notify('کلاس نمونه آماده شد! حالا می‌توانید تمام ابزارها را تست کنید.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">میز کار امروز</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            حالت کاری خود را انتخاب کنید تا ابزارهای مرتبط در دسترس‌تر شوند.
          </p>
        </div>
        <JalaliDateBar />
      </div>

      {/* ویجت یادآوری تولد (فقط در صورت وجود تولد امروز یا ۷ روز آینده نمایش داده می‌شود) */}
      <BirthdayWidget />

      {changesSinceBackup >= 25 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2 font-bold">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            <span>
              {toPersianDigits(changesSinceBackup)} تغییر جدید ثبت کرده‌اید. پیشنهاد می‌شود یک نسخه پشتیبان بگیرید.
            </span>
          </div>
          <button
            type="button"
            onClick={handleQuickBackup}
            className="rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-700"
          >
            پشتیبان‌گیری سریع
          </button>
        </div>
      )}

      {/* انتخاب‌گر حالت کاری */}
      <div className="grid grid-cols-3 gap-2">
        {CONTEXTS.map((ctx) => {
          const active = workContext === ctx.id;
          return (
            <button
              key={ctx.id}
              type="button"
              onClick={() => setWorkContext(ctx.id)}
              className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-right transition ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold sm:text-sm">
                {ctx.icon}
                <span>{ctx.label}</span>
              </div>
              <span
                className={`hidden text-[11px] sm:block ${
                  active ? 'text-blue-100' : 'text-slate-400'
                }`}
              >
                {ctx.desc}
              </span>
            </button>
          );
        })}
      </div>

      {/* کارت وضعیت کلاس فعال */}
      {activeClass ? (
        <Card className="relative overflow-hidden border-0 bg-gradient-to-l from-slate-900 via-slate-800 to-blue-950 p-5 text-white">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold">
                <Users className="h-3.5 w-3.5 text-sky-300" />
                کلاس فعال • {toPersianDigits(activeStudents.length)} دانش‌آموز
              </div>
              <h2 className="text-lg font-black">{activeClass.name}</h2>
              <p className="mt-0.5 text-xs text-slate-300">
                {activeClass.gradeLevel} • ارزشیابی{' '}
                {activeClass.gradingMode === 'descriptive' ? 'توصیفی' : 'عددی (۰ تا ۲۰)'}
                {activeClass.scheduleText ? ` • ${activeClass.scheduleText}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {workContext === 'virtual' && (
                <button
                  type="button"
                  onClick={() => openPresenterWindow()}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-600"
                >
                  <MonitorPlay className="h-4 w-4" />
                  باز کردن پنجره ارائه امن
                </button>
              )}
              {activeClass.virtualRoomUrl && (
                <a
                  href={activeClass.virtualRoomUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25"
                >
                  <ExternalLink className="h-4 w-4" />
                  ورود به اتاق کلاس مجازی
                </a>
              )}
              <button
                type="button"
                onClick={() => navigate('/classes')}
                className="rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                مدیریت دانش‌آموزان
              </button>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="flex flex-col items-center justify-between gap-4 border-dashed border-blue-300 bg-blue-50/40 p-6 text-center dark:border-blue-800 dark:bg-blue-950/20 sm:flex-row sm:text-right">
          <div>
            <h2 className="flex items-center justify-center gap-2 text-base font-extrabold sm:justify-start">
              <Sparkles className="h-5 w-5 text-blue-600" />
              خوش آمدید به معلم‌یار!
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              همه داده‌ها به صورت کاملاً آفلاین روی دستگاه شما ذخیره می‌شوند. برای شروع، اولین کلاس خود را بسازید یا کلاس نمونه را ببینید.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => navigate('/classes')}
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              ساخت کلاس
            </button>
            <button
              type="button"
              onClick={handleSeedDemo}
              className="rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300"
            >
              کلاس نمونه
            </button>
          </div>
        </Card>
      )}

      {/* ویجت‌های تزریقی ماژول‌های فعال */}
      {activeClassId && widgetModules.length > 0 && (
        <div className="space-y-3">
          {widgetModules.map((mod) => {
            const WidgetComp = mod.dashboardWidget!;
            return (
              <Suspense key={mod.id} fallback={null}>
                <WidgetComp classId={activeClassId} />
              </Suspense>
            );
          })}
        </div>
      )}

      {/* شبکه ابزارهای پیشنهادی همین محیط */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
            ابزارهای آماده برای{' '}
            {workContext === 'in-class'
              ? 'کلاس حضوری'
              : workContext === 'virtual'
              ? 'کلاس مجازی'
              : 'کار در خانه'}
          </h3>
          <button
            type="button"
            onClick={() => navigate('/tools')}
            className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
          >
            همه ابزارها ({toPersianDigits(activeModules.length)})
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recommendedModules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => navigate(`/tools/${mod.id}`)}
              className="group flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${mod.gradient} text-white shadow-sm`}
              >
                <ModuleIcon name={mod.icon} className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-extrabold text-slate-800 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                    {mod.name}
                  </span>
                  {mod.supportsPresenter && (
                    <span className="shrink-0 rounded-md bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-600 dark:bg-violet-950/60 dark:text-violet-300">
                      ارائه زنده
                    </span>
                  )}
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {mod.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {classes.length > 1 && (
        <Card className="space-y-2">
          <div className="text-xs font-bold text-slate-500">تعویض سریع کلاس:</div>
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveClassId(c.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  c.id === activeClass?.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
