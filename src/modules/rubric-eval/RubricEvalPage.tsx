import React, { useMemo, useState } from 'react';
import { ListChecks, Plus, Save, Share2, Trash2 } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  softDeleteModuleRecord,
  useModuleRecords,
} from '../../sdk/useModuleStore';
import { Card, NoClassEmptyState, PrivacyValue } from '../../sdk/ui/Primitives';
import { formatJalaliShort, toPersianDigits, todayJalali } from '../../sdk/jalali';
import { shareOrCopyText } from '../../sdk/export';

interface RubricTemplate {
  id: string;
  name: string;
  criteria: string[];
}

const DEFAULT_TEMPLATES: RubricTemplate[] = [
  {
    id: 'reading',
    name: 'روان‌خوانی و املا (ابتدایی)',
    criteria: ['تلفظ صحیح و روان‌خوانی', 'رعایت علائم نگارشی و لحن', 'دقت و درست‌نویسی املا', 'خوش‌خطی و پاکیزگی دفتر'],
  },
  {
    id: 'presentation',
    name: 'ارائه کلاسی و پژوهش',
    criteria: ['تسلط بر موضوع', 'نظم و ساختار ارائه', 'خلاقیت و استفاده از مثال', 'پاسخگویی به پرسش‌ها'],
  },
  {
    id: 'essay',
    name: 'انشا و نویسندگی',
    criteria: ['انسجام متن و بندنویسی', 'دایره لغات و زیبایی جملات', 'رعایت قواعد املایی و نگارشی', 'خلاقیت و پردازش ایده'],
  },
  {
    id: 'lab',
    name: 'آزمایشگاه و کار عملی',
    criteria: ['رعایت ایمنی و نظم', 'دقت در اجرای مراحل', 'ثبت و تحلیل مشاهدات', 'همکاری تیمی'],
  },
];

const LEVELS = [
  { score: 4, label: 'خیلی خوب', cls: 'bg-emerald-600 text-white border-emerald-600' },
  { score: 3, label: 'خوب', cls: 'bg-blue-600 text-white border-blue-600' },
  { score: 2, label: 'قابل قبول', cls: 'bg-amber-500 text-white border-amber-500' },
  { score: 1, label: 'نیاز به تلاش', cls: 'bg-rose-600 text-white border-rose-600' },
] as const;

export const RubricEvalPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, notify } = useApp();
  const [templateId, setTemplateId] = useState<string>('reading');
  const [customCriteria, setCustomCriteria] = useState<string[]>([
    'تسلط علمی',
    'دقت در اجرا',
    'نظم و زمان‌بندی',
  ]);
  const [newCrit, setNewCrit] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [ratings, setRatings] = useState<Record<string, number>>({});

  const savedEvals = useModuleRecords('rubric-eval', activeClassId, { type: 'eval' });

  const studentById = useMemo(() => {
    const m = new Map<string, (typeof activeStudents)[0]>();
    activeStudents.forEach((s) => m.set(s.id, s));
    return m;
  }, [activeStudents]);

  const currentStudent =
    activeStudents.find((s) => s.id === selectedStudentId) ?? activeStudents[0] ?? null;

  if (!activeClass) return <NoClassEmptyState />;

  const activeTemplate =
    templateId === 'custom'
      ? { id: 'custom', name: 'روبریک سفارشی', criteria: customCriteria }
      : DEFAULT_TEMPLATES.find((t) => t.id === templateId) ?? DEFAULT_TEMPLATES[0];

  const criteria = activeTemplate.criteria;
  const ratedValues = criteria.map((c) => ratings[c] ?? 0).filter((v) => v > 0);
  const avg4 =
    ratedValues.length > 0
      ? ratedValues.reduce((a, b) => a + b, 0) / ratedValues.length
      : 0;
  const score20 = ratedValues.length > 0 ? Number(((avg4 / 4) * 20).toFixed(1)) : null;
  const descriptiveVerdict =
    avg4 >= 3.5
      ? 'خیلی خوب'
      : avg4 >= 2.7
      ? 'خوب'
      : avg4 >= 1.8
      ? 'قابل قبول'
      : avg4 > 0
      ? 'نیاز به تلاش'
      : '—';

  const handleSaveEval = async () => {
    if (!currentStudent || ratedValues.length === 0) {
      notify('لطفاً حداقل یک معیار را ارزیابی کنید.', 'warn');
      return;
    }
    await saveModuleRecord({
      moduleId: 'rubric-eval',
      classId: activeClassId,
      studentId: currentStudent.id,
      dateJalali: todayJalali(),
      type: 'eval',
      payload: {
        rubricName: activeTemplate.name,
        score20,
        descriptiveVerdict,
        ratings,
      },
    });
    setRatings({});
    notify(`ارزشیابی مهارتی «${currentStudent.fullName}» ثبت شد.`, 'success');
  };

  const handleShareFeedback = async () => {
    if (!currentStudent || ratedValues.length === 0) return;
    const details = criteria
      .map((c) => {
        const val = ratings[c];
        const lv = LEVELS.find((l) => l.score === val)?.label ?? 'ارزیابی‌نشده';
        return `• ${c}: ${lv}`;
      })
      .join('\n');

    const text = [
      `📋 بازخورد ارزشیابی مهارتی — ${currentStudent.fullName}`,
      `📚 عنوان: ${activeTemplate.name} (${activeClass.name})`,
      details,
      `✨ نتیجه کلی: ${descriptiveVerdict}${score20 !== null ? ` (${toPersianDigits(score20)} از ۲۰)` : ''}`,
    ].join('\n\n');

    const res = await shareOrCopyText(text, 'بازخورد مهارتی');
    notify(res === 'shared' ? 'بازخورد ارسال شد.' : 'متن بازخورد کپی شد.', 'success');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-extrabold">
          <ListChecks className="h-5 w-5 text-purple-600" />
          ارزشیابی روبریک و مهارتی
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          عالی برای ارزشیابی توصیفی ابتدایی، روان‌خوانی، املا، انشا، آزمایشگاه و ارائه کلاسی با تولید خودکار نمره و بازخورد
        </p>
      </div>

      {activeStudents.length === 0 ? (
        <Card className="py-8 text-center text-sm text-slate-500">
          ابتدا دانش‌آموزان کلاس را ثبت کنید.
        </Card>
      ) : (
        <>
          <Card className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold">انتخاب قالب روبریک</label>
                <select
                  value={templateId}
                  onChange={(e) => {
                    setTemplateId(e.target.value);
                    setRatings({});
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                >
                  {DEFAULT_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                  <option value="custom">روبریک سفارشی (معیارهای دلخواه من)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">دانش‌آموز</label>
                <select
                  value={currentStudent?.id ?? ''}
                  onChange={(e) => {
                    setSelectedStudentId(e.target.value);
                    setRatings({});
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                >
                  {activeStudents.map((s, idx) => (
                    <option key={s.id} value={s.id}>
                      {toPersianDigits(idx + 1)}. {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {templateId === 'custom' && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCrit}
                  onChange={(e) => setNewCrit(e.target.value)}
                  placeholder="افزودن معیار جدید (مثلاً: حفظ شعر، کار با ابزار)..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCrit.trim()) return;
                    setCustomCriteria((prev) => [...prev, newCrit.trim()]);
                    setNewCrit('');
                  }}
                  className="flex items-center gap-1 rounded-xl bg-purple-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-4 w-4" /> افزودن
                </button>
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              {criteria.map((crit) => (
                <div
                  key={crit}
                  className="flex flex-col gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-xs font-extrabold">{crit}</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LEVELS.map((lv) => {
                      const active = ratings[crit] === lv.score;
                      return (
                        <button
                          key={lv.score}
                          type="button"
                          onClick={() => setRatings((prev) => ({ ...prev, [crit]: lv.score }))}
                          className={`rounded-xl border px-2 py-1.5 text-[11px] font-bold transition ${
                            active
                              ? lv.cls
                              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {lv.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex items-center gap-3 text-xs">
                <span className="rounded-xl bg-purple-50 px-3 py-1.5 font-extrabold text-purple-700 dark:bg-purple-950/50 dark:text-purple-300">
                  نتیجه توصیفی: {descriptiveVerdict}
                </span>
                {score20 !== null && (
                  <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-extrabold dark:bg-slate-800">
                    معادل عددی: {toPersianDigits(score20)} از ۲۰
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleShareFeedback}
                  className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700"
                >
                  <Share2 className="h-4 w-4" /> کپی بازخورد
                </button>
                <button
                  type="button"
                  onClick={handleSaveEval}
                  className="flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-700"
                >
                  <Save className="h-4 w-4" /> ثبت ارزشیابی
                </button>
              </div>
            </div>
          </Card>

          {/* سوابق ارزشیابی‌های مهارتی */}
          <Card className="space-y-2">
            <div className="text-xs font-extrabold text-slate-500">
              ارزشیابی‌های ثبت‌شده ({toPersianDigits(savedEvals.length)})
            </div>
            {savedEvals.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">هنوز ارزشیابی ثبت نشده است.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...savedEvals].reverse().slice(0, 15).map((ev) => {
                  const stu = ev.studentId ? studentById.get(ev.studentId) : null;
                  return (
                    <div key={ev.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                      <div>
                        <span className="font-extrabold">{stu?.fullName ?? 'دانش‌آموز'}</span>
                        <span className="mr-2 text-slate-500">({String(ev.payload.rubricName)})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <PrivacyValue className="rounded-lg bg-purple-50 px-2 py-0.5 font-bold text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                          {String(ev.payload.descriptiveVerdict)}
                          {typeof ev.payload.score20 === 'number'
                            ? ` (${toPersianDigits(ev.payload.score20)})`
                            : ''}
                        </PrivacyValue>
                        {ev.dateJalali && (
                          <span className="text-[10px] text-slate-400">
                            {formatJalaliShort(ev.dateJalali)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => softDeleteModuleRecord(ev.id)}
                          className="rounded p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
};

export default RubricEvalPage;
