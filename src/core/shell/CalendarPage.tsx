import React, { useMemo, useState } from 'react';
import {
  ArrowRight, ArrowLeft, CalendarDays, BookOpen, ClipboardCheck, Users,
  GraduationCap, ListTodo, CalendarPlus,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { useModuleRecords, saveModuleRecord } from '../../sdk/useModuleStore';
import { formatJalaliFull, JALALI_MONTHS, gregorianToJalali, jalaliToGregorian, todayJalali, toPersianDigits } from '../../sdk/jalali';

type CalendarDay = { date: string; day: number; inMonth: boolean };

const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const FIXED_OCCASIONS: Record<string, string[]> = {
  '01/01': ['آغاز سال نو و عید نوروز'],
  '01/02': ['عید نوروز'],
  '01/03': ['عید نوروز'],
  '01/04': ['عید نوروز'],
  '01/12': ['روز جمهوری اسلامی ایران'],
  '01/13': ['روز طبیعت'],
  '02/05': ['سالروز شکست حمله نظامی آمریکا در طبس'],
  '02/12': ['روز معلم'],
  '02/25': ['روز بزرگداشت فردوسی'],
  '03/14': ['رحلت امام خمینی (ره)'],
  '03/15': ['قیام ۱۵ خرداد'],
  '06/31': ['آغاز هفته دفاع مقدس'],
  '08/13': ['روز دانش‌آموز و روز ملی مبارزه با استکبار جهانی'],
  '11/22': ['پیروزی انقلاب اسلامی ایران'],
  '12/29': ['روز ملی شدن صنعت نفت ایران'],
};

const pad = (n: number) => String(n).padStart(2, '0');
const parseDate = (value: string): [number, number, number] => {
  const parts = value.split('/').map(Number);
  return [parts[0] ?? 0, parts[1] ?? 1, parts[2] ?? 1];
};
const makeDate = (y: number, m: number, d: number) => `${y}/${pad(m)}/${pad(d)}`;
const toDate = (value: string) => {
  const [y, m, d] = parseDate(value);
  const [gy, gm, gd] = jalaliToGregorian(y, m, d);
  return new Date(gy, gm - 1, gd, 12);
};
const monthKey = (value: string) => value.slice(0, 7);

export const CalendarPage: React.FC = () => {
  const {
    activeClass, activeClassId, activeStudents, classes,
    selectedDateJalali, setSelectedDateJalali, setActiveClassId, notify, navigate,
  } = useApp();
  const [month, setMonth] = useState(() => monthKey(selectedDateJalali));
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventCategory, setEventCategory] = useState('مدرسه');

  const attendance = useModuleRecords('attendance', activeClassId);
  const lessons = useModuleRecords('lesson-planner', activeClassId);
  const grades = useModuleRecords('gradebook', activeClassId);
  const customEvents = useModuleRecords('calendar', activeClassId);
  const tasks = useModuleRecords('teacher-notes', 'global-tasks');

  const [year, monthNumber] = parseDate(`${month}/01`);
  const firstDay = toDate(makeDate(year, monthNumber, 1));
  const offset = (firstDay.getDay() + 1) % 7;

  const calendarDays = useMemo(() => {
    const cells: CalendarDay[] = [];
    const start = new Date(firstDay);
    start.setDate(start.getDate() - offset);
    for (let i = 0; i < 42; i++) {
      const current = new Date(start);
      current.setDate(start.getDate() + i);
      const [jy, jm, jd] = ((): [number, number, number] => {
        // Convert the Gregorian cell back through the shared Jalali formatter.
        const ymd = current;
        const gy = ymd.getFullYear();
        const gm = ymd.getMonth() + 1;
        const gd = ymd.getDate();
        // Gregorian-to-Jalali is imported lazily below through the shared SDK.
        return gregorianPartsToJalali(gy, gm, gd);
      })();
      cells.push({
        date: makeDate(jy, jm, jd),
        day: jd,
        inMonth: jm === monthNumber && jy === year,
      });
    }
    return cells;
  }, [month, year, monthNumber, offset, firstDay.getTime()]);

  const dateRecords = useMemo(() => ({
    attendance: attendance.filter((r) => r.dateJalali === selectedDateJalali && r.type === 'daily'),
    periods: lessons.filter((r) => r.dateJalali === selectedDateJalali && r.type === 'period-plan')
      .sort((a, b) => Number(a.payload.periodNumber ?? 0) - Number(b.payload.periodNumber ?? 0)),
    assignments: lessons.filter((r) => r.dateJalali === selectedDateJalali && r.type === 'hw-assignment'),
    grades: grades.filter((r) => r.dateJalali === selectedDateJalali && (r.type === 'column' || r.type === 'score')),
    tasks: tasks.filter((r) => r.dateJalali === selectedDateJalali),
    events: customEvents.filter((r) => r.dateJalali === selectedDateJalali && r.type === 'calendar-event'),
  }), [attendance, lessons, grades, tasks, customEvents, selectedDateJalali]);

  const eventsForDate = (date: string): string[] => {
    const fixedKey = date.slice(5);
    const fixed = FIXED_OCCASIONS[fixedKey] ?? [];
    const custom = customEvents
      .filter((r) => r.type === 'calendar-event' && r.dateJalali === date)
      .map((r) => String(r.payload.title ?? 'مناسبت'));
    return [...fixed, ...custom];
  };

  const monthRecordDates = useMemo(() => {
    const dates = new Set<string>();
    for (const r of [...attendance, ...lessons, ...grades, ...customEvents, ...tasks]) {
      if (r.dateJalali?.startsWith(month)) dates.add(r.dateJalali);
    }
    return dates;
  }, [attendance, lessons, grades, customEvents, tasks, month]);

  const statusCounts = dateRecords.attendance.reduce(
    (acc, rec) => {
      const status = String(rec.payload.status ?? 'present');
      if (status in acc) acc[status as keyof typeof acc] += 1;
      return acc;
    },
    { present: 0, absent: 0, late: 0, excused: 0 }
  );
  const studentNames = new Map(activeStudents.map((s) => [s.id, s.fullName]));
  const absentStudents = dateRecords.attendance
    .filter((r) => r.payload.status === 'absent' || r.payload.status === 'late' || r.payload.status === 'excused')
    .map((r) => ({ name: studentNames.get(r.studentId ?? '') ?? 'دانش‌آموز حذف‌شده', status: String(r.payload.status) }));
  const gradeColumns = dateRecords.grades.filter((r) => r.type === 'column');
  const gradeScores = dateRecords.grades.filter((r) => r.type === 'score');

  const moveMonth = (delta: number) => {
    let targetYear = year;
    let targetMonth = monthNumber + delta;
    while (targetMonth < 1) { targetMonth += 12; targetYear -= 1; }
    while (targetMonth > 12) { targetMonth -= 12; targetYear += 1; }
    setMonth(`${targetYear}/${pad(targetMonth)}`);
  };
  const goToday = () => {
    const today = todayJalaliLocal();
    setSelectedDateJalali(today);
    setMonth(monthKey(today));
  };
  const selectDay = (date: string) => {
    setSelectedDateJalali(date);
    setMonth(monthKey(date));
  };
  const addEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    await saveModuleRecord({
      moduleId: 'calendar',
      classId: activeClassId,
      dateJalali: selectedDateJalali,
      type: 'calendar-event',
      payload: { title: eventTitle.trim(), category: eventCategory },
    });
    setEventTitle('');
    setShowEventForm(false);
    notify('مناسبت به تقویم اضافه شد.', 'success');
  };

  const occasionNames = eventsForDate(selectedDateJalali);
  const hasDayData = dateRecords.attendance.length + dateRecords.periods.length +
    dateRecords.assignments.length + dateRecords.grades.length + dateRecords.tasks.length +
    dateRecords.events.length + occasionNames.length > 0;

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black"><CalendarDays className="h-6 w-6 text-blue-600" /> تقویم آموزشی</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">برنامه روزانه، حضور و غیاب، تکالیف و مناسبت‌ها در یک نگاه</p>
        </div>
        <div className="flex items-center gap-2">
          {classes.length > 1 && <select value={activeClassId} onChange={(e) => setActiveClassId(e.target.value)} className="max-w-40 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-900">{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
          <button onClick={goToday} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">امروز</button>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <button onClick={() => moveMonth(-1)} aria-label="ماه قبل" className="rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowRight className="h-5 w-5" /></button>
          <div className="text-center">
            <h2 className="text-base font-black">{JALALI_MONTHS[monthNumber - 1]} {toPersianDigits(year)}</h2>
            <p className="text-[11px] text-slate-500">{activeClass?.name ?? 'همه کلاس‌ها'}</p>
          </div>
          <button onClick={() => moveMonth(1)} aria-label="ماه بعد" className="rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowLeft className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day) => <div key={day} className="py-2 text-center text-[10px] font-bold text-slate-500 sm:text-xs">{day}</div>)}
          {calendarDays.map((cell) => {
            const selected = cell.date === selectedDateJalali;
            const today = cell.date === todayJalaliLocal();
            const occasions = eventsForDate(cell.date);
            const hasRecords = monthRecordDates.has(cell.date);
            return <button key={cell.date} onClick={() => selectDay(cell.date)} aria-pressed={selected}
              className={`relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border px-0.5 py-2 text-xs transition sm:min-h-16 sm:rounded-2xl ${selected ? 'border-blue-600 bg-blue-600 text-white shadow-sm' : cell.inMonth ? 'border-transparent text-slate-800 hover:border-blue-200 hover:bg-blue-50 dark:text-slate-100 dark:hover:bg-slate-800' : 'border-transparent text-slate-300 dark:text-slate-600'} ${today && !selected ? 'border-blue-500 bg-blue-50 font-black dark:bg-blue-950/40' : ''}`}>
              <span className="font-bold">{toPersianDigits(cell.day)}</span>
              <span className="flex h-1.5 items-center gap-0.5">
                {occasions.length > 0 && <i className={`h-1.5 w-1.5 rounded-full ${selected ? 'bg-amber-200' : 'bg-amber-500'}`} />}
                {hasRecords && <i className={`h-1.5 w-1.5 rounded-full ${selected ? 'bg-sky-200' : 'bg-sky-500'}`} />}
              </span>
            </button>;
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-500" /> مناسبت</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-sky-500" /> اطلاعات ثبت‌شده</span>
          <span className="text-slate-400">نقطه‌ها فقط وجود اطلاعات را نشان می‌دهند.</span>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-base font-black">{formatJalaliFull(selectedDateJalali)}</h2><p className="mt-0.5 text-xs text-slate-500">پرونده آموزشی این روز</p></div>
          <button onClick={() => setShowEventForm((v) => !v)} className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"><CalendarPlus className="h-4 w-4" /> افزودن مناسبت</button>
        </div>

        {showEventForm && <form onSubmit={addEvent} className="grid gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800 sm:grid-cols-[1fr_130px_auto]">
          <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="عنوان مناسبت یا رویداد..." className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900" />
          <select value={eventCategory} onChange={(e) => setEventCategory(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"><option>مدرسه</option><option>جلسه</option><option>امتحان</option><option>شخصی</option></select>
          <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white">ثبت رویداد</button>
        </form>}

        {occasionNames.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/20">
          <div className="mb-2 flex items-center gap-2 text-xs font-black text-amber-800 dark:text-amber-300"><CalendarDays className="h-4 w-4" /> مناسبت‌ها</div>
          {occasionNames.map((name, i) => <p key={i} className="py-0.5 text-xs text-amber-900 dark:text-amber-200">{name}</p>)}
        </div>}

        <div className="grid gap-3 sm:grid-cols-2">
          <InfoCard icon={<ClipboardCheck className="h-4 w-4" />} title="حضور و غیاب" count={dateRecords.attendance.length ? `${toPersianDigits(statusCounts.present)} حاضر • ${toPersianDigits(statusCounts.absent)} غایب` : 'ثبت نشده'} color="emerald" onOpen={() => navigate("/tools/attendance")}>
            {absentStudents.length ? absentStudents.map((s, i) => <p key={i}>{s.name} — {s.status === 'absent' ? 'غایب' : s.status === 'late' ? 'تأخیر' : 'موجه'}</p>) : dateRecords.attendance.length ? <p>غیبت یا تأخیر ثبت‌شده‌ای نیست.</p> : <p>برای این روز اطلاعاتی در حضور و غیاب ثبت نشده است.</p>}
          </InfoCard>
          <InfoCard icon={<BookOpen className="h-4 w-4" />} title="درس‌های تدریس‌شده" count={toPersianDigits(dateRecords.periods.length)} color="blue" onOpen={() => navigate("/tools/lesson-planner")}>
            {dateRecords.periods.length ? dateRecords.periods.map((r) => <p key={r.id}><b>زنگ {toPersianDigits(Number(r.payload.periodNumber ?? 1))} · {String(r.payload.subject ?? 'درس')}</b>{r.payload.topic ? ` — ${String(r.payload.topic)}` : ''}</p>) : <p>طرح درسی برای این روز ثبت نشده است.</p>}
          </InfoCard>
          <InfoCard icon={<ListTodo className="h-4 w-4" />} title="تکالیف" count={toPersianDigits(dateRecords.assignments.length)} color="violet" onOpen={() => navigate("/tools/lesson-planner")}>
            {dateRecords.assignments.length ? dateRecords.assignments.map((r) => <p key={r.id}>{String(r.payload.title ?? 'تکلیف بدون عنوان')} {r.payload.scope === 'specific' ? ' (اختصاصی)' : ''}</p>) : <p>تکلیفی برای این روز ثبت نشده است.</p>}
          </InfoCard>
          <InfoCard icon={<GraduationCap className="h-4 w-4" />} title="ارزشیابی و نمرات" count={toPersianDigits(gradeColumns.length)} color="amber" onOpen={() => navigate("/tools/gradebook")}>
            {gradeColumns.length ? gradeColumns.map((col) => {
              const scores = gradeScores.filter((s) => s.payload.columnId === col.id);
              return <p key={col.id}>{String(col.payload.title ?? 'ارزشیابی')} — {toPersianDigits(scores.length)} نمره ثبت‌شده</p>;
            }) : <p>ارزشیابی‌ای در این تاریخ ثبت نشده است.</p>}
          </InfoCard>
          <InfoCard icon={<Users className="h-4 w-4" />} title="کارهای معلم" count={toPersianDigits(dateRecords.tasks.length)} color="slate" onOpen={() => navigate("/tools/teacher-notes")}>
            {dateRecords.tasks.length ? dateRecords.tasks.map((r) => <p key={r.id}>{String(r.payload.title ?? 'کار بدون عنوان')} — {r.payload.done ? 'انجام‌شده' : 'در انتظار'}</p>) : <p>کاری با این تاریخ ثبت نشده است.</p>}
          </InfoCard>
          <InfoCard icon={<CalendarPlus className="h-4 w-4" />} title="رویدادهای ثبت‌شده" count={toPersianDigits(dateRecords.events.length)} color="pink">
            {dateRecords.events.length ? dateRecords.events.map((r) => <p key={r.id}>{String(r.payload.title ?? 'رویداد')} · {String(r.payload.category ?? 'مدرسه')}</p>) : <p>رویداد اختصاصی دیگری ثبت نشده است.</p>}
          </InfoCard>
        </div>
        {!hasDayData && <p className="text-center text-xs text-slate-400">هنوز اطلاعاتی برای این روز ثبت نشده است. با انتخاب روزهای دیگر، سوابق همان روز نمایش داده می‌شود.</p>}
      </section>
      <p className="text-[10px] leading-5 text-slate-400">مناسبت‌های قمری و تعطیلات متغیر در این نسخه به‌صورت خودکار محاسبه نمی‌شوند؛ برای جلوگیری از نمایش تاریخ نادرست، می‌توان آن‌ها را به‌عنوان رویداد اختصاصی ثبت کرد.</p>
    </div>
  );
};

const INFO_TONES: Record<string, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300',
  violet: 'bg-violet-50 text-violet-700 dark:bg-violet-950/30 dark:text-violet-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  pink: 'bg-pink-50 text-pink-700 dark:bg-pink-950/30 dark:text-pink-300',
};
const InfoCard: React.FC<{ icon: React.ReactNode; title: string; count: string; color: string; onOpen?: () => void; children: React.ReactNode }> = ({ icon, title, count, color, onOpen, children }) => (
  <div className="min-w-0 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
    <div className="mb-2 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs font-black">{icon}{title}</div>
      <span className={`rounded-lg px-2 py-1 text-[10px] font-bold ${INFO_TONES[color] ?? INFO_TONES.slate}`}>{count}</span>
    </div>
    <div className="space-y-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{children}</div>
    {onOpen && <button type="button" onClick={onOpen} className="mt-3 text-[10px] font-bold text-blue-600 hover:underline dark:text-blue-400">بازکردن بخش مربوطه ←</button>}
  </div>
);

// Shared Jalali conversion helpers keep date arithmetic independent from locale formatting.
const gregorianPartsToJalali = (y: number, m: number, d: number) => gregorianToJalali(y, m, d);
const todayJalaliLocal = () => todayJalali();
