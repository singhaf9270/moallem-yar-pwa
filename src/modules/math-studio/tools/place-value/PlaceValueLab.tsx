import React, { useState } from 'react';
import { Dices, Minus, Plus } from 'lucide-react';
import { Card } from '../../../../sdk/ui/Primitives';
import { toEnglishDigits, toPersianDigits } from '../../../../sdk/jalali';
import { MathStage } from '../../sdk/MathStage';

const ONES_FA = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const TEENS_FA = [
  'ده',
  'یازده',
  'دوازده',
  'سیزده',
  'چهارده',
  'پانزده',
  'شانزده',
  'هفده',
  'هجده',
  'نوزده',
];
const TENS_FA = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS_FA = [
  '',
  'صد',
  'دویست',
  'سیصد',
  'چهارصد',
  'پانصد',
  'ششصد',
  'هفتصد',
  'هشتصد',
  'نهصد',
];

function threeDigitToPersian(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];
  if (h > 0) parts.push(HUNDREDS_FA[h]);
  if (rem >= 10 && rem < 20) {
    parts.push(TEENS_FA[rem - 10]);
  } else {
    const t = Math.floor(rem / 10);
    const o = rem % 10;
    if (t > 0) parts.push(TENS_FA[t]);
    if (o > 0) parts.push(ONES_FA[o]);
  }
  return parts.join(' و ');
}

function numberToPersianWords(num: number): string {
  if (num === 0) return 'صفر';
  const thousands = Math.floor(num / 1000);
  const rest = num % 1000;
  const parts: string[] = [];
  if (thousands > 0) {
    parts.push(thousands === 1 ? 'هزار' : `${threeDigitToPersian(thousands)} هزار`);
  }
  if (rest > 0) parts.push(threeDigitToPersian(rest));
  return parts.join(' و ');
}

export const PlaceValueLab: React.FC = () => {
  const [value, setValue] = useState<number>(2435);
  const [hideAnswer, setHideAnswer] = useState(false);

  const clamped = Math.max(0, Math.min(999999, Math.floor(value)));
  const digits = {
    hundredThousands: Math.floor(clamped / 100000) % 10,
    tenThousands: Math.floor(clamped / 10000) % 10,
    thousands: Math.floor(clamped / 1000) % 10,
    hundreds: Math.floor(clamped / 100) % 10,
    tens: Math.floor(clamped / 10) % 10,
    ones: clamped % 10,
  };

  const cols = [
    { key: 'hundredThousands', label: 'صدگان هزار', mult: 100000, val: digits.hundredThousands, bg: 'bg-purple-50 text-purple-800 border-purple-200' },
    { key: 'tenThousands', label: 'دهگان هزار', mult: 10000, val: digits.tenThousands, bg: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
    { key: 'thousands', label: 'یکان هزار', mult: 1000, val: digits.thousands, bg: 'bg-blue-50 text-blue-800 border-blue-200' },
    { key: 'hundreds', label: 'صدگان', mult: 100, val: digits.hundreds, bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    { key: 'tens', label: 'دهگان', mult: 10, val: digits.tens, bg: 'bg-amber-50 text-amber-800 border-amber-200' },
    { key: 'ones', label: 'یکان', mult: 1, val: digits.ones, bg: 'bg-rose-50 text-rose-800 border-rose-200' },
  ];

  const expandedParts = cols
    .filter((c) => c.val > 0)
    .map((c) => toPersianDigits((c.val * c.mult).toLocaleString('en-US')));

  const updateDigit = (mult: number, delta: number) => {
    const next = clamped + delta * mult;
    if (next >= 0 && next <= 999999) setValue(next);
  };

  return (
    <div className="space-y-4">
      <MathStage
        title="جدول ارزش مکانی و گسترده‌نویسی"
        filename="جدول-ارزش-مکانی.png"
        hideAnswer={hideAnswer}
        onToggleHideAnswer={() => setHideAnswer((v) => !v)}
        toolbarExtra={
          <button
            type="button"
            onClick={() => setValue(Math.floor(Math.random() * 9800) + 120)}
            className="flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300"
          >
            <Dices className="h-3.5 w-3.5" /> عدد تصادفی
          </button>
        }
      >
        <div className="space-y-5">
          {/* عدد بزرگ با جداکننده سه‌رقمی */}
          <div className="text-center">
            <div dir="ltr" className="font-mono text-4xl font-black tracking-wider text-slate-900 sm:text-5xl">
              {toPersianDigits(clamped.toLocaleString('en-US'))}
            </div>
            <div className="mt-1.5 text-sm font-extrabold text-blue-700">
              {hideAnswer ? 'به حروف بنویسید...' : numberToPersianWords(clamped)}
            </div>
          </div>

          {/* جدول ارزش مکانی دوطبقه‌ای (طبقه هزارها | طبقه یکی‌ها) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2" dir="ltr">
            <div className="overflow-hidden rounded-2xl border-2 border-blue-200">
              <div className="bg-blue-600 py-1.5 text-center text-xs font-black text-white">
                طبقه هزارها
              </div>
              <div className="grid grid-cols-3 divide-x divide-blue-100">
                {cols.slice(0, 3).map((c) => (
                  <div key={c.key} className="flex flex-col items-center p-3">
                    <span className="text-[10px] font-extrabold text-slate-500">{c.label}</span>
                    <span className="my-1.5 text-3xl font-black text-blue-800">
                      {toPersianDigits(c.val)}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => updateDigit(c.mult, 1)}
                        className="rounded-lg bg-slate-100 p-1 hover:bg-blue-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDigit(c.mult, -1)}
                        className="rounded-lg bg-slate-100 p-1 hover:bg-rose-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border-2 border-emerald-200">
              <div className="bg-emerald-600 py-1.5 text-center text-xs font-black text-white">
                طبقه یکی‌ها
              </div>
              <div className="grid grid-cols-3 divide-x divide-emerald-100">
                {cols.slice(3, 6).map((c) => (
                  <div key={c.key} className="flex flex-col items-center p-3">
                    <span className="text-[10px] font-extrabold text-slate-500">{c.label}</span>
                    <span className="my-1.5 text-3xl font-black text-emerald-800">
                      {toPersianDigits(c.val)}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => updateDigit(c.mult, 1)}
                        className="rounded-lg bg-slate-100 p-1 hover:bg-emerald-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDigit(c.mult, -1)}
                        className="rounded-lg bg-slate-100 p-1 hover:bg-rose-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* گسترده‌نویسی عدد */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
            <div className="mb-1 text-xs font-bold text-slate-500">گسترده‌نویسی عدد:</div>
            {hideAnswer ? (
              <div className="text-sm font-black text-slate-400">؟؟؟ + ؟؟؟ + ؟؟؟</div>
            ) : (
              <div dir="ltr" className="font-mono text-base font-black text-indigo-700">
                {expandedParts.length > 0 ? expandedParts.join(' + ') : '۰'}
              </div>
            )}
          </div>
        </div>
      </MathStage>

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-bold">ورود مستقیم عدد (۰ تا ۹۹۹٬۹۹۹):</label>
          <input
            type="text"
            inputMode="numeric"
            value={String(clamped)}
            onChange={(e) => {
              const parsed = Number(toEnglishDigits(e.target.value).replace(/[^\d]/g, ''));
              if (Number.isFinite(parsed)) setValue(Math.min(999999, parsed));
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-base font-black dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[345, 1024, 5608, 42070, 305412].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setValue(preset)}
              className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold hover:bg-blue-100 dark:bg-slate-800"
            >
              {toPersianDigits(preset.toLocaleString('en-US'))}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default PlaceValueLab;
