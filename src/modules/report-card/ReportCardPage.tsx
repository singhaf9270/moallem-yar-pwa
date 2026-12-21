import React, { useEffect, useRef, useState } from 'react';
import { Award, Download, FileSpreadsheet, ImageDown, Medal } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { MODULES } from '../../registry';
import type { StudentSummaryMetric } from '../../core/types/module';
import { Card, NoClassEmptyState } from '../../sdk/ui/Primitives';
import { formatJalaliFull, toPersianDigits, todayJalali } from '../../sdk/jalali';
import { exportElementToPng, exportToExcel } from '../../sdk/export';

const CERT_THEMES = [
  {
    id: 'gold',
    label: 'طلایی کلاسیک',
    outer: 'from-amber-500 via-yellow-500 to-amber-600',
    badge: 'bg-amber-100 text-amber-800',
    accent: 'text-amber-700',
  },
  {
    id: 'teal',
    label: 'فیروزه‌ای مدرن',
    outer: 'from-teal-600 via-cyan-600 to-blue-700',
    badge: 'bg-teal-100 text-teal-800',
    accent: 'text-teal-700',
  },
  {
    id: 'royal',
    label: 'یاقوتی ویژه',
    outer: 'from-indigo-600 via-violet-600 to-rose-600',
    badge: 'bg-violet-100 text-violet-800',
    accent: 'text-violet-700',
  },
] as const;

export const ReportCardPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, enabledModuleIds, notify } = useApp();
  const [subTab, setSubTab] = useState<'report' | 'certificate'>('report');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [teacherComment, setTeacherComment] = useState(
    'تلاش و مشارکت خوبی در کلاس داشته است. با مرور منظم تمرین‌ها پیشرفت بیشتری خواهد داشت.'
  );
  const [metrics, setMetrics] = useState<
    { moduleName: string; items: StudentSummaryMetric[] }[]
  >([]);

  // تنظیمات تقدیرنامه‌ساز فوری
  const [certTitle, setCertTitle] = useState('دانش‌آموز برتر هفته');
  const [certReason, setCertReason] = useState(
    'به پاس تلاش مستمر، اخلاق نیکو، نظم و مشارکت فعال در فعالیت‌های کلاسی'
  );
  const [teacherName, setTeacherName] = useState('دبیر کلاس');
  const [certThemeId, setCertThemeId] = useState<'gold' | 'teal' | 'royal'>('gold');

  const cardRef = useRef<HTMLDivElement | null>(null);
  const certRef = useRef<HTMLDivElement | null>(null);

  const currentStudent =
    activeStudents.find((s) => s.id === selectedStudentId) ?? activeStudents[0];

  useEffect(() => {
    let cancelled = false;
    async function loadSummary() {
      if (!currentStudent || !activeClassId) {
        setMetrics([]);
        return;
      }
      const activeMods = MODULES.filter(
        (m) => enabledModuleIds.includes(m.id) && typeof m.getStudentSummary === 'function'
      );
      const gathered: { moduleName: string; items: StudentSummaryMetric[] }[] = [];
      for (const mod of activeMods) {
        try {
          const items = await mod.getStudentSummary!(currentStudent.id, activeClassId);
          if (items.length > 0) {
            gathered.push({ moduleName: mod.shortName, items });
          }
        } catch {
          // ignore
        }
      }
      if (!cancelled) setMetrics(gathered);
    }
    loadSummary();
    return () => {
      cancelled = true;
    };
  }, [currentStudent?.id, activeClassId, enabledModuleIds]);

  if (!activeClass) return <NoClassEmptyState />;

  const handleDownloadCard = async (share: boolean) => {
    if (!cardRef.current || !currentStudent) return;
    const res = await exportElementToPng(
      cardRef.current,
      `کارنامه-${currentStudent.fullName}.png`,
      share
    );
    notify(
      res === 'shared'
        ? 'کارنامه تصویری آماده ارسال شد.'
        : 'کارنامه تصویری با کیفیت بالا ذخیره شد.',
      'success'
    );
  };

  const handleDownloadCert = async (share: boolean) => {
    if (!certRef.current || !currentStudent) return;
    const res = await exportElementToPng(
      certRef.current,
      `تقدیرنامه-${currentStudent.fullName}.png`,
      share
    );
    notify(
      res === 'shared'
        ? 'تقدیرنامه آماده ارسال در گروه کلاس شد.'
        : 'تقدیرنامه تصویری ذخیره شد.',
      'success'
    );
  };

  const handleFullClassExcel = async () => {
    const activeMods = MODULES.filter(
      (m) => enabledModuleIds.includes(m.id) && typeof m.getStudentSummary === 'function'
    );
    const rows: Record<string, string | number>[] = [];

    for (let i = 0; i < activeStudents.length; i++) {
      const stu = activeStudents[i];
      const row: Record<string, string | number> = {
        ردیف: i + 1,
        'نام دانش‌آموز': stu.fullName,
        یادداشت: stu.notes ?? '',
      };
      for (const mod of activeMods) {
        const items = await mod.getStudentSummary!(stu.id, activeClassId);
        for (const it of items) {
          row[`${mod.shortName} - ${it.label}`] = it.value;
        }
      }
      rows.push(row);
    }

    exportToExcel([{ name: 'گزارش جامع کلاس', rows }], `گزارش-جامع-${activeClass.name}`);
    notify('فایل اکسل جامع کل کلاس دانلود شد.', 'success');
  };

  const activeTheme = CERT_THEMES.find((t) => t.id === certThemeId) ?? CERT_THEMES[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Award className="h-5 w-5 text-rose-600" />
            کارنامه‌ساز، تقدیرنامه و اکسل جامع
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            تولید کارت گزارش والدین، تقدیرنامه تشویقی (PNG) و اکسل جامع کل کلاس
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSubTab('report')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                subTab === 'report' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              کارنامه تصویری
            </button>
            <button
              type="button"
              onClick={() => setSubTab('certificate')}
              className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                subTab === 'certificate'
                  ? 'bg-amber-500 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Medal className="h-3.5 w-3.5" />
              تقدیرنامه‌ساز
            </button>
          </div>

          <button
            type="button"
            onClick={handleFullClassExcel}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" />
            اکسل جامع
          </button>
        </div>
      </div>

      {activeStudents.length === 0 ? (
        <Card className="py-8 text-center text-sm text-slate-500">
          ابتدا دانش‌آموزان کلاس را ثبت کنید.
        </Card>
      ) : subTab === 'report' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-5">
            <div>
              <label className="mb-1.5 block text-xs font-bold">انتخاب دانش‌آموز</label>
              <select
                value={currentStudent?.id ?? ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-800"
              >
                {activeStudents.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    {toPersianDigits(idx + 1)}. {s.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold">
                توضیح و توصیه معلم برای والدین
              </label>
              <textarea
                rows={4}
                value={teacherComment}
                onChange={(e) => setTeacherComment(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => handleDownloadCard(true)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                <ImageDown className="h-4 w-4" />
                ارسال کارنامه برای والدین
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCard(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700"
              >
                <Download className="h-4 w-4" />
                دانلود PNG
              </button>
            </div>
          </Card>

          <div className="lg:col-span-7">
            <div
              ref={cardRef}
              className="overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-lg"
            >
              <div className="bg-gradient-to-l from-blue-600 via-indigo-600 to-teal-600 p-6 text-white">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs opacity-85">گزارش وضعیت تحصیلی و انضباطی</div>
                    <h2 className="mt-1 text-2xl font-black">{currentStudent?.fullName}</h2>
                    <div className="mt-1 text-xs opacity-90">
                      {activeClass.name} • {activeClass.gradeLevel}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
                    {formatJalaliFull(todayJalali())}
                  </div>
                </div>
              </div>

              <div className="space-y-4 p-6">
                {metrics.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                    هنوز داده‌ای در حضوروغیاب، نمره یا تکالیف برای این دانش‌آموز ثبت نشده است.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {metrics.flatMap((group) =>
                      group.items.map((item, idx) => (
                        <div
                          key={`${group.moduleName}-${idx}`}
                          className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5"
                        >
                          <div className="text-[11px] font-semibold text-slate-500">
                            {group.moduleName} • {item.label}
                          </div>
                          <div
                            className={`mt-1 text-lg font-black ${
                              item.tone === 'good'
                                ? 'text-emerald-600'
                                : item.tone === 'warn'
                                ? 'text-amber-600'
                                : item.tone === 'bad'
                                ? 'text-rose-600'
                                : 'text-slate-800'
                            }`}
                          >
                            {item.value}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {teacherComment.trim() && (
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
                    <div className="mb-1 text-xs font-extrabold text-indigo-700">
                      توصیه و نظر معلم
                    </div>
                    <p className="text-sm leading-7 text-slate-700">{teacherComment}</p>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                  <span>تهیه‌شده به‌صورت کاملاً آفلاین</span>
                  <span className="font-bold text-slate-500">معلم‌یار</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* تب تقدیرنامه‌ساز فوری (PNG) */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="space-y-3.5 lg:col-span-5">
            <div>
              <label className="mb-1 block text-xs font-bold">انتخاب دانش‌آموز برتر</label>
              <select
                value={currentStudent?.id ?? ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              >
                {activeStudents.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    {toPersianDigits(idx + 1)}. {s.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">عنوان لوح تقدیر</label>
              <input
                type="text"
                value={certTitle}
                onChange={(e) => setCertTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">متن تقدیر</label>
              <textarea
                rows={3}
                value={certReason}
                onChange={(e) => setCertReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">نام و امضای معلم</label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold">قالب رنگی</label>
              <div className="flex gap-2">
                {CERT_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCertThemeId(t.id)}
                    className={`flex-1 rounded-xl border py-2 text-xs font-bold ${
                      certThemeId === t.id
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                        : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDownloadCert(true)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-600"
              >
                <ImageDown className="h-4 w-4" />
                ارسال تقدیرنامه
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCert(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold dark:border-slate-700"
              >
                <Download className="h-4 w-4" />
                دانلود
              </button>
            </div>
          </Card>

          <div className="lg:col-span-7">
            <div
              ref={certRef}
              className={`rounded-3xl bg-gradient-to-br ${activeTheme.outer} p-3 shadow-xl`}
            >
              <div className="rounded-2xl border-4 border-double border-amber-200/70 bg-white p-8 text-center text-slate-900">
                <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-extrabold tracking-wide shadow-sm">
                  <span className={`rounded-full px-3 py-1 ${activeTheme.badge}`}>
                    🏆 لوح تقدیر و تشویق
                  </span>
                </div>

                <h2 className={`text-2xl font-black ${activeTheme.accent}`}>{certTitle}</h2>

                <div className="my-5 space-y-1">
                  <div className="text-xs text-slate-500">اهدا می‌شود به دانش‌آموز عزیز و کوشا</div>
                  <div className="text-3xl font-black text-slate-900">
                    {currentStudent?.fullName}
                  </div>
                  <div className="text-xs font-semibold text-slate-500">{activeClass.name}</div>
                </div>

                <p className="mx-auto max-w-md text-sm leading-8 text-slate-700">{certReason}</p>

                <div className="mt-8 flex items-end justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <div className="text-right">
                    <div>تاریخ صدور:</div>
                    <div className="font-bold text-slate-700">
                      {formatJalaliFull(todayJalali())}
                    </div>
                  </div>
                  <div className="text-left">
                    <div>با آرزوی موفقیت روزافزون</div>
                    <div className="font-extrabold text-slate-800">{teacherName}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportCardPage;
