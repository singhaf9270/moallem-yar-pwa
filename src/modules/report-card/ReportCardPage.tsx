import React, { useEffect, useRef, useState } from 'react';
import { Award, Download, FileSpreadsheet, ImageDown } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { MODULES } from '../../registry';
import type { StudentSummaryMetric } from '../../core/types/module';
import { Card, NoClassEmptyState } from '../../sdk/ui/Primitives';
import { formatJalaliFull, toPersianDigits, todayJalali } from '../../sdk/jalali';
import { exportElementToPng, exportToExcel } from '../../sdk/export';

export const ReportCardPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, enabledModuleIds, notify } = useApp();
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [teacherComment, setTeacherComment] = useState(
    'تلاش و مشارکت خوبی در کلاس داشته است. با مرور منظم تمرین‌ها پیشرفت بیشتری خواهد داشت.'
  );
  const [metrics, setMetrics] = useState<
    { moduleName: string; items: StudentSummaryMetric[] }[]
  >([]);
  const cardRef = useRef<HTMLDivElement | null>(null);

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Award className="h-5 w-5 text-rose-600" />
            کارنامه‌ساز تصویری و گزارش جامع
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            اطلاعات تمام ماژول‌های فعال (حضور، نمره، تکالیف و هر ماژول آینده) را خودکار تجمیع می‌کند.
          </p>
        </div>

        <button
          type="button"
          onClick={handleFullClassExcel}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
        >
          <FileSpreadsheet className="h-4 w-4" />
          اکسل جامع کل کلاس
        </button>
      </div>

      {activeStudents.length === 0 ? (
        <Card className="py-8 text-center text-sm text-slate-500">
          ابتدا دانش‌آموزان کلاس را ثبت کنید.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* انتخاب دانش‌آموز و نظر معلم */}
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

          {/* کارت بصری کارنامه (تبدیل‌شونده به PNG) */}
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
      )}
    </div>
  );
};

export default ReportCardPage;
