import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CalendarDays,
  CheckCircle2,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Pencil,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  softDeleteModuleRecord,
  useModuleRecords,
} from '../../sdk/useModuleStore';
import { Card, Modal } from '../../sdk/ui/Primitives';
import { toEnglishDigits, toPersianDigits } from '../../sdk/jalali';
import {
  analyzeSmartBook,
  buildAutoChapters,
  getDefaultAcademicDates,
  type SmartBookPayload,
} from './smartPacingEngine';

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
  const [tab, setTab] = useState<'pacing' | 'schedule'>('pacing');

  // فرم برنامه هفتگی
  const [weekday, setWeekday] = useState<number>(() => {
    const d = new Date().getDay();
    return d === 5 ? 6 : d;
  });
  const [timeSlot, setTimeSlot] = useState('۰۸:۰۰ تا ۰۹:۳۰');
  const [slotClassId, setSlotClassId] = useState(activeClassId || '');
  const [slotNote, setSlotNote] = useState('');

  // مودال ساخت کتاب هوشمند جدید
  const defaultDates = useMemo(() => getDefaultAcademicDates(), []);
  const [addBookOpen, setAddBookOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bookTitle, setBookTitle] = useState('');
  const [bookTotalPages, setBookTotalPages] = useState('140');
  const [bookChapterCount, setBookChapterCount] = useState('7');
  const [bookChapterNamesText, setBookChapterNamesText] = useState('');
  const [bookStartDate, setBookStartDate] = useState(defaultDates.start);
  const [bookEndDate, setBookEndDate] = useState(defaultDates.end);
  const [bookCurrentPage, setBookCurrentPage] = useState('0');
  const [selectedBookId, setSelectedBookId] = useState<string>('');

  const scheduleRecs = useModuleRecords('schedule-pacing', 'global-schedule', { type: 'slot' });
  const bookRecs = useModuleRecords('schedule-pacing', activeClassId, { type: 'smart-book' });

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

  const activeBookRec =
    bookRecs.find((b) => b.id === selectedBookId) ?? bookRecs[0] ?? null;

  const activeBookPayload = activeBookRec
    ? (activeBookRec.payload as unknown as SmartBookPayload)
    : null;

  const activeAnalysis = useMemo(
    () => (activeBookPayload ? analyzeSmartBook(activeBookPayload) : null),
    [activeBookPayload]
  );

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

  const handleCreateSmartBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassId || !bookTitle.trim()) return;

    const total = Math.max(10, Number(toEnglishDigits(bookTotalPages)) || 120);
    const customTitles = bookChapterNamesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const chCount =
      customTitles.length > 0
        ? customTitles.length
        : Math.max(1, Number(toEnglishDigits(bookChapterCount)) || 6);

    const chapters = buildAutoChapters(total, chCount, customTitles);
    const curPage = Math.max(0, Math.min(total, Number(toEnglishDigits(bookCurrentPage)) || 0));

    const payload: SmartBookPayload = {
      title: bookTitle.trim(),
      totalPages: total,
      currentPage: curPage,
      startDateJalali: toEnglishDigits(bookStartDate.trim()) || defaultDates.start,
      endDateJalali: toEnglishDigits(bookEndDate.trim()) || defaultDates.end,
      chapters,
    };

    const id = await saveModuleRecord({
      ...(editingBookId ? { id: editingBookId } : {}),
      moduleId: 'schedule-pacing',
      classId: activeClassId,
      type: 'smart-book',
      payload: payload as unknown as Record<string, unknown>,
    });

    setSelectedBookId(id);
    setBookTitle('');
    setBookChapterNamesText('');
    setEditingBookId(null);
    setAddBookOpen(false);
    notify(editingBookId ? 'مشخصات کتاب اصلاح شد.' : 'بودجه‌بندی هوشمند کتاب با تقسیم‌بندی خودکار ماهانه ساخته شد!', 'success');
  };

  const updateCurrentPage = async (rec: (typeof bookRecs)[0], nextPage: number) => {
    const book = rec.payload as unknown as SmartBookPayload;
    const clamped = Math.max(0, Math.min(book.totalPages, Math.round(nextPage)));
    await saveModuleRecord({
      ...rec,
      payload: { ...rec.payload, currentPage: clamped },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <BookMarked className="h-5 w-5 text-indigo-600" />
            بودجه‌بندی هوشمند کتاب و برنامه هفتگی
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            محاسبه خودکار صفحه هدف امروز، تشخیص جلو/عقب بودن از سرفصل‌ها و تقسیم ماهانه کل سال تحصیلی
          </p>
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab('pacing')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              tab === 'pacing'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Sparkles className="h-4 w-4" /> بودجه‌بندی هوشمند
          </button>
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
        </div>
      </div>

      {tab === 'pacing' ? (
        <div className="space-y-4">
          {!activeClass ? (
            <Card className="py-8 text-center text-sm text-slate-500">
              ابتدا از نوار بالا یک کلاس انتخاب کنید تا بودجه‌بندی کتاب‌های آن نمایش داده شود.
            </Card>
          ) : (
            <>
              {/* تب کتاب‌های این کلاس (برای ابتدایی می‌توان ریاضی، فارسی، علوم و... را جدا تعریف کرد) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {bookRecs.map((b) => {
                    const p = b.payload as unknown as SmartBookPayload;
                    const active = b.id === activeBookRec?.id;
                    return (
                      <div
                        key={b.id}
                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                          active
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        <button type="button" onClick={() => setSelectedBookId(b.id)}>
                          {p.title}
                        </button>
                        {active && (
                          <button type="button" onClick={() => {
                            setEditingBookId(b.id);
                            setBookTitle(p.title);
                            setBookTotalPages(String(p.totalPages));
                            setBookCurrentPage(String(p.currentPage));
                            setBookStartDate(p.startDateJalali);
                            setBookEndDate(p.endDateJalali);
                            setBookChapterCount(String(p.chapters.length));
                            setBookChapterNamesText(p.chapters.map((chapter) => chapter.title).join('\n'));
                            setAddBookOpen(true);
                          }} className="rounded p-0.5 hover:bg-white/20" title="ویرایش مشخصات کتاب">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {active && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`کتاب «${p.title}» حذف شود؟`)) {
                                softDeleteModuleRecord(b.id);
                              }
                            }}
                            className="rounded p-0.5 hover:bg-white/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => { setEditingBookId(null); setBookTitle(''); setBookTotalPages('140'); setBookChapterCount('7'); setBookChapterNamesText(''); setBookStartDate(defaultDates.start); setBookEndDate(defaultDates.end); setBookCurrentPage('0'); setAddBookOpen(true); }}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  تعریف کتاب جدید
                </button>
              </div>

              {!activeBookRec || !activeBookPayload || !activeAnalysis ? (
                <Card className="py-10 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <div className="text-sm font-extrabold">هنوز کتابی برای این کلاس تعریف نشده است</div>
                  <p className="mx-auto max-w-md text-xs leading-6 text-slate-500">
                    فقط نام کتاب، تعداد صفحات و تعداد فصل‌ها را وارد کنید؛ معلم‌یار بر اساس تقویم سال تحصیلی ایران (با لحاظ تعطیلات نوروز و دی‌ماه) بودجه‌بندی ماهانه را می‌سازد و هر روز می‌گوید جلوترید یا عقب‌تر!
                  </p>
                  <button
                    type="button"
                    onClick={() => { setEditingBookId(null); setBookTitle(''); setBookTotalPages('140'); setBookChapterCount('7'); setBookChapterNamesText(''); setBookStartDate(defaultDates.start); setBookEndDate(defaultDates.end); setBookCurrentPage('0'); setAddBookOpen(true); }}
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    ساخت اولین بودجه‌بندی هوشمند
                  </button>
                </Card>
              ) : (
                <div className="space-y-4">
                  {/* کارت تحلیل زنده وضعیت بودجه‌بندی */}
                  <Card className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-black">{activeBookPayload.title}</h2>
                        <p className="text-xs text-slate-500">
                          بازه تدریس: {toPersianDigits(activeBookPayload.startDateJalali)} تا{' '}
                          {toPersianDigits(activeBookPayload.endDateJalali)}
                        </p>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                          activeAnalysis.status === 'ahead'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : activeAnalysis.status === 'behind'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                        }`}
                      >
                        {activeAnalysis.status === 'ahead' ? (
                          <TrendingUp className="h-4 w-4" />
                        ) : activeAnalysis.status === 'behind' ? (
                          <AlertTriangle className="h-4 w-4" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        {activeAnalysis.statusLabel}
                      </div>
                    </div>

                    {/* ۴ شاخص کلیدی */}
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                        <div className="text-[11px] text-slate-500">صفحه فعلی شما</div>
                        <div className="mt-1 text-lg font-black text-indigo-600 dark:text-indigo-400">
                          صفحه {toPersianDigits(activeBookPayload.currentPage)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {activeAnalysis.currentChapter?.title}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                        <div className="text-[11px] text-slate-500">هدف بودجه‌بندی امروز</div>
                        <div className="mt-1 text-lg font-black">
                          صفحه {toPersianDigits(activeAnalysis.expectedPage)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {activeAnalysis.expectedChapter?.title}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                        <div className="text-[11px] text-slate-500">سرعت پیشنهادی باقی‌مانده</div>
                        <div className="mt-1 text-lg font-black text-teal-600 dark:text-teal-400">
                          {toPersianDigits(activeAnalysis.recommendedPagesPerWeek)} صفحه/هفته
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {toPersianDigits(activeAnalysis.remainingWeeks)} هفته تا پایان
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                        <div className="text-[11px] text-slate-500">باقیمانده تا انتهای کتاب</div>
                        <div className="mt-1 text-lg font-black">
                          {toPersianDigits(activeAnalysis.remainingPages)} صفحه
                        </div>
                        <div className="text-[10px] text-slate-400">
                          از کل {toPersianDigits(activeBookPayload.totalPages)} صفحه
                        </div>
                      </div>
                    </div>

                    {/* نوار پیشرفت مقایسه‌ای (واقعی در برابر هدف امروز) */}
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-bold">
                        <span>پیشرفت واقعی: {toPersianDigits(activeAnalysis.actualPct)}٪</span>
                        <span className="text-slate-500">
                          مکان نشانگر خط‌چین = هدف امروز ({toPersianDigits(activeAnalysis.expectedPct)}٪)
                        </span>
                      </div>
                      <div className="relative h-4 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            activeAnalysis.status === 'behind'
                              ? 'bg-gradient-to-l from-rose-500 to-amber-500'
                              : 'bg-gradient-to-l from-indigo-600 to-emerald-500'
                          }`}
                          style={{ width: `${activeAnalysis.actualPct}%` }}
                        />
                        {/* نشانگر صفحه هدف امروز */}
                        <div
                          className="absolute bottom-0 top-0 w-1 bg-slate-900 dark:bg-white"
                          style={{ right: `min(calc(100% - 4px), ${activeAnalysis.expectedPct}%)` }}
                          title={`هدف امروز: صفحه ${toPersianDigits(activeAnalysis.expectedPage)}`}
                        />
                      </div>
                    </div>

                    {/* کنترل سریع به‌روزرسانی صفحه فعلی */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                      <span className="text-xs font-bold">به‌روزرسانی سریع صفحه تدریس‌شده:</span>
                      <div className="flex flex-1 items-center gap-2 sm:max-w-md">
                        <button
                          type="button"
                          onClick={() =>
                            updateCurrentPage(activeBookRec, activeBookPayload.currentPage - 1)
                          }
                          className="rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={activeBookPayload.totalPages}
                          value={activeBookPayload.currentPage}
                          onChange={(e) =>
                            updateCurrentPage(activeBookRec, Number(e.target.value))
                          }
                          className="flex-1 accent-indigo-600"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCurrentPage(activeBookRec, activeBookPayload.currentPage + 1)
                          }
                          className="rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateCurrentPage(activeBookRec, activeBookPayload.currentPage + 3)
                          }
                          className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-bold text-white"
                        >
                          +۳ ص
                        </button>
                      </div>
                    </div>
                  </Card>

                  {/* جدول تقسیم‌بندی خودکار ماهانه سال تحصیلی */}
                  <Card className="space-y-3">
                    <h3 className="text-sm font-extrabold">
                      تقسیم‌بندی هوشمند ماهانه (مهر تا اردیبهشت)
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {activeAnalysis.monthlyPlan.map((m) => {
                        const completed = activeBookPayload.currentPage >= m.endPage;
                        return (
                          <div
                            key={m.monthIndex}
                            className={`rounded-2xl border p-3 text-xs ${
                              m.isCurrentMonth
                                ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20 dark:bg-indigo-950/30'
                                : completed
                                ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                            }`}
                          >
                            <div className="flex items-center justify-between font-extrabold">
                              <span>{m.monthName}</span>
                              {m.isCurrentMonth && (
                                <span className="rounded-md bg-indigo-600 px-1.5 py-0.5 text-[10px] text-white">
                                  ماه جاری
                                </span>
                              )}
                              {!m.isCurrentMonth && completed && (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              )}
                            </div>
                            <div className="mt-1.5 text-sm font-black text-slate-800 dark:text-slate-100">
                              صفحه {toPersianDigits(m.startPage)} تا {toPersianDigits(m.endPage)}
                            </div>
                            <div className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                              {m.chaptersInMonth.join(' • ')}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Card>

                  {/* نقشه فصل‌های کتاب */}
                  <Card className="space-y-2.5">
                    <h3 className="text-sm font-extrabold">نقشه فصل‌های کتاب</h3>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeBookPayload.chapters.map((ch) => {
                        const chDone = activeBookPayload.currentPage >= ch.endPage;
                        const chActive =
                          activeBookPayload.currentPage >= ch.startPage &&
                          activeBookPayload.currentPage < ch.endPage;
                        return (
                          <div
                            key={ch.index}
                            className="flex items-center justify-between py-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${
                                  chDone
                                    ? 'bg-emerald-500'
                                    : chActive
                                    ? 'bg-indigo-600 animate-pulse'
                                    : 'bg-slate-300 dark:bg-slate-700'
                                }`}
                              />
                              <span className="font-bold">{ch.title}</span>
                              {chActive && (
                                <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                                  در حال تدریس
                                </span>
                              )}
                            </div>
                            <span className="font-semibold text-slate-500">
                              ص {toPersianDigits(ch.startPage)} تا {toPersianDigits(ch.endPage)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        /* تب برنامه هفتگی */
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
                placeholder="نام درس / یادداشت"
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
                                navigate('/tools/lesson-planner');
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
                          <div className="flex shrink-0 items-center gap-1">
                          <button type="button" onClick={async () => {
                            const nextTime = window.prompt('اصلاح ساعت زنگ', String(sl.payload.timeSlot ?? ''));
                            if (nextTime === null) return;
                            const nextNote = window.prompt('اصلاح یادداشت زنگ', String(sl.payload.note ?? ''));
                            if (nextNote === null) return;
                            await saveModuleRecord({ ...sl, payload: { ...sl.payload, timeSlot: nextTime.trim(), note: nextNote.trim() } });
                            notify('برنامه این زنگ اصلاح شد.', 'success');
                          }} className="rounded-lg p-1 text-slate-400 hover:text-blue-600" title="ویرایش زنگ">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => softDeleteModuleRecord(sl.id)}
                            className="shrink-0 rounded-lg p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* مودال تعریف کتاب هوشمند */}
      <Modal
        open={addBookOpen}
        onClose={() => { setAddBookOpen(false); setEditingBookId(null); }}
        title={editingBookId ? 'ویرایش مشخصات کتاب' : 'تعریف کتاب برای بودجه‌بندی هوشمند'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateSmartBook} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold">نام کتاب درسی</label>
            <input
              type="text"
              required
              autoFocus
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              placeholder="مثلاً: ریاضی پنجم یا علوم چهارم"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold">تعداد کل صفحات</label>
              <input
                type="text"
                inputMode="numeric"
                value={bookTotalPages}
                onChange={(e) => setBookTotalPages(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-center font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">تعداد فصل‌ها</label>
              <input
                type="text"
                inputMode="numeric"
                value={bookChapterCount}
                onChange={(e) => setBookChapterCount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-center font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">صفحه فعلی شما</label>
              <input
                type="text"
                inputMode="numeric"
                value={bookCurrentPage}
                onChange={(e) => setBookCurrentPage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-center font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold">شروع تدریس (شمسی)</label>
              <input
                type="text"
                dir="ltr"
                value={bookStartDate}
                onChange={(e) => setBookStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-center font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">پایان تدریس (شمسی)</label>
              <input
                type="text"
                dir="ltr"
                value={bookEndDate}
                onChange={(e) => setBookEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-center font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">
              نام فصل‌ها (اختیاری — هر فصل در یک خط؛ اگر خالی باشد خودکار شماره‌گذاری می‌شود):
            </label>
            <textarea
              rows={4}
              value={bookChapterNamesText}
              onChange={(e) => setBookChapterNamesText(e.target.value)}
              placeholder={'فصل ۱: عددنویسی و الگوها\nفصل ۲: کسر\nفصل ۳: نسبت و تناسب'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAddBookOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              {editingBookId ? 'ذخیره تغییرات' : 'ساخت بودجه‌بندی هوشمند'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default SchedulePacingPage;
