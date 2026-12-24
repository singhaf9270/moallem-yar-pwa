import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cake, Check, Sparkles } from 'lucide-react';
import { db } from '../db/database';
import { useApp } from '../context/AppContext';
import { toPersianDigits } from '../../sdk/jalali';
import {
  acknowledgeBirthdayKeys,
  getAcknowledgedBirthdayKeys,
  getUpcomingBirthdays,
} from './birthdayService';

export const BirthdayWidget: React.FC = () => {
  const { classes, birthdayReminderEnabled } = useApp();
  const [ackVersion, setAckVersion] = useState(0);

  const allStudents =
    useLiveQuery(
      () => db.students.toArray().then((list) => list.filter((s) => !s.deletedAt)),
      []
    ) ?? [];

  const visibleBirthdays = useMemo(() => {
    if (!birthdayReminderEnabled) return [];
    const acked = getAcknowledgedBirthdayKeys();
    return getUpcomingBirthdays(allStudents, classes).filter((b) => !acked.has(b.key));
  }, [allStudents, classes, birthdayReminderEnabled, ackVersion]);

  // وقتی یادآوری غیرفعال است یا تولد تأییدنشده‌ای وجود ندارد، هیچ ویجت یا علامتی نمایش داده نشود
  if (!birthdayReminderEnabled || visibleBirthdays.length === 0) {
    return null;
  }

  const todayList = visibleBirthdays.filter((b) => b.daysUntil === 0);
  const upcomingList = visibleBirthdays.filter((b) => b.daysUntil > 0);

  const handleAcknowledgeAll = () => {
    acknowledgeBirthdayKeys(visibleBirthdays.map((b) => b.key));
    setAckVersion((v) => v + 1);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-pink-200 bg-gradient-to-l from-pink-50 via-rose-50/70 to-amber-50/60 p-4 shadow-sm dark:border-pink-900/60 dark:from-pink-950/40 dark:via-rose-950/30 dark:to-amber-950/20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-600 text-white shadow-sm">
            <Cake className="h-5 w-5" />
          </div>
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-pink-950 dark:text-pink-100">
              <span>یادآوری تولد دانش‌آموزان</span>
              {todayList.length > 0 && <Sparkles className="h-4 w-4 text-amber-500" />}
            </h2>
            <p className="text-[11px] text-pink-800/80 dark:text-pink-200/80">
              {todayList.length > 0
                ? `${toPersianDigits(todayList.length)} تولد امروز`
                : 'تولدهای پیش‌رو در ۷ روز آینده'}
              {todayList.length > 0 && upcomingList.length > 0
                ? ` و ${toPersianDigits(upcomingList.length)} تولد در ۷ روز آینده`
                : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAcknowledgeAll}
          className="flex items-center gap-1.5 rounded-xl bg-pink-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-pink-700"
        >
          <Check className="h-4 w-4" />
          تأیید و بستن
        </button>
      </div>

      <div className="mt-3 space-y-2">
        {todayList.map((b) => (
          <div
            key={b.key}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-pink-200/80 bg-white/90 px-3 py-2 text-xs dark:border-pink-800/60 dark:bg-slate-900/70"
          >
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-pink-100 px-2 py-0.5 text-[11px] font-extrabold text-pink-700 dark:bg-pink-900/60 dark:text-pink-200">
                امروز
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white">{b.studentName}</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">({b.className})</span>
            </div>
            <div className="text-[11px] font-bold text-pink-700 dark:text-pink-300">
              تولد {toPersianDigits(b.turningAge)} سالگی • {b.formattedDate}
            </div>
          </div>
        ))}

        {upcomingList.map((b) => (
          <div
            key={b.key}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                {b.daysUntil === 1 ? 'فردا' : `${toPersianDigits(b.daysUntil)} روز دیگر`}
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-100">{b.studentName}</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">({b.className})</span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">
              {toPersianDigits(b.turningAge)} ساله می‌شود • {b.formattedDate}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
