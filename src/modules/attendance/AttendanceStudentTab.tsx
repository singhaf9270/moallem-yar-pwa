import React from 'react';
import { useStudentModuleRecords } from '../../sdk/useModuleStore';
import { formatJalaliShort, toPersianDigits } from '../../sdk/jalali';
import type { AttendanceStatus } from './AttendancePage';

const LABELS: Record<AttendanceStatus, { text: string; cls: string }> = {
  present: { text: 'حاضر', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  absent: { text: 'غایب', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
  late: { text: 'تأخیر', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  excused: { text: 'موجه', cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
};

export const AttendanceStudentTab: React.FC<{ studentId: string; classId: string }> = ({
  studentId,
}) => {
  const records = useStudentModuleRecords('attendance', studentId);

  if (records.length === 0) {
    return <p className="py-6 text-center text-xs text-slate-500">سابقه حضوروغیابی ثبت نشده است.</p>;
  }

  const absentCount = records.filter((r) => r.payload.status === 'absent').length;
  const lateCount = records.filter((r) => r.payload.status === 'late').length;

  return (
    <div className="space-y-3">
      <div className="flex gap-2 text-xs">
        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold dark:bg-slate-800">
          کل جلسات: {toPersianDigits(records.length)}
        </span>
        <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
          غیبت: {toPersianDigits(absentCount)}
        </span>
        <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-600 dark:bg-amber-950/40 dark:text-amber-300">
          تأخیر: {toPersianDigits(lateCount)}
        </span>
      </div>

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        {records.map((rec) => {
          const st = (rec.payload.status as AttendanceStatus) || 'present';
          const info = LABELS[st] ?? LABELS.present;
          return (
            <div key={rec.id} className="flex items-center justify-between px-3 py-2 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {rec.dateJalali ? formatJalaliShort(rec.dateJalali) : '—'}
              </span>
              <span className={`rounded-lg px-2 py-0.5 font-bold ${info.cls}`}>{info.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AttendanceStudentTab;
