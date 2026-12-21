import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  ClipboardPaste,
  FileCheck2,
  Share2,
  UserCheck,
  X,
  CheckCheck,
  Pencil,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { saveModuleRecord, softDeleteModuleRecord, useModuleRecords } from '../../sdk/useModuleStore';
import {
  Card,
  JalaliDateBar,
  Modal,
  NoClassEmptyState,
  PrivacyValue,
} from '../../sdk/ui/Primitives';
import {
  formatJalaliFull,
  matchStudentName,
  toEnglishDigits,
  toPersianDigits,
} from '../../sdk/jalali';
import { shareOrCopyText } from '../../sdk/export';
import { eventBus } from '../../core/event-bus/eventBus';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

const STATUS_META: Record<
  AttendanceStatus,
  { label: string; color: string; activeBg: string; icon: React.ReactNode }
> = {
  present: {
    label: 'حاضر',
    color: 'text-emerald-600 dark:text-emerald-400',
    activeBg: 'bg-emerald-600 text-white border-emerald-600',
    icon: <Check className="h-4 w-4" />,
  },
  absent: {
    label: 'غایب',
    color: 'text-rose-600 dark:text-rose-400',
    activeBg: 'bg-rose-600 text-white border-rose-600',
    icon: <X className="h-4 w-4" />,
  },
  late: {
    label: 'تأخیر',
    color: 'text-amber-600 dark:text-amber-400',
    activeBg: 'bg-amber-500 text-white border-amber-500',
    icon: <Clock className="h-4 w-4" />,
  },
  excused: {
    label: 'موجه',
    color: 'text-sky-600 dark:text-sky-400',
    activeBg: 'bg-sky-600 text-white border-sky-600',
    icon: <FileCheck2 className="h-4 w-4" />,
  },
};

export const AttendancePage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, selectedDateJalali, notify, workContext } =
    useApp();
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [unmatchedPreview, setUnmatchedPreview] = useState<string[]>([]);
  const [reportMonth, setReportMonth] = useState(selectedDateJalali.slice(0, 7));
  const [activeTab, setActiveTab] = useState<'attendance' | 'report'>('attendance');

  const allAttendanceRecords = useModuleRecords('attendance', activeClassId);
  const monthlyRecords = useMemo(
    () => allAttendanceRecords.filter((r) => r.type === 'daily' && (r.dateJalali ?? '').startsWith(reportMonth)),
    [allAttendanceRecords, reportMonth]
  );
  const monthlyByStudent = useMemo(() => {
    const map = new Map<string, { present: number; absent: number; late: number; excused: number; total: number }>();
    for (const rec of monthlyRecords) {
      if (!rec.studentId) continue;
      const item = map.get(rec.studentId) ?? { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
      const status = (rec.payload.status as AttendanceStatus) || 'present';
      if (status === 'present') item.present++;
      else if (status === 'absent') item.absent++;
      else if (status === 'late') item.late++;
      else if (status === 'excused') item.excused++;
      item.total++;
      map.set(rec.studentId, item);
    }
    return map;
  }, [monthlyRecords]);

  const dayRecords = useModuleRecords('attendance', activeClassId, {
    dateJalali: selectedDateJalali,
    type: 'daily',
  });

  const statusByStudent = useMemo(() => {
    const map = new Map<string, { id: string; status: AttendanceStatus; note: string }>();
    for (const rec of dayRecords) {
      if (rec.studentId) {
        map.set(rec.studentId, {
          id: rec.id,
          status: (rec.payload.status as AttendanceStatus) || 'present',
          note: String(rec.payload.note ?? ''),
        });
      }
    }
    return map;
  }, [dayRecords]);

  if (!activeClass) return <NoClassEmptyState />;

  const counts = activeStudents.reduce(
    (acc, stu) => {
      const st = statusByStudent.get(stu.id)?.status;
      if (st) acc[st]++;
      else acc.unset++;
      return acc;
    },
    { present: 0, absent: 0, late: 0, excused: 0, unset: 0 }
  );

  const setStatus = async (
    studentId: string,
    status: AttendanceStatus,
    note?: string,
    toggleSame = true
  ) => {
    const existing = statusByStudent.get(studentId);
    const recordId = existing?.id ?? `att_${activeClassId}_${selectedDateJalali}_${studentId}`;
    if (toggleSame && note === undefined && existing?.status === status) {
      await softDeleteModuleRecord(recordId);
      notify(`وضعیت «${STATUS_META[status].label}» برای این دانش‌آموز برداشته شد.`, 'success');
    } else {
      await saveModuleRecord({
        id: recordId,
        moduleId: 'attendance',
        classId: activeClassId,
        studentId,
        dateJalali: selectedDateJalali,
        type: 'daily',
        payload: {
          status,
          note: note !== undefined ? note : existing?.note ?? '',
        },
      });
    }
    eventBus.emit('attendance:updated', {
      classId: activeClassId,
      dateJalali: selectedDateJalali,
    });
  };

  const markAllPresent = async () => {
    for (const stu of activeStudents) {
      if (!statusByStudent.has(stu.id)) {
        await setStatus(stu.id, 'present');
      }
    }
    notify('وضعیت دانش‌آموزان ثبت‌نشده به «حاضر» تغییر یافت.', 'success');
  };

  const handleSmartPasteApply = async () => {
    const lines = pasteText
      .split(/\r?\n|,|،/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    let presentCount = 0;
    let absentCount = 0;
    for (const stu of activeStudents) {
      const found = matchStudentName(stu.fullName, lines);
      await setStatus(stu.id, found ? 'present' : 'absent', undefined, false);
      if (found) presentCount++;
      else absentCount++;
    }

    const unmatched = lines.filter(
      (line) => !activeStudents.some((stu) => matchStudentName(stu.fullName, [line]))
    );
    setUnmatchedPreview(unmatched.slice(0, 12));
    notify(
      `تطبیق هوشمند انجام شد: ${toPersianDigits(presentCount)} حاضر و ${toPersianDigits(absentCount)} غایب.`,
      'success'
    );
    if (unmatched.length === 0) {
      setPasteOpen(false);
      setPasteText('');
    }
  };

  const handleShareAttendance = async () => {
    const absents = activeStudents.filter(
      (s) => statusByStudent.get(s.id)?.status === 'absent'
    );
    const lates = activeStudents.filter(
      (s) => statusByStudent.get(s.id)?.status === 'late'
    );
    const text = [
      `📋 گزارش حضور و غیاب — ${activeClass.name}`,
      `📅 ${formatJalaliFull(selectedDateJalali)}`,
      `✅ حاضرین: ${toPersianDigits(counts.present)} نفر`,
      absents.length > 0
        ? `❌ غایبین (${toPersianDigits(absents.length)} نفر):\n${absents.map((s) => `• ${s.fullName}`).join('\n')}`
        : '🎉 امروز هیچ غایبی نداشتیم!',
      lates.length > 0
        ? `⏱ تأخیری‌ها: ${lates.map((s) => s.fullName).join('، ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const res = await shareOrCopyText(text, 'گزارش حضور و غیاب');
    notify(
      res === 'shared' ? 'گزارش ارسال شد.' : 'متن گزارش در حافظه کپی شد.',
      'success'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <UserCheck className="h-5 w-5 text-emerald-600" />
            حضور و غیاب کلاس
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            غایبین امروز به‌صورت خودکار از گردونه پرسش و گروه‌بندی کنار گذاشته می‌شوند.
          </p>
        </div>
        <JalaliDateBar />
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800">
        <button type="button" onClick={() => setActiveTab('attendance')} className={`rounded-lg px-3 py-2.5 text-xs font-bold transition-colors ${activeTab === 'attendance' ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-700 dark:text-emerald-300' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'}`}>
          ثبت حضور و غیاب
        </button>
        <button type="button" onClick={() => setActiveTab('report')} className={`rounded-lg px-3 py-2.5 text-xs font-bold transition-colors ${activeTab === 'report' ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-300' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'}`}>
          گزارش ماهانه کلاس
        </button>
      </div>

      {activeTab === 'attendance' && (
        <>
      {/* نوار آمار و اکشن‌های سریع */}
      <Card className="space-y-3">
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-xl bg-emerald-50 p-2 dark:bg-emerald-950/40">
            <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
              {toPersianDigits(counts.present)}
            </div>
            <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">حاضر</div>
          </div>
          <div className="rounded-xl bg-rose-50 p-2 dark:bg-rose-950/40">
            <div className="text-lg font-extrabold text-rose-600 dark:text-rose-400">
              {toPersianDigits(counts.absent)}
            </div>
            <div className="text-[11px] font-medium text-rose-700 dark:text-rose-300">غایب</div>
          </div>
          <div className="rounded-xl bg-amber-50 p-2 dark:bg-amber-950/40">
            <div className="text-lg font-extrabold text-amber-600 dark:text-amber-400">
              {toPersianDigits(counts.late)}
            </div>
            <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">تأخیر</div>
          </div>
          <div className="rounded-xl bg-sky-50 p-2 dark:bg-sky-950/40">
            <div className="text-lg font-extrabold text-sky-600 dark:text-sky-400">
              {toPersianDigits(counts.excused)}
            </div>
            <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300">موجه</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={markAllPresent}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 sm:flex-none"
          >
            <CheckCheck className="h-4 w-4" />
            ثبت بقیه به‌عنوان حاضر
          </button>

          <button
            type="button"
            onClick={() => {
              setUnmatchedPreview([]);
              setPasteOpen(true);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold sm:flex-none ${
              workContext === 'virtual'
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300'
            }`}
          >
            <ClipboardPaste className="h-4 w-4" />
            تطبیق هوشمند کلاس مجازی
          </button>

          <button
            type="button"
            onClick={handleShareAttendance}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Share2 className="h-4 w-4" />
            اشتراک گزارش
          </button>
        </div>
      </Card>

      {/* لیست دانش‌آموزان */}
      {activeStudents.length === 0 ? (
        <Card className="py-8 text-center text-sm text-slate-500">
          هنوز دانش‌آموزی در این کلاس ثبت نشده است. از بخش «کلاس‌ها» لیست اسامی را اضافه کنید.
        </Card>
      ) : (
        <div className="space-y-2">
          {activeStudents.map((stu, idx) => {
            const current = statusByStudent.get(stu.id)?.status;
            return (
              <Card
                key={stu.id}
                className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {toPersianDigits(stu.seatCode || idx + 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                      {stu.fullName}
                    </div>
                    {statusByStudent.get(stu.id)?.note && (
                      <PrivacyValue className="text-[11px] text-slate-500">
                        {statusByStudent.get(stu.id)?.note}
                      </PrivacyValue>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const note = window.prompt('یادداشت وضعیت حضور و غیاب', statusByStudent.get(stu.id)?.note ?? '');
                        if (note !== null) setStatus(stu.id, current ?? 'present', note);
                      }}
                      className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      <Pencil className="h-3 w-3" />
                      {statusByStudent.get(stu.id)?.note ? 'ویرایش یادداشت' : 'افزودن یادداشت'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5 sm:flex">
                  {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((st) => {
                    const meta = STATUS_META[st];
                    const active = current === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatus(stu.id, st)}
                        className={`flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition-all ${
                          active
                            ? meta.activeBg
                            : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300'
                        }`}
                      >
                        {meta.icon}
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* گزارش ماهانه حضور و غیاب */}
      {activeTab === 'report' && <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold">گزارش ماهانه کلاس</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">تعداد غیبت، تأخیر و حضور هر دانش‌آموز در ماه انتخاب‌شده</p>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold">
            ماه شمسی
            <input type="text" dir="ltr" value={reportMonth} onChange={(e) => setReportMonth(toEnglishDigits(e.target.value).replace(/[^0-9/]/g, '').slice(0, 7))} placeholder="۱۴۰۵/۰۹" className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-center dark:border-slate-700 dark:bg-slate-800" />
          </label>
        </div>
        {monthlyRecords.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-slate-800">برای این ماه هنوز سابقه‌ای ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-xs">
              <thead><tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700"><th className="p-2 text-right">دانش‌آموز</th><th className="p-2">حضور</th><th className="p-2">غیبت</th><th className="p-2">تأخیر</th><th className="p-2">موجه</th><th className="p-2">جلسه ثبت‌شده</th></tr></thead>
              <tbody>{activeStudents.map((stu, idx) => { const stat = monthlyByStudent.get(stu.id) ?? { present: 0, absent: 0, late: 0, excused: 0, total: 0 }; return <tr key={stu.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800"><td className="p-2 font-semibold">{toPersianDigits(stu.seatCode || idx + 1)}. {stu.fullName}</td><td className="p-2 text-center text-emerald-600">{toPersianDigits(stat.present)}</td><td className="p-2 text-center font-extrabold text-rose-600">{toPersianDigits(stat.absent)}</td><td className="p-2 text-center text-amber-600">{toPersianDigits(stat.late)}</td><td className="p-2 text-center text-sky-600">{toPersianDigits(stat.excused)}</td><td className="p-2 text-center">{toPersianDigits(stat.total)}</td></tr>; })}</tbody>
            </table>
          </div>
        )}
        <p className="text-[10px] text-slate-400">فقط روزهایی محاسبه می‌شوند که برای دانش‌آموز وضعیت حضور و غیاب ثبت شده باشد.</p>
      </Card>}

      {/* مودال تطبیق هوشمند کلاس مجازی */}
      <Modal
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="حضور و غیاب هوشمند کلاس مجازی"
      >
        <div className="space-y-3">
          <p className="text-xs leading-6 text-slate-500 dark:text-slate-400">
            لیست اسامی افراد آنلاین را از اسکای‌روم، گوگل‌میت، ادوبی‌کانکت یا پیام‌رسان شاد کپی کرده و اینجا جای‌گذاری کنید. سیستم با نرمال‌سازی حروف فارسی (ی/ک و فاصله‌ها) به‌طور خودکار حاضران و غایبان را تشخیص می‌دهد.
          </p>
          <textarea
            rows={7}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="هر نام در یک خط یا جداشده با کاما..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
          />
          {unmatchedPreview.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="mb-1 font-bold">اسامی زیر با لیست کلاس تطابق نداشتند:</div>
              <div className="flex flex-wrap gap-1.5">
                {unmatchedPreview.map((u, i) => (
                  <span key={i} className="rounded-md bg-white/80 px-2 py-0.5 dark:bg-slate-900">
                    {u}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300"
            >
              بستن
            </button>
            <button
              type="button"
              onClick={handleSmartPasteApply}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              تحلیل و ثبت حضوروغیاب
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AttendancePage;
