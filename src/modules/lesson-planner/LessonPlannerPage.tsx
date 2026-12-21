import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  ImageDown,
  Save,
  Share2,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { saveModuleRecord, useModuleRecords } from '../../sdk/useModuleStore';
import { Card, JalaliDateBar, NoClassEmptyState } from '../../sdk/ui/Primitives';
import { formatJalaliFull, toPersianDigits } from '../../sdk/jalali';
import { exportElementToPng, shareOrCopyText } from '../../sdk/export';

type HwStatus = 'done' | 'partial' | 'missing';

export const LessonPlannerPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, selectedDateJalali, notify } = useApp();
  const [topic, setTopic] = useState('');
  const [bookPages, setBookPages] = useState('');
  const [homeworkText, setHomeworkText] = useState('');
  const [nextExam, setNextExam] = useState('');
  const posterRef = useRef<HTMLDivElement | null>(null);

  const dayRecs = useModuleRecords('lesson-planner', activeClassId, {
    dateJalali: selectedDateJalali,
  });

  const planRec = useMemo(() => dayRecs.find((r) => r.type === 'session-plan'), [dayRecs]);
  const hwChecks = useMemo(() => {
    const map = new Map<string, HwStatus>();
    for (const r of dayRecs) {
      if (r.type === 'hw-check' && r.studentId) {
        map.set(r.studentId, (r.payload.status as HwStatus) || 'done');
      }
    }
    return map;
  }, [dayRecs]);

  useEffect(() => {
    setTopic(String(planRec?.payload.topic ?? ''));
    setBookPages(String(planRec?.payload.bookPages ?? ''));
    setHomeworkText(String(planRec?.payload.homeworkText ?? ''));
    setNextExam(String(planRec?.payload.nextExam ?? ''));
  }, [planRec?.id, selectedDateJalali, activeClassId]);

  if (!activeClass) return <NoClassEmptyState />;

  const handleSavePlan = async () => {
    await saveModuleRecord({
      id: `plan_${activeClassId}_${selectedDateJalali}`,
      moduleId: 'lesson-planner',
      classId: activeClassId,
      dateJalali: selectedDateJalali,
      type: 'session-plan',
      payload: { topic, bookPages, homeworkText, nextExam },
    });
    notify('طرح درس و تکلیف این جلسه ذخیره شد.', 'success');
  };

  const setStudentHw = async (studentId: string, status: HwStatus) => {
    await saveModuleRecord({
      id: `hw_${activeClassId}_${selectedDateJalali}_${studentId}`,
      moduleId: 'lesson-planner',
      classId: activeClassId,
      studentId,
      dateJalali: selectedDateJalali,
      type: 'hw-check',
      payload: { status },
    });
  };

  const handleShareText = async () => {
    await handleSavePlan();
    const lines = [
      `📚 خلاصه جلسه — ${activeClass.name}`,
      `📅 ${formatJalaliFull(selectedDateJalali)}`,
      topic ? `🔹 مبحث تدریس‌شده: ${topic}` : '',
      bookPages ? `📖 صفحات کتاب: ${bookPages}` : '',
      homeworkText ? `✍️ تکلیف جلسه آینده:\n${homeworkText}` : '',
      nextExam ? `📌 یادآور آزمون: ${nextExam}` : '',
    ].filter(Boolean);

    const res = await shareOrCopyText(lines.join('\n\n'), `خلاصه جلسه ${activeClass.name}`);
    notify(
      res === 'shared'
        ? 'خلاصه جلسه ارسال شد.'
        : 'خلاصه جلسه کپی شد؛ آماده پیست در شاد، ایتا یا تلگرام!',
      'success'
    );
  };

  const handleExportPoster = async () => {
    if (!posterRef.current) return;
    await handleSavePlan();
    const res = await exportElementToPng(
      posterRef.current,
      `خلاصه-جلسه-${selectedDateJalali.replace(/\//g, '-')}.png`,
      true
    );
    notify(
      res === 'shared' ? 'پوستر خلاصه جلسه به اشتراک گذاشته شد.' : 'پوستر خلاصه جلسه ذخیره شد.',
      'success'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <ClipboardList className="h-5 w-5 text-indigo-600" />
            طرح درس، تکالیف و گزارش جلسه
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ثبت مبحث و تکلیف هر جلسه + تولید متن و پوستر آماده ارسال برای گروه کلاس
          </p>
        </div>
        <JalaliDateBar />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* فرم طرح درس */}
        <Card className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold">مبحث تدریس‌شده امروز</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="مثلاً: حل معادلات درجه اول و تمرین‌های فصل ۲"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">صفحات کتاب / جزوه</label>
              <input
                type="text"
                value={bookPages}
                onChange={(e) => setBookPages(e.target.value)}
                placeholder="مثلاً: صفحه ۲۴ تا ۲۸"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">یادآور امتحان یا پرسش بعدی</label>
              <input
                type="text"
                value={nextExam}
                onChange={(e) => setNextExam(e.target.value)}
                placeholder="مثلاً: سه‌شنبه کوییز ۱۰ دقیقه‌ای"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">تکلیف جلسه آینده</label>
            <textarea
              rows={3}
              value={homeworkText}
              onChange={(e) => setHomeworkText(e.target.value)}
              placeholder="تمرین‌های صفحه ۲۹ (سوال ۱ تا ۵) در دفتر نوشته شود..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleSavePlan}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              <Save className="h-4 w-4" />
              ذخیره جلسه
            </button>
            <button
              type="button"
              onClick={handleShareText}
              className="flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              <Share2 className="h-4 w-4" />
              ارسال متن در پیام‌رسان
            </button>
            <button
              type="button"
              onClick={handleExportPoster}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
            >
              <ImageDown className="h-4 w-4" />
              ذخیره پوستر (PNG)
            </button>
          </div>
        </Card>

        {/* پیش‌نمایش کارت آماده انتشار برای والدین/دانش‌آموزان */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-500">پیش‌نمایش پوستر خلاصه جلسه:</div>
          <div
            ref={posterRef}
            className="rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-teal-600 p-6 text-white shadow-lg"
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/20 pb-3">
              <div>
                <div className="text-xs opacity-80">گزارش و تکلیف جلسه</div>
                <div className="text-lg font-black">{activeClass.name}</div>
              </div>
              <div className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
                {formatJalaliFull(selectedDateJalali)}
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
                <div className="mb-1 text-[11px] font-bold text-amber-200">مبحث تدریس‌شده</div>
                <div className="font-semibold">{topic || 'هنوز وارد نشده است'}</div>
                {bookPages && (
                  <div className="mt-1 text-xs opacity-85">صفحات کتاب: {bookPages}</div>
                )}
              </div>

              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
                <div className="mb-1 text-[11px] font-bold text-emerald-200">تکلیف جلسه آینده</div>
                <div className="whitespace-pre-line font-semibold">
                  {homeworkText || 'تکلیفی ثبت نشده است'}
                </div>
              </div>

              {nextExam && (
                <div className="rounded-2xl bg-amber-400/20 p-3 font-bold text-amber-100">
                  📌 یادآور آزمون: {nextExam}
                </div>
              )}
            </div>
            <div className="mt-4 text-left text-[10px] opacity-60">ساخته‌شده با معلم‌یار</div>
          </div>
        </div>
      </div>

      {/* چک‌لیست تحویل تکلیف دانش‌آموزان */}
      {activeStudents.length > 0 && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">چک‌لیست تحویل تکلیف این جلسه</h3>
            <span className="text-xs text-slate-500">
              تحویل کامل:{' '}
              {toPersianDigits(
                activeStudents.filter((s) => hwChecks.get(s.id) === 'done').length
              )}{' '}
              از {toPersianDigits(activeStudents.length)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {activeStudents.map((stu) => {
              const st = hwChecks.get(stu.id);
              return (
                <div
                  key={stu.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 dark:border-slate-800"
                >
                  <span className="truncate text-xs font-bold">{stu.fullName}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setStudentHw(stu.id, 'done')}
                      className={`rounded-lg p-1.5 ${
                        st === 'done'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                      title="کامل آورد"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentHw(stu.id, 'partial')}
                      className={`rounded-lg p-1.5 ${
                        st === 'partial'
                          ? 'bg-amber-500 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                      title="ناقص"
                    >
                      <AlertCircle className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentHw(stu.id, 'missing')}
                      className={`rounded-lg p-1.5 ${
                        st === 'missing'
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                      title="نیاورد"
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
};

export default LessonPlannerPage;
