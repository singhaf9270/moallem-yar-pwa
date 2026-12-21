import React, { useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  ImageDown,
  MonitorPlay,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { Card } from '../../../../sdk/ui/Primitives';
import { toPersianDigits } from '../../../../sdk/jalali';
import { exportElementToPng, shareOrCopyText } from '../../../../sdk/export';
import { broadcastToPresenter } from '../../../../core/presenter/presenterChannel';
import { useApp } from '../../../../core/context/AppContext';
import { fmtNum, fmtSigned, simplifyFraction } from '../../sdk/mathEngine';

type PracticeTopic =
  | 'arithmetic'
  | 'multiplication'
  | 'fractions'
  | 'integers'
  | 'linear'
  | 'quadratic'
  | 'percent'
  | 'geometry';

type Difficulty = 'easy' | 'medium' | 'hard';

interface GeneratedQuestion {
  id: number;
  prompt: string;
  answer: string;
}

const TOPIC_OPTIONS: { id: PracticeTopic; label: string }[] = [
  { id: 'arithmetic', label: 'چهار عمل اصلی' },
  { id: 'multiplication', label: 'جدول ضرب و تقسیم' },
  { id: 'fractions', label: 'کسرها' },
  { id: 'integers', label: 'اعداد صحیح (+ / −)' },
  { id: 'linear', label: 'معادله خطی' },
  { id: 'quadratic', label: 'معادله درجه دوم' },
  { id: 'percent', label: 'درصد و تخفیف' },
  { id: 'geometry', label: 'محیط و مساحت' },
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateQuestions(
  topic: PracticeTopic,
  diff: Difficulty,
  count: number
): GeneratedQuestion[] {
  const list: GeneratedQuestion[] = [];
  for (let i = 1; i <= count; i++) {
    if (topic === 'arithmetic') {
      const max = diff === 'easy' ? 20 : diff === 'medium' ? 80 : 250;
      const a = randInt(5, max);
      const b = randInt(3, max);
      const isAdd = Math.random() > 0.45;
      if (isAdd) {
        list.push({
          id: i,
          prompt: `${toPersianDigits(a)} + ${toPersianDigits(b)} = ؟`,
          answer: toPersianDigits(a + b),
        });
      } else {
        const big = Math.max(a, b);
        const small = Math.min(a, b);
        list.push({
          id: i,
          prompt: `${toPersianDigits(big)} − ${toPersianDigits(small)} = ؟`,
          answer: toPersianDigits(big - small),
        });
      }
    } else if (topic === 'multiplication') {
      const max = diff === 'easy' ? 9 : diff === 'medium' ? 14 : 25;
      const a = randInt(2, max);
      const b = randInt(2, diff === 'easy' ? 9 : 12);
      if (Math.random() > 0.35) {
        list.push({
          id: i,
          prompt: `${toPersianDigits(a)} × ${toPersianDigits(b)} = ؟`,
          answer: toPersianDigits(a * b),
        });
      } else {
        list.push({
          id: i,
          prompt: `${toPersianDigits(a * b)} ÷ ${toPersianDigits(a)} = ؟`,
          answer: toPersianDigits(b),
        });
      }
    } else if (topic === 'fractions') {
      const d1 = diff === 'easy' ? randInt(2, 6) : randInt(2, 10);
      const d2 = diff === 'easy' ? d1 : randInt(2, 10);
      const n1 = randInt(1, d1 - 1);
      const n2 = randInt(1, d2 - 1);
      const isAdd = Math.random() > 0.35;
      if (isAdd) {
        const res = simplifyFraction(n1 * d2 + n2 * d1, d1 * d2);
        list.push({
          id: i,
          prompt: `${toPersianDigits(n1)}/${toPersianDigits(d1)} + ${toPersianDigits(n2)}/${toPersianDigits(d2)} = ؟`,
          answer:
            res.den === 1
              ? toPersianDigits(res.num)
              : `${toPersianDigits(res.num)}/${toPersianDigits(res.den)}`,
        });
      } else {
        const res = simplifyFraction(n1 * n2, d1 * d2);
        list.push({
          id: i,
          prompt: `${toPersianDigits(n1)}/${toPersianDigits(d1)} × ${toPersianDigits(n2)}/${toPersianDigits(d2)} = ؟`,
          answer:
            res.den === 1
              ? toPersianDigits(res.num)
              : `${toPersianDigits(res.num)}/${toPersianDigits(res.den)}`,
        });
      }
    } else if (topic === 'integers') {
      const lim = diff === 'easy' ? 10 : diff === 'medium' ? 25 : 50;
      const a = randInt(-lim, lim);
      const b = randInt(-lim, lim);
      const mode = diff === 'hard' && Math.random() > 0.5 ? 'mul' : 'add';
      if (mode === 'mul') {
        const x = randInt(-12, 12);
        const y = randInt(-9, 9);
        list.push({
          id: i,
          prompt: `(${fmtSigned(x, 0)}) × (${fmtSigned(y, 0)}) = ؟`,
          answer: fmtSigned(x * y, 0),
        });
      } else {
        list.push({
          id: i,
          prompt: `(${fmtSigned(a, 0)}) + (${fmtSigned(b, 0)}) = ؟`,
          answer: fmtSigned(a + b, 0),
        });
      }
    } else if (topic === 'linear') {
      const xAns = diff === 'easy' ? randInt(1, 9) : randInt(-8, 12);
      const a = randInt(2, diff === 'easy' ? 5 : 9);
      const b = randInt(1, 15);
      if (diff === 'hard') {
        const c = randInt(1, a - 1);
        const d = (a - c) * xAns + b;
        list.push({
          id: i,
          prompt: `معادله را حل کنید: ${toPersianDigits(a)}x + ${toPersianDigits(b)} = ${toPersianDigits(c)}x + ${fmtNum(d, 0)}`,
          answer: `x = ${fmtNum(xAns, 0)}`,
        });
      } else {
        const rhs = a * xAns + b;
        list.push({
          id: i,
          prompt: `مقدار x را بیابید: ${toPersianDigits(a)}x + ${toPersianDigits(b)} = ${fmtNum(rhs, 0)}`,
          answer: `x = ${fmtNum(xAns, 0)}`,
        });
      }
    } else if (topic === 'quadratic') {
      const r1 = randInt(diff === 'easy' ? 1 : -6, 7);
      const r2 = randInt(diff === 'easy' ? 1 : -6, 7);
      const b = -(r1 + r2);
      const c = r1 * r2;
      const bPart = b === 0 ? '' : b > 0 ? ` + ${toPersianDigits(b)}x` : ` − ${toPersianDigits(Math.abs(b))}x`;
      const cPart = c === 0 ? '' : c > 0 ? ` + ${toPersianDigits(c)}` : ` − ${toPersianDigits(Math.abs(c))}`;
      list.push({
        id: i,
        prompt: `ریشه‌های معادله را بیابید: x²${bPart}${cPart} = ۰`,
        answer: r1 === r2 ? `x = ${fmtNum(r1, 0)} (مضاعف)` : `x = ${fmtNum(r1, 0)} و ${fmtNum(r2, 0)}`,
      });
    } else if (topic === 'percent') {
      const percents = diff === 'easy' ? [10, 20, 25, 50] : [5, 15, 20, 30, 40, 75];
      const p = percents[randInt(0, percents.length - 1)];
      const base = randInt(2, 20) * (diff === 'hard' ? 25 : 20);
      list.push({
        id: i,
        prompt: `${toPersianDigits(p)} درصد عدد ${toPersianDigits(base)} چقدر است؟`,
        answer: fmtNum((p * base) / 100, 2),
      });
    } else {
      // محیط و مساحت
      const shapeKind = randInt(0, 2);
      const a = randInt(3, diff === 'easy' ? 10 : 18);
      const b = randInt(2, diff === 'easy' ? 8 : 14);
      if (shapeKind === 0) {
        list.push({
          id: i,
          prompt: `مساحت و محیط مستطیلی به طول ${toPersianDigits(a)} و عرض ${toPersianDigits(b)} چقدر است؟`,
          answer: `مساحت ${toPersianDigits(a * b)} • محیط ${toPersianDigits(2 * (a + b))}`,
        });
      } else if (shapeKind === 1) {
        const evenA = a % 2 === 0 ? a : a + 1;
        list.push({
          id: i,
          prompt: `مساحت مثلثی به قاعده ${toPersianDigits(evenA)} و ارتفاع ${toPersianDigits(b)} چقدر است؟`,
          answer: `${toPersianDigits((evenA * b) / 2)} واحد مربع`,
        });
      } else {
        list.push({
          id: i,
          prompt: `مساحت مربعی به ضلع ${toPersianDigits(a)} چقدر است؟`,
          answer: `${toPersianDigits(a * a)} واحد مربع`,
        });
      }
    }
  }
  return list;
}

export const QuickPracticeGenerator: React.FC = () => {
  const { activeClass, notify } = useApp();
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const [topic, setTopic] = useState<PracticeTopic>('linear');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [count, setCount] = useState<number>(6);
  const [showAnswers, setShowAnswers] = useState<boolean>(false);
  const [questions, setQuestions] = useState<GeneratedQuestion[]>(() =>
    generateQuestions('linear', 'medium', 6)
  );

  const regenerate = (t = topic, d = difficulty, c = count) => {
    setQuestions(generateQuestions(t, d, c));
  };

  const topicLabel = TOPIC_OPTIONS.find((x) => x.id === topic)?.label ?? 'تمرین ریاضی';

  const handleBroadcast = async () => {
    if (!sheetRef.current) return;
    const dataUrl = await toPng(sheetRef.current, { pixelRatio: 2, backgroundColor: '#ffffff' });
    broadcastToPresenter({
      kind: 'whiteboard',
      className: activeClass?.name,
      title: `تمرین سریع — ${topicLabel}`,
      data: { imageDataUrl: dataUrl },
    });
    notify('برگه تمرین روی پنجره ارائه پخش شد.', 'success');
  };

  const handleExportPng = async () => {
    if (!sheetRef.current) return;
    await exportElementToPng(sheetRef.current, `کاربرگ-ریاضی-${topic}.png`, false);
    notify('تصویر کاربرگ تمرین (PNG) دانلود شد.', 'success');
  };

  const handleCopyText = async () => {
    const lines = [
      `📝 تمرین سریع ریاضی — ${topicLabel}${activeClass ? ` (${activeClass.name})` : ''}`,
      '',
      ...questions.map((q) => `${toPersianDigits(q.id)}. ${q.prompt}`),
    ];
    if (showAnswers) {
      lines.push('', '✅ پاسخنامه:');
      questions.forEach((q) => lines.push(`${toPersianDigits(q.id)}) ${q.answer}`));
    }
    const res = await shareOrCopyText(lines.join('\n'), `تمرین ${topicLabel}`);
    notify(
      res === 'shared' ? 'سوالات ارسال شدند.' : 'متن سوالات کپی شد؛ آماده ارسال در شاد/تلگرام!',
      'success'
    );
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {TOPIC_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setTopic(opt.id);
                regenerate(opt.id, difficulty, count);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                topic === opt.id
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  ['easy', 'ساده'],
                  ['medium', 'متوسط'],
                  ['hard', 'چالشی'],
                ] as const
              ).map(([d, lbl]) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDifficulty(d);
                    regenerate(topic, d, count);
                  }}
                  className={`rounded-lg px-2.5 py-1 font-bold ${
                    difficulty === d ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <select
              value={count}
              onChange={(e) => {
                const c = Number(e.target.value);
                setCount(c);
                regenerate(topic, difficulty, c);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
            >
              {[4, 6, 8, 10, 12].map((n) => (
                <option key={n} value={n}>
                  {toPersianDigits(n)} سوال
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => regenerate()}
              className="flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              <RefreshCw className="h-3.5 w-3.5" /> سوالات جدید
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowAnswers((v) => !v)}
              className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                showAnswers
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {showAnswers ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {showAnswers ? 'پاسخنامه روشن' : 'نمایش پاسخنامه'}
            </button>
            <button
              type="button"
              onClick={handleBroadcast}
              className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              <MonitorPlay className="h-3.5 w-3.5" /> تخته ارائه
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              className="rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900"
              title="ذخیره کاربرگ PNG"
            >
              <ImageDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900"
              title="کپی متن سوالات"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* کاربرگ آماده نمایش و چاپ */}
      <div
        ref={sheetRef}
        className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <div className="text-base font-black text-slate-900">
              کاربرگ تمرین سریع — {topicLabel}
            </div>
            <div className="text-xs text-slate-500">
              {activeClass ? activeClass.name : 'آزمایشگاه ریاضی معلم‌یار'} • سطح:{' '}
              {difficulty === 'easy' ? 'ساده' : difficulty === 'medium' ? 'متوسط' : 'چالشی'}
            </div>
          </div>
          <span className="rounded-xl bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-700">
            {toPersianDigits(questions.length)} پرسش
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {questions.map((q) => (
            <div
              key={q.id}
              className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5"
            >
              <div className="flex items-start gap-2 text-sm font-extrabold text-slate-800">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-black text-white">
                  {toPersianDigits(q.id)}
                </span>
                <span className="leading-6">{q.prompt}</span>
              </div>
              {showAnswers && (
                <div className="mr-8 rounded-xl bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700">
                  پاسخ: {q.answer}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default QuickPracticeGenerator;
