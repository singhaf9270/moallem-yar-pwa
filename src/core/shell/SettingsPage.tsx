import React, { useEffect, useRef, useState } from 'react';
import {
  Database,
  Download,
  HardDrive,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULES } from '../../registry';
import { db, requestPersistentStorage } from '../db/database';
import {
  exportBackupFile,
  restoreBackup,
  validateBackupJson,
  type BackupEnvelope,
} from '../backup/backupService';
import { Card, Modal } from '../../sdk/ui/Primitives';
import { formatTimeAgoFa, toPersianDigits } from '../../sdk/jalali';
import { CreatorSupportSection } from './CreatorSupportSection';

export const SettingsPage: React.FC = () => {
  const {
    theme,
    toggleTheme,
    enabledModuleIds,
    toggleModuleEnabled,
    lastBackupAt,
    changesSinceBackup,
    notify,
  } = useApp();

  const [storageInfo, setStorageInfo] = useState({ persisted: false, usageMB: 0, quotaMB: 0 });
  const [pendingBackup, setPendingBackup] = useState<BackupEnvelope | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    requestPersistentStorage().then(setStorageInfo);
  }, []);

  const handleBackup = async (share: boolean) => {
    const res = await exportBackupFile(share);
    notify(
      res === 'shared' ? 'پشتیبان ارسال شد.' : 'فایل پشتیبان (.json) دانلود شد.',
      'success'
    );
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const env = validateBackupJson(text);
      setPendingBackup(env);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در خواندن فایل پشتیبان', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const applyRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    const res = await restoreBackup(pendingBackup, mode);
    setPendingBackup(null);
    notify(
      mode === 'merge'
        ? `ادغام هوشمند انجام شد (${toPersianDigits(res.addedOrUpdated)} رکورد جدید/به‌روزرسانی شد).`
        : 'بازگردانی کامل با موفقیت انجام شد.',
      'success'
    );
  };

  const handleResetAll = async () => {
    if (!confirm('آیا مطمئن هستید؟ تمامی کلاس‌ها، دانش‌آموزان و نمرات پاک خواهند شد!')) return;
    await Promise.all([
      db.classes.clear(),
      db.students.clear(),
      db.moduleRecords.clear(),
      db.moduleSettings.clear(),
      db.appSettings.clear(),
    ]);
    notify('تمامی داده‌های محلی پاک شدند.', 'warn');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-extrabold">
          <Settings className="h-5 w-5 text-slate-600 dark:text-slate-300" />
          تنظیمات، امنیت داده و ماژول‌ها
        </h1>
        <p className="text-xs text-slate-500">
          پشتیبان‌گیری، همگام‌سازی بین گوشی و لپ‌تاپ و فعال/غیرفعال‌سازی ابزارها
        </p>
      </div>

      {/* وضعیت قفل حافظه آفلاین */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <HardDrive className="h-4 w-4 text-emerald-600" />
            وضعیت ذخیره‌سازی آفلاین (IndexedDB)
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              storageInfo.persisted
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {storageInfo.persisted ? 'حافظه قفل و محافظت‌شده' : 'حالت عادی مرورگر'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <div className="text-slate-500">فضای مصرف‌شده</div>
            <div className="mt-1 text-sm font-extrabold">
              {toPersianDigits(storageInfo.usageMB)} مگابایت
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <div className="text-slate-500">آخرین پشتیبان‌گیری</div>
            <div className="mt-1 text-sm font-extrabold">{formatTimeAgoFa(lastBackupAt)}</div>
          </div>
          <div className="col-span-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70 sm:col-span-1">
            <div className="text-slate-500">تغییرات از آخرین پشتیبان</div>
            <div className="mt-1 text-sm font-extrabold">
              {toPersianDigits(changesSinceBackup)} مورد
            </div>
          </div>
        </div>
      </Card>

      {/* پشتیبان‌گیری و همگام‌سازی بین گوشی و لپ‌تاپ */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Database className="h-4 w-4 text-blue-600" />
          پشتیبان‌گیری و انتقال بین گوشی و لپ‌تاپ
        </div>
        <p className="text-xs leading-5 text-slate-500">
          فایل پشتیبان کل کلاس‌ها و تمام ماژول‌ها را یکجا ذخیره می‌کند. در دستگاه دوم می‌توانید گزینه{' '}
          <strong>ادغام هوشمند (Merge)</strong> را بزنید تا تغییرات جدید دو دستگاه بدون حذف هیچ رکوردی با هم ترکیب شوند.
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleBackup(true)}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" />
            پشتیبان‌گیری و ارسال (بله/تلگرام/فایل)
          </button>
          <button
            type="button"
            onClick={() => handleBackup(false)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700"
          >
            دانلود مستقیم فایل JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <Upload className="h-4 w-4" />
            بازیابی / ادغام هوشمند
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFilePick}
          />
        </div>
      </Card>

      {/* مدیریت ماژول‌ها */}
      <Card className="space-y-3">
        <div className="text-sm font-extrabold">
          مدیریت ماژول‌های نصب‌شده ({toPersianDigits(MODULES.length)} ابزار)
        </div>
        <p className="text-xs text-slate-500">
          ابزارهایی را که فعلاً استفاده نمی‌کنید غیرفعال کنید تا محیط برنامه کاملاً خلوت بماند (اطلاعات آن‌ها پاک نمی‌شود).
        </p>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {MODULES.map((mod) => {
            const enabled = enabledModuleIds.includes(mod.id);
            return (
              <div key={mod.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <div className="text-sm font-bold">{mod.name}</div>
                  <div className="text-[11px] text-slate-500">
                    نسخه {toPersianDigits(mod.version)} — {mod.description}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleModuleEnabled(mod.id)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                      enabled ? 'right-0.5' : 'right-5'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* ظاهر و منطقه خطر */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="flex items-center justify-between">
          <div>
            <div className="text-sm font-bold">پوسته ظاهری برنامه</div>
            <div className="text-xs text-slate-500">
              حالت فعلی: {theme === 'dark' ? 'تیره (مناسب شب)' : 'روشن (مناسب کلاس)'}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold dark:border-slate-700"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
            تغییر تم
          </button>
        </Card>

        <Card className="flex items-center justify-between border-rose-200/70 dark:border-rose-900/50">
          <div>
            <div className="text-sm font-bold text-rose-600">پاک‌سازی کامل حافظه</div>
            <div className="text-xs text-slate-500">حذف تمامی داده‌های محلی دستگاه</div>
          </div>
          <button
            type="button"
            onClick={handleResetAll}
            className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:bg-rose-950/50"
          >
            <Trash2 className="h-4 w-4" />
            حذف همه
          </button>
        </Card>
      </div>

      {/* بخش ارتباط با سازنده و حمایت مالی */}
      <Card>
        <CreatorSupportSection />
      </Card>

      {/* مودال تایید نوع بازیابی */}
      <Modal
        open={Boolean(pendingBackup)}
        onClose={() => setPendingBackup(null)}
        title="انتخاب روش بازیابی پشتیبان"
      >
        {pendingBackup && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div>
                تاریخ پشتیبان: <strong>{toPersianDigits(pendingBackup.exportedJalali)}</strong>
              </div>
              <div className="mt-1">
                شامل {toPersianDigits(pendingBackup.stats.classes)} کلاس،{' '}
                {toPersianDigits(pendingBackup.stats.students)} دانش‌آموز و{' '}
                {toPersianDigits(pendingBackup.stats.moduleRecords)} رکورد آموزشی
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => applyRestore('merge')}
                className="flex flex-col items-start gap-1 rounded-xl border border-emerald-500 bg-emerald-50 p-3 text-right hover:bg-emerald-100 dark:bg-emerald-950/40"
              >
                <span className="flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-300">
                  <RefreshCw className="h-4 w-4" />
                  ادغام هوشمند (پیشنهادی)
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  تغییرات جدیدتر گوشی و لپ‌تاپ را با هم ترکیب می‌کند بدون اینکه چیزی پاک شود.
                </span>
              </button>

              <button
                type="button"
                onClick={() => applyRestore('replace')}
                className="flex flex-col items-start gap-1 rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-right hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/30"
              >
                <span className="font-extrabold text-rose-700 dark:text-rose-300">
                  جایگزینی کامل
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  داده‌های فعلی پاک شده و دقیقاً فایل پشتیبان جایگزین می‌شود.
                </span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
