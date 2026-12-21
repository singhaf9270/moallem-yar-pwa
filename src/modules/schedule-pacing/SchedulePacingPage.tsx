import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  CalendarDays,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  softDeleteModuleRecord,
  useModuleRecords,
} from '../../sdk/useModuleStore';
import { Card } from '../../sdk/ui/Primitives';
import { toPersianDigits } from '../../sdk/jalali';

const WEEKDAYS = [
  { id: 6, label: 'شنبه' },
  { id: 0, label: 'یکشنبه' },
  { id: 1, label: 'دوشنبه' },
  { id: 2, label: 'سه‌شنبه' },
  { id: 3, label: 'چهارشنبه' },
  { id: 4, label: 'پنج‌شنبه' },
];

export const SchedulePacingPage: React.FC = () => {
  const { classes, activeClass, activeClassId, setActiveClassId, navigate, notify } = useApp();
  const [tab, setTab] = useState<'schedule' | 'pacing'>('schedule');

  // فرم زنگ جدید در برنامه هفتگی (ذخیره با classId ثابت 'global-schedule')
  const [weekday, setWeekday] = useState<number>(() => {
    const d = new Date().getDay();
    return d === 5 ? 6 : d;
  });
  const [timeSlot, setTimeSlot] = useState('۰۸:۰۰ تا ۰۹:۳۰');
  const [slotClassId, setSlotClassId] = useState(activeClassId || '');
  const [slotNote, setSlotNote] = useState('');

  // فرم سرفصل بودجه‌بندی کتاب
  const [chapterTitle, setChapterTitle] = useState('');
  const [targetMonth, setTargetMonth] = useState('مهر');

  const scheduleRecs = useModuleRecords('schedule-pacing', 'global-schedule', { type: 'slot' });
  const pacingRecs = useModuleRecords('schedule-pacing', activeClassId, { type: 'syllabus' });

  const todayJsDay = new Date().getDay();

  const slotsByDay = useMemo(() => {
    const map = new Map<number, typeof scheduleRecs>();
    for (const r of scheduleRecs) {
      const d = Number(r.payload.weekday ?? 6);
      const list = map.get(d) ?? [];
      list.push(r);
      map.set(d, list);
    }
    return map;
  }, [scheduleRecs]);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenId = slotClassId || activeClassId || classes[0]?.id || '';
    const chosenCls = classes.find((c) => c.id === chosenId);
    if (!chosenCls && !slotNote.trim()) {
      notify('لطفاً یک کلاس انتخاب کنید یا عنوان جلسه را بنویسید.', 'warn');
      return;
    }
    await saveModuleRecord({
      moduleId: 'schedule-pacing',
      classId: 'global-schedule',
      type: 'slot',
      payload: {
        weekday,
        timeSlot: timeSlot.trim(),
        targetClassId: chosenCls?.id ?? '',
        title: chosenCls?.name ?? slotNote.trim(),
        note: chosenCls ? slotNote.trim() : '',
      },
    });
    setSlotNote('');
    notify('زنگ جدید به برنامه هفتگی اضافه شد.', 'success');
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassId || !chapterTitle.trim()) return;
    await saveModuleRecord({
      moduleId: 'schedule-pacing',
      classId: activeClassId,
      type: 'syllabus',
      payload: {
        title: chapterTitle.trim(),
        targetMonth,
        done: false,
      },
    });
    setChapterTitle('');
    notify('سرفصل به بودجه‌بندی کلاس اضافه شد.', 'success');
  };

  const toggleChapterDone = async (rec: (typeof pacingRecs)[0]) => {
    await saveModuleRecord({
      ...rec,
      payload: { ...rec.payload, done: !rec.payload.done },
    });
  };

  const doneCount = pacingRecs.filter((r) => Boolean(r.payload.done)).length;
  const pacingPct =
    pacingRecs.length > 0 ? Math.round((doneCount / pacingRecs.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <CalendarDays className="h-5 w-5 text-indigo-600" />
            برنامه هفتگی و بودجه‌بندی کتاب
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            مدیریت زنگ‌های هفته با پرش مستقیم به هر کلاس + پیگیری پیشرفت سرفصل‌های کتاب درسی
          </p>
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab('schedule')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              tab === 'schedule'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <CalendarDays className="h-4 w-4" /> برنامه هفتگی
          </button>
          <button
            type="button"
            onClick={() => setTab('pacing')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              tab === 'pacing'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <BookMarked className="h-4 w-4" /> بودجه‌بندی کتاب
          </button>
        </div>
      </div>

      {tab === 'schedule' ? (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleAddSlot} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <select
                value={weekday}
                onChange={(e) => setWeekday(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold sm:col-span-2 dark:border-slate-700 dark:bg-slate-800"
              >
                {WEEKDAYS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                placeholder="مثلاً: زنگ اول (۸:۰۰)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold sm:col-span-3 dark:border-slate-700 dark:bg-slate-800"
              />

              <select
                value={slotClassId || activeClassId}
                onChange={(e) => setSlotClassId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold sm:col-span-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">انتخاب کلاس...</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={slotNote}
                onChange={(e) => setSlotNote(e.target.value)}
                placeholder="یادداشت (مثلاً: آزمایشگاه)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-800"
              />

              <button
                type="submit"
                className="flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 sm:col-span-2"
              >
                <Plus className="h-4 w-4" /> افزودن
              </button>
            </form>
          </Card>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WEEKDAYS.map((day) => {
              const items = slotsByDay.get(day.id) ?? [];
              const isToday = day.id === todayJsDay;
              return (
                <Card
                  key={day.id}
                  className={`space-y-2.5 ${
                    isToday ? 'border-indigo-500 ring-2 ring-indigo-500/20' : ''
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="text-sm font-extrabold">{day.label}</span>
                    {isToday && (
                      <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        امروز
                      </span>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">زنگ ثبت‌نشده</p>
                  ) : (
                    <div className="space-y-2">
                      {items.map((sl) => (
                        <div
                          key={sl.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const cid = String(sl.payload.targetClassId ?? '');
                              if (cid) {
                                setActiveClassId(cid);
                                navigate('/tools/attendance');
                              }
                            }}
                            className="min-w-0 text-right"
                          >
                            <div className="truncate text-xs font-extrabold hover:text-indigo-600">
                              {String(sl.payload.title)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {String(sl.payload.timeSlot)}
                              {sl.payload.note ? ` • ${String(sl.payload.note)}` : ''}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => softDeleteModuleRecord(sl.id)}
                            className="shrink-0 rounded-lg p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {!activeClass ? (
            <Card className="py-8 text-center text-sm text-slate-500">
              ابتدا از نوار بالا یک کلاس انتخاب کنید تا بودجه‌بندی آن نمایش داده شود.
            </Card>
          ) : (
            <>
              <Card className="space-y-3">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span>پیشرفت بودجه‌بندی «{activeClass.name}»</span>
                  <span className="text-indigo-600 dark:text-indigo-400">
                    {toPersianDigits(pacingPct)}٪ ({toPersianDigits(doneCount)} از{' '}
                    {toPersianDigits(pacingRecs.length)} سرفصل)
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-indigo-600 to-teal-500 transition-all duration-300"
                    style={{ width: `${pacingPct}%` }}
                  />
                </div>

                <form onSubmit={handleAddChapter} className="flex flex-wrap gap-2 pt-2">
                  <input
                    type="text"
                    value={chapterTitle}
                    onChange={(e) => setChapterTitle(e.target.value)}
                    placeholder="عنوان فصل یا درس (مثلاً: فصل ۳ — کسرها و اعشار)"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <select
                    value={targetMonth}
                    onChange={(e) => setTargetMonth(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                  >
                    {['مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند', 'فروردین', 'اردیبهشت', 'خرداد'].map(
                      (m) => (
                        <option key={m} value={m}>
                          هدف: {m}
                        </option>
                      )
                    )}
                  </select>
                  <button
                    type="submit"
                    className="flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4" /> افزودن سرفصل
                  </button>
                </form>
              </Card>

              <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
                {pacingRecs.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    سرفصل‌های کتاب درسی را اینجا وارد کنید تا همیشه بدانید از بودجه‌بندی جلو هستید یا عقب.
                  </p>
                ) : (
                  pacingRecs.map((rec) => {
                    const done = Boolean(rec.payload.done);
                    return (
                      <div key={rec.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleChapterDone(rec)}
                          className="flex items-center gap-2.5 text-right"
                        >
                          {done ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                          ) : (
                            <Circle className="h-5 w-5 shrink-0 text-slate-300 dark:text-slate-600" />
                          )}
                          <div>
                            <div
                              className={`text-sm font-bold ${
                                done ? 'line-through text-slate-400' : ''
                              }`}
                            >
                              {String(rec.payload.title)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              زمان‌بندی هدف: {String(rec.payload.targetMonth ?? '—')}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => softDeleteModuleRecord(rec.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SchedulePacingPage;
