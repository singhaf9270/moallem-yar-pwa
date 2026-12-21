import React, { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardList,
  Download,
  FileSpreadsheet,
  HeartHandshake,
  ImageDown,
  PhoneCall,
  Share2,
  UserCheck,
} from 'lucide-react';
import { db } from '../../core/db/database';
import { useApp } from '../../core/context/AppContext';
import { Card, PrivacyValue } from '../../sdk/ui/Primitives';
import {
  JALALI_MONTHS,
  formatJalaliFull,
  formatJalaliShort,
  toPersianDigits,
  todayJalali,
} from '../../sdk/jalali';
import { exportElementToPng, exportToExcel, shareOrCopyText } from '../../sdk/export';
import {
  buildMonthlyReport,
  parseJalaliParts,
  type ReportRangeMode,
  type ReportScope,
} from './monthlyReportHelpers';

export const MonthlyReportPage: React.FC = () => {
  const { classes, activeClass, activeClassId, notify } = useApp();

  const initialParts = useMemo(() => parseJalaliParts(todayJalali()), []);
  const [scope, setScope] = useState<ReportScope>('all-classes');
  const [rangeMode, setRangeMode] = useState<ReportRangeMode>('jalali-month');
  const [targetYear, setTargetYear] = useState<number>(initialParts.year);
  const [targetMonth, setTargetMonth] = useState<number>(initialParts.month);
  const [subTab, setSubTab] = useState<'teaching' | 'card' | 'attendance'>('teaching');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  // فیلدهای قابل ویرایش برای کارت رسمی ارائه به مدیر مدرسه
  const [teacherName, setTeacherName] = useState<string>('گزارش عملکرد ماهانه دبیر');
  const [schoolName, setSchoolName] = useState<string>('');
  const [summaryNote, setSummaryNote] = useState<string>('');

  const summaryCardRef = useRef<HTMLDivElement | null>(null);

  const allModuleRecords =
    useLiveQuery(() => db.moduleRecords.toArray(), []) ?? [];
  const allStudents =
    useLiveQuery(
      () => db.students.toArray().then((list) => list.filter((s) => !s.deletedAt)),
      []
    ) ?? [];

  const report = useMemo(
    () =>
      buildMonthlyReport({
        records: allModuleRecords,
        classes,
        students: allStudents,
        scope: scope === 'active-class' && activeClassId ? 'active-class' : 'all-classes',
        activeClassId,
        rangeMode,
        targetYear,
        targetMonth,
      }),
    [
      allModuleRecords,
      classes,
      allStudents,
      scope,
      activeClassId,
      rangeMode,
      targetYear,
      targetMonth,
    ]
  );

  const sortedTeachingLog = useMemo(() => {
    const copy = [...report.dailyTeachingLog];
    return sortAsc ? copy.reverse() : copy;
  }, [report.dailyTeachingLog, sortAsc]);

  const maxBucket = useMemo(
    () => Math.max(1, ...report.weeklyBuckets.map((b) => b.count)),
    [report.weeklyBuckets]
  );

  const scopeTitle =
    scope === 'active-class' && activeClass
      ? activeClass.name
      : `همه کلاس‌ها (${toPersianDigits(classes.length)} کلاس)`;

  const handleExportExcel = () => {
    const summaryRows: Record<string, string | number>[] = [
      { شاخص: 'بازه گزارش', مقدار: report.rangeLabel },
      { شاخص: 'محدوده کلاس‌ها', مقدار: scopeTitle },
      { شاخص: 'تعداد روزهای فعال تدریس', مقدار: report.activeDaysCount },
      { شاخص: 'تعداد زنگ‌های ثبت‌شده', مقدار: report.periodsTaughtCount },
      { شاخص: 'کل تکالیف داده‌شده', مقدار: report.homeworkTotal },
      { شاخص: 'تکالیف عمومی کلاس', مقدار: report.homeworkPublic },
      { شاخص: 'تکالیف اختصاصی (فردی)', مقدار: report.homeworkSpecific },
      { شاخص: 'ستون‌های نمره و آزمون', مقدار: report.gradeColumnsCount },
      { شاخص: 'تعداد نمرات ثبت‌شده', مقدار: report.scoresRecordedCount },
      { شاخص: 'ارزشیابی‌های مهارتی (روبریک)', مقدار: report.rubricEvalsCount },
      {
        شاخص: 'میانگین نرخ حضور',
        مقدار: report.attendanceRatePct !== null ? `${report.attendanceRatePct}%` : 'ثبت‌نشده',
      },
      { شاخص: 'مجموع غیبت‌ها', مقدار: report.attendanceAbsent },
      { شاخص: 'مجموع تأخیرها', مقدار: report.attendanceLate },
      { شاخص: 'نشان‌های تشویقی اهداشده', مقدار: report.positiveBadgesCount },
      { شاخص: 'تعداد ارتباط و تماس با اولیا', مقدار: report.parentContactsCount },
      { شاخص: 'کارهای تکمیل‌شده معلم', مقدار: report.tasksCompletedCount },
    ];

    const teachingRows: Record<string, string | number>[] = report.dailyTeachingLog.map(
      (item, idx) => ({
        ردیف: idx + 1,
        تاریخ: item.dateJalali,
        کلاس: item.className,
        زنگ: item.periodNumber,
        درس: item.subject,
        'مبحث تدریس‌شده': item.topic || '—',
        'صفحات کتاب': item.bookPages || '—',
        'تعداد تکلیف': item.homeworkCount,
        'آزمون/یادآور': item.nextExam || '',
      })
    );

    const parentRows: Record<string, string | number>[] = report.parentLogs.map((p, idx) => ({
      ردیف: idx + 1,
      تاریخ: p.dateJalali,
      کلاس: p.className,
      دانش‌آموز: p.studentName,
      'روش ارتباط': p.channel,
      خلاصه: p.summary,
    }));

    const absentRows: Record<string, string | number>[] = report.topAbsents.map((a, idx) => ({
      ردیف: idx + 1,
      کلاس: a.className,
      دانش‌آموز: a.studentName,
      'تعداد غیبت': a.absentCount,
      'تعداد تأخیر': a.lateCount,
    }));

    exportToExcel(
      [
        { name: 'خلاصه عملکرد ماه', rows: summaryRows },
        { name: 'ریز تدریس روزانه', rows: teachingRows },
        { name: 'ارتباط با اولیا', rows: parentRows },
        { name: 'غیبت و تأخیر ماه', rows: absentRows },
      ],
      `گزارش-عملکرد-ماهانه-${report.startDateJalali.replace(/\//g, '-')}`
    );
    notify('فایل اکسل ۴ شیتی گزارش عملکرد ماهانه دانلود شد.', 'success');
  };

  const handleShareText = async () => {
    const lines = [
      `📊 گزارش عملکرد ماهانه معلم`,
      schoolName.trim() ? `🏫 ${schoolName.trim()}` : '',
      `📅 بازه: ${report.rangeLabel}`,
      `📚 محدوده: ${scopeTitle}`,
      `────────────────`,
      `✅ روزهای فعال تدریس: ${toPersianDigits(report.activeDaysCount)} روز`,
      `📖 زنگ‌های ثبت‌شده: ${toPersianDigits(report.periodsTaughtCount)} زنگ`,
      `✍️ تکالیف: ${toPersianDigits(report.homeworkTotal)} مورد (${toPersianDigits(report.homeworkPublic)} عمومی و ${toPersianDigits(report.homeworkSpecific)} اختصاصی)`,
      `📝 ارزشیابی: ${toPersianDigits(report.gradeColumnsCount)} آزمون/ستون نمره و ${toPersianDigits(report.rubricEvalsCount)} ارزشیابی مهارتی`,
      report.attendanceRatePct !== null
        ? `👥 میانگین حضور کلاس‌ها: ${toPersianDigits(report.attendanceRatePct)}٪ (${toPersianDigits(report.attendanceAbsent)} غیبت)`
        : '',
      `🌟 نشان‌های تشویقی: ${toPersianDigits(report.positiveBadgesCount)} مورد | 📞 ارتباط با اولیا: ${toPersianDigits(report.parentContactsCount)} مورد`,
      summaryNote.trim() ? `\n📌 جمع‌بندی معلم:\n${summaryNote.trim()}` : '',
    ].filter(Boolean);

    const res = await shareOrCopyText(lines.join('\n'), 'گزارش عملکرد ماهانه معلم');
    notify(
      res === 'shared'
        ? 'گزارش عملکرد ماهانه ارسال شد.'
        : 'متن گزارش عملکرد ماهانه کپی شد؛ آماده ارسال برای مدیر یا آرشیو!',
      'success'
    );
  };

  const handleExportPng = async (preferShare: boolean) => {
    if (!summaryCardRef.current) {
      setSubTab('card');
      notify('ابتدا به تب «کارت تصویری گزارش» بروید و دوباره دکمه را بزنید.', 'info');
      return;
    }
    const res = await exportElementToPng(
      summaryCardRef.current,
      `گزارش-ماهانه-${report.startDateJalali.replace(/\//g, '-')}.png`,
      preferShare
    );
    notify(
      res === 'shared'
        ? 'کارت تصویری گزارش ماهانه به اشتراک گذاشته شد.'
        : 'کارت تصویری گزارش ماهانه (PNG) ذخیره شد.',
      'success'
    );
  };

  const totalActivityCount =
    report.periodsTaughtCount +
    report.homeworkTotal +
    report.gradeColumnsCount +
    report.rubricEvalsCount +
    report.attendanceTotal +
    report.positiveBadgesCount +
    report.parentContactsCount +
    report.tasksCreatedCount;

  return (
    <div className="space-y-4">
      {/* هدر و دکمه‌های خروجی */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <BarChart3 className="h-5 w-5 text-indigo-600" />
            گزارش عملکرد ماهانه معلم
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            مرور تمام کارهای انجام‌شده در ماه اخیر (تدریس، تکالیف، ارزشیابی و اولیا) — آماده ارائه به مدیر یا خودارزیابی
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" />
            اکسل گزارش ماه
          </button>
          <button
            type="button"
            onClick={handleShareText}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Share2 className="h-4 w-4" />
            ارسال متن
          </button>
        </div>
      </div>

      {/* نوار انتخاب بازه زمانی و محدوده کلاس‌ها */}
      <Card className="space-y-3 p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* محدوده کلاس */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScope('all-classes')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                scope === 'all-classes'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              همه کلاس‌های من ({toPersianDigits(classes.length)})
            </button>
            {activeClass && (
              <button
                type="button"
                onClick={() => setScope('active-class')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  scope === 'active-class'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                فقط: {activeClass.name}
              </button>
            )}
          </div>

          {/* انتخاب بازه زمانی */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setRangeMode('jalali-month')}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  rangeMode === 'jalali-month'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                ماه شمسی
              </button>
              <button
                type="button"
                onClick={() => setRangeMode('last-30')}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  rangeMode === 'last-30'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                ۳۰ روز اخیر
              </button>
            </div>

            {rangeMode === 'jalali-month' && (
              <div className="flex items-center gap-1.5">
                <select
                  value={targetMonth}
                  onChange={(e) => setTargetMonth(Number(e.target.value))}
                  aria-label="انتخاب ماه شمسی"
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                >
                  {JALALI_MONTHS.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>

                <select
                  value={targetYear}
                  onChange={(e) => setTargetYear(Number(e.target.value))}
                  aria-label="انتخاب سال شمسی"
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                >
                  {[initialParts.year - 1, initialParts.year, initialParts.year + 1].map((yr) => (
                    <option key={yr} value={yr}>
                      {toPersianDigits(yr)}
                    </option>
                  ))}
                </select>

                {(targetMonth !== initialParts.month || targetYear !== initialParts.year) && (
                  <button
                    type="button"
                    onClick={() => {
                      setTargetYear(initialParts.year);
                      setTargetMonth(initialParts.month);
                    }}
                    className="rounded-xl bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    ماه جاری
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* کارت‌های شاخص کلیدی عملکرد (KPI) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-indigo-600" />
            روزهای فعال
          </div>
          <div className="mt-1.5 text-2xl font-black text-indigo-600 dark:text-indigo-400">
            {toPersianDigits(report.activeDaysCount)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {toPersianDigits(report.periodsTaughtCount)} زنگ ثبت‌شده
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <ClipboardList className="h-3.5 w-3.5 text-blue-600" />
            تکالیف ماه
          </div>
          <div className="mt-1.5 text-2xl font-black text-blue-600 dark:text-blue-400">
            {toPersianDigits(report.homeworkTotal)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {toPersianDigits(report.homeworkSpecific)} تکلیف اختصاصی
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <BookOpen className="h-3.5 w-3.5 text-purple-600" />
            ارزشیابی‌ها
          </div>
          <div className="mt-1.5 text-2xl font-black text-purple-600 dark:text-purple-400">
            {toPersianDigits(report.gradeColumnsCount + report.rubricEvalsCount)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {toPersianDigits(report.scoresRecordedCount)} نمره •{' '}
            {toPersianDigits(report.rubricEvalsCount)} روبریک
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
            نرخ حضور
          </div>
          <div className="mt-1.5 text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {report.attendanceRatePct !== null
              ? `${toPersianDigits(report.attendanceRatePct)}٪`
              : '—'}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {toPersianDigits(report.attendanceAbsent)} غیبت •{' '}
            {toPersianDigits(report.attendanceLate)} تأخیر
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <HeartHandshake className="h-3.5 w-3.5 text-pink-600" />
            اولیا و تشویق
          </div>
          <div className="mt-1.5 text-2xl font-black text-pink-600 dark:text-pink-400">
            {toPersianDigits(report.parentContactsCount)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {toPersianDigits(report.positiveBadgesCount)} نشان تشویقی
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <CheckSquare className="h-3.5 w-3.5 text-sky-600" />
            کارهای معلم
          </div>
          <div className="mt-1.5 text-2xl font-black text-sky-600 dark:text-sky-400">
            {toPersianDigits(report.tasksCompletedCount)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            از {toPersianDigits(report.tasksCreatedCount)} کار ثبت‌شده
          </div>
        </Card>
      </div>

      {/* نمودار میله‌ای فعالیت هفتگی + وضعیت کتاب‌های درسی */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">پراکندگی فعالیت شما در {report.rangeLabel}</h2>
            <span className="text-[11px] font-bold text-slate-400">
              مجموع {toPersianDigits(totalActivityCount)} ثبت آموزشی
            </span>
          </div>

          <div className="grid grid-cols-4 items-end gap-3 pt-4">
            {report.weeklyBuckets.map((b) => {
              const hPct = b.count === 0 ? 6 : Math.max(14, Math.round((b.count / maxBucket) * 100));
              return (
                <div key={b.label} className="flex flex-col items-center gap-1.5">
                  <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                    {toPersianDigits(b.count)}
                  </span>
                  <div className="flex h-28 w-full items-end rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800">
                    <div
                      className="w-full rounded-lg bg-gradient-to-t from-indigo-600 to-sky-400 transition-all duration-300"
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">{b.label}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="space-y-3 lg:col-span-5">
          <h2 className="text-sm font-extrabold">پیشرفت فعلی کتاب‌های درسی</h2>
          {report.bookSnapshots.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              هنوز کتابی در ماژول «بودجه‌بندی هوشمند» تعریف نشده است.
            </p>
          ) : (
            <div className="space-y-3">
              {report.bookSnapshots.slice(0, 4).map((b) => (
                <div key={b.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-extrabold">
                      {b.title}{' '}
                      <span className="font-normal text-slate-400">({b.className})</span>
                    </span>
                    <span className="shrink-0 font-bold text-indigo-600 dark:text-indigo-400">
                      ص {toPersianDigits(b.currentPage)}/{toPersianDigits(b.totalPages)} (
                      {toPersianDigits(b.pct)}٪)
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-indigo-600 to-emerald-500"
                      style={{ width: `${b.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* تب‌های جزئیات گزارش ماه */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSubTab('teaching')}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
            subTab === 'teaching'
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          ریز تدریس روزانه ({toPersianDigits(report.dailyTeachingLog.length)})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('card')}
          className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${
            subTab === 'card'
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <ImageDown className="h-3.5 w-3.5" />
          کارت تصویری ارائه به مدیر (PNG)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('attendance')}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
            subTab === 'attendance'
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          غیبت‌ها و ارتباط با اولیا (
          {toPersianDigits(report.topAbsents.length + report.parentLogs.length)})
        </button>
      </div>

      {/* تب ۱: ریز تدریس روزانه */}
      {subTab === 'teaching' && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">
              گزارش روزبه‌روز مباحث تدریس‌شده در {report.rangeLabel}
            </h3>
            {report.dailyTeachingLog.length > 1 && (
              <button
                type="button"
                onClick={() => setSortAsc((v) => !v)}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                ترتیب: {sortAsc ? 'از اول ماه به آخر' : 'جدیدترین‌ها اول'}
              </button>
            )}
          </div>

          {sortedTeachingLog.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              در این بازه زمانی هنوز طرح درس یا زنگی در ماژول «طرح درس چندزنگه» ثبت نشده است.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedTeachingLog.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col gap-1.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg bg-indigo-50 px-2 py-0.5 font-extrabold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {formatJalaliShort(entry.dateJalali)}
                      </span>
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {entry.className}
                      </span>
                      <span className="font-extrabold text-blue-600 dark:text-blue-400">
                        زنگ {toPersianDigits(entry.periodNumber)} • {entry.subject}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {entry.topic || 'مبحث بدون عنوان'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px]">
                    {entry.bookPages && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold dark:bg-slate-800">
                        📖 {entry.bookPages}
                      </span>
                    )}
                    {entry.homeworkCount > 0 && (
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        ✍️ {toPersianDigits(entry.homeworkCount)} تکلیف
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* تب ۲: کارت تصویری رسمی گزارش ماهانه (PNG) */}
      {subTab === 'card' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="space-y-3 lg:col-span-5">
            <div>
              <label className="mb-1 block text-xs font-bold">عنوان یا نام معلم</label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">نام مدرسه / آموزشگاه (اختیاری)</label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="مثلاً: دبستان رازی"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">یادداشت و جمع‌بندی ماه (اختیاری)</label>
              <textarea
                rows={3}
                value={summaryNote}
                onChange={(e) => setSummaryNote(e.target.value)}
                placeholder="مثلاً: اتمام کامل فصل دوم، برگزاری آزمون میان‌ترم و جلسه با اولیای دانش‌آموزان نیازمند تمرین..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleExportPng(true)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <ImageDown className="h-4 w-4" />
                ارسال کارت گزارش
              </button>
              <button
                type="button"
                onClick={() => handleExportPng(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold dark:border-slate-700"
              >
                <Download className="h-4 w-4" />
                دانلود PNG
              </button>
            </div>
          </Card>

          <div className="lg:col-span-7">
            <div
              ref={summaryCardRef}
              className="overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-lg"
            >
              <div className="bg-gradient-to-l from-indigo-700 via-blue-700 to-teal-600 p-6 text-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs opacity-85">
                      {schoolName.trim() || 'خلاصه عملکرد آموزشی'}
                    </div>
                    <h2 className="mt-1 text-xl font-black">{teacherName}</h2>
                    <div className="mt-1 text-xs opacity-90">{scopeTitle}</div>
                  </div>
                  <div className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
                    {report.rangeLabel}
                  </div>
                </div>
              </div>

              <div className="space-y-4 p-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">روزهای فعال / زنگ‌ها</div>
                    <div className="mt-1 text-lg font-black text-indigo-700">
                      {toPersianDigits(report.activeDaysCount)} روز ({toPersianDigits(report.periodsTaughtCount)} زنگ)
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">تکالیف (عمومی / اختصاصی)</div>
                    <div className="mt-1 text-lg font-black text-blue-700">
                      {toPersianDigits(report.homeworkTotal)} ({toPersianDigits(report.homeworkSpecific)} ویژه)
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">ارزشیابی و روبریک</div>
                    <div className="mt-1 text-lg font-black text-purple-700">
                      {toPersianDigits(report.gradeColumnsCount)} آزمون • {toPersianDigits(report.rubricEvalsCount)} مهارتی
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">نرخ حضور کلاس‌ها</div>
                    <div className="mt-1 text-lg font-black text-emerald-700">
                      {report.attendanceRatePct !== null
                        ? `${toPersianDigits(report.attendanceRatePct)}٪`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">ارتباط با اولیا</div>
                    <div className="mt-1 text-lg font-black text-pink-700">
                      {toPersianDigits(report.parentContactsCount)} مورد
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">نشان‌های تشویقی</div>
                    <div className="mt-1 text-lg font-black text-amber-600">
                      {toPersianDigits(report.positiveBadgesCount)} نشان
                    </div>
                  </div>
                </div>

                {summaryNote.trim() && (
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
                    <div className="mb-1 text-xs font-extrabold text-indigo-700">جمع‌بندی ماه</div>
                    <p className="whitespace-pre-line text-sm leading-7 text-slate-700">
                      {summaryNote}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                  <span>تاریخ تهیه: {formatJalaliFull(todayJalali())}</span>
                  <span className="font-bold text-slate-500">معلم‌یار</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* تب ۳: غیبت‌های ماه و تاریخچه ارتباط با اولیا */}
      {subTab === 'attendance' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              غیبت و تأخیرهای ثبت‌شده در این بازه
            </h3>
            {report.topAbsents.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                در این بازه هیچ غیبت یا تأخیری ثبت نشده است.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.topAbsents.slice(0, 15).map((item) => (
                  <div
                    key={item.studentId}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-extrabold">{item.studentName}</div>
                      <div className="text-[11px] text-slate-500">{item.className}</div>
                    </div>
                    <div className="flex gap-1.5 font-bold">
                      {item.absentCount > 0 && (
                        <PrivacyValue className="rounded-lg bg-rose-50 px-2 py-1 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          {toPersianDigits(item.absentCount)} غیبت
                        </PrivacyValue>
                      )}
                      {item.lateCount > 0 && (
                        <PrivacyValue className="rounded-lg bg-amber-50 px-2 py-1 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          {toPersianDigits(item.lateCount)} تأخیر
                        </PrivacyValue>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold">
              <PhoneCall className="h-4 w-4 text-pink-600" />
              گزارش تماس‌ها و جلسات با اولیا
            </h3>
            {report.parentLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                در این بازه موردی در دفتر ارتباط با اولیا ثبت نشده است.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.parentLogs.map((log) => (
                  <div key={log.id} className="space-y-1 py-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold">
                        {log.studentName}{' '}
                        <span className="mr-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {log.channel}
                        </span>
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatJalaliShort(log.dateJalali)}
                      </span>
                    </div>
                    <PrivacyValue className="block leading-5 text-slate-600 dark:text-slate-300">
                      {log.summary}
                    </PrivacyValue>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default MonthlyReportPage;
