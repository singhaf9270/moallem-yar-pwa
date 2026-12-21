import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Download,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { useModuleRecords } from '../../sdk/useModuleStore';
import { Card, NoClassEmptyState, PrivacyValue } from '../../sdk/ui/Primitives';
import { toPersianDigits } from '../../sdk/jalali';
import { exportToExcel } from '../../sdk/export';
import { computeClassAnalytics } from './analyticsHelpers';
import { SparklineSvg } from './SparklineSvg';

export const AnalyticsPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, notify } = useApp();
  const [dropLowest, setDropLowest] = useState(false);
  const [bonusPointsPer3, setBonusPointsPer3] = useState(0.5);
  const [curveAdd, setCurveAdd] = useState(0);
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  const gradeRecords = useModuleRecords('gradebook', activeClassId);
  const attendanceRecords = useModuleRecords('attendance', activeClassId);
  const homeworkRecords = useModuleRecords('lesson-planner', activeClassId);

  const { rows, classAverage } = useMemo(
    () =>
      computeClassAnalytics(activeStudents, gradeRecords, attendanceRecords, homeworkRecords, {
        dropLowest,
        bonusPerPoint: 0,
        bonusPointsPer3,
        curveAdd,
      }),
    [
      activeStudents,
      gradeRecords,
      attendanceRecords,
      homeworkRecords,
      dropLowest,
      bonusPointsPer3,
      curveAdd,
    ]
  );

  if (!activeClass) return <NoClassEmptyState />;

  const alertRows = rows.filter((r) => r.alerts.length > 0);
  const displayedRows = onlyAlerts ? alertRows : rows;

  const handleExportCalculated = () => {
    const excelRows = rows.map((r, i) => ({
      ردیف: i + 1,
      'نام دانش‌آموز': r.student.fullName,
      'میانگین واقعی': r.average ?? '',
      'نمره نهایی با فرمول/ارفاق': r.simulatedFinal ?? '',
      'مثبت/منفی': r.bonusSum,
      غیبت: r.absentCount,
      'تکلیف ناقص': r.missingHwCount,
      هشدارها: r.alerts.join(' | '),
    }));
    exportToExcel([{ name: 'تحلیل و نمره نهایی', rows: excelRows }], `تحلیل-پیشرفت-${activeClass.name}`);
    notify('فایل اکسل نمرات محاسبه‌شده و تحلیل کلاس دانلود شد.', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <TrendingUp className="h-5 w-5 text-emerald-600" />
            تحلیل پیشرفت، رادار افت تحصیلی و فرمول نمره
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            پایش خودکار افت نمره و غیبت‌ها، نمودار روند هر دانش‌آموز و شبیه‌ساز نمره مستمر با ارفاق
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCalculated}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
        >
          <Download className="h-4 w-4" />
          اکسل نمرات نهایی
        </button>
      </div>

      {/* کارت‌های خلاصه آماری */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">میانگین کل کلاس</div>
          <div className="mt-1 text-2xl font-black text-blue-600 dark:text-blue-400">
            <PrivacyValue>{classAverage !== null ? toPersianDigits(classAverage) : '—'}</PrivacyValue>
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">نیازمند توجه (رادار)</div>
          <div className="mt-1 text-2xl font-black text-rose-600">
            {toPersianDigits(alertRows.length)} نفر
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">روند صعودی</div>
          <div className="mt-1 text-2xl font-black text-emerald-600">
            {toPersianDigits(rows.filter((r) => (r.trendDelta ?? 0) > 0).length)} نفر
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">کل دانش‌آموزان</div>
          <div className="mt-1 text-2xl font-black text-slate-700 dark:text-slate-200">
            {toPersianDigits(rows.length)} نفر
          </div>
        </Card>
      </div>

      {/* فرمول‌ساز نمره مستمر و ارفاق */}
      <Card className="space-y-3 border-blue-200/70 bg-blue-50/30 dark:border-blue-900/50 dark:bg-blue-950/20">
        <div className="flex items-center gap-2 text-sm font-extrabold text-blue-800 dark:text-blue-300">
          <Calculator className="h-4 w-4" />
          فرمول‌ساز نمره مستمر و ارفاق (محاسبه زنده)
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-bold dark:border-slate-800 dark:bg-slate-900">
            <input
              type="checkbox"
              checked={dropLowest}
              onChange={(e) => setDropLowest(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            حذف خودکار کمترین نمره هر نفر
          </label>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="font-bold">تبدیل هر ۳ مثبت:</span>
            <select
              value={bonusPointsPer3}
              onChange={(e) => setBonusPointsPer3(Number(e.target.value))}
              className="rounded-lg bg-slate-100 px-2 py-1 font-bold dark:bg-slate-800"
            >
              <option value={0}>بدون تأثیر</option>
              <option value={0.25}>۰.۲۵ نمره</option>
              <option value={0.5}>۰.۵ نمره</option>
              <option value={1}>۱ نمره کامل</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="font-bold">ارفاق کل کلاس:</span>
            <select
              value={curveAdd}
              onChange={(e) => setCurveAdd(Number(e.target.value))}
              className="rounded-lg bg-slate-100 px-2 py-1 font-bold dark:bg-slate-800"
            >
              <option value={0}>بدون ارفاق</option>
              <option value={0.5}>+۰.۵ نمره</option>
              <option value={1}>+۱ نمره</option>
              <option value={1.5}>+۱.۵ نمره</option>
              <option value={2}>+۲ نمره</option>
            </select>
          </div>
        </div>
      </Card>

      {/* فیلتر نمایش */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOnlyAlerts(false)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
              !onlyAlerts
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            همه دانش‌آموزان ({toPersianDigits(rows.length)})
          </button>
          <button
            type="button"
            onClick={() => setOnlyAlerts(true)}
            className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
              onlyAlerts
                ? 'bg-rose-600 text-white'
                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            فقط هشدارهای رادار ({toPersianDigits(alertRows.length)})
          </button>
        </div>
      </div>

      {/* لیست تحلیلی دانش‌آموزان */}
      {displayedRows.length === 0 ? (
        <Card className="py-8 text-center text-sm text-slate-500">
          {onlyAlerts
            ? 'عالیه! هیچ هشدار افت یا غیبت غیرعادی در این کلاس دیده نمی‌شود.'
            : 'داده‌ای برای تحلیل وجود ندارد.'}
        </Card>
      ) : (
        <div className="space-y-2.5">
          {displayedRows.map((row) => (
            <Card key={row.student.id} className="space-y-2.5 p-3.5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold">{row.student.fullName}</span>
                    {row.trendDelta !== null && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          row.trendDelta > 0.3
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : row.trendDelta < -0.3
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                        }`}
                      >
                        {row.trendDelta > 0.3 ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : row.trendDelta < -0.3 ? (
                          <TrendingDown className="h-3 w-3" />
                        ) : (
                          <Minus className="h-3 w-3" />
                        )}
                        {row.trendDelta > 0
                          ? `+${toPersianDigits(row.trendDelta)}`
                          : toPersianDigits(row.trendDelta)}
                      </span>
                    )}
                  </div>

                  {row.alerts.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {row.alerts.map((al, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {toPersianDigits(al)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex flex-col items-center">
                    <span className="mb-0.5 text-[10px] text-slate-400">روند نمرات</span>
                    <SparklineSvg values={row.series.map((s) => s.score20)} />
                  </div>

                  <div className="flex items-center gap-3 text-center">
                    <div className="rounded-xl bg-slate-50 px-3 py-1.5 dark:bg-slate-800">
                      <div className="text-[10px] text-slate-500">میانگین</div>
                      <PrivacyValue className="text-sm font-black">
                        {row.average !== null ? toPersianDigits(row.average) : '—'}
                      </PrivacyValue>
                    </div>
                    <div className="rounded-xl bg-blue-50 px-3 py-1.5 dark:bg-blue-950/50">
                      <div className="text-[10px] text-blue-600 dark:text-blue-300">نمره نهایی</div>
                      <PrivacyValue className="text-sm font-black text-blue-700 dark:text-blue-300">
                        {row.simulatedFinal !== null ? toPersianDigits(row.simulatedFinal) : '—'}
                      </PrivacyValue>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default AnalyticsPage;
