import React, { useState } from 'react';
import { Card } from '../../../../sdk/ui/Primitives';
import { toPersianDigits } from '../../../../sdk/jalali';
import { fmtNum, lcm, simplifyFraction } from '../../sdk/mathEngine';
import { MathStage } from '../../sdk/MathStage';

type FracOp = '+' | '-' | '×' | '÷';
type FracShape = 'pie' | 'bar';

const FractionVisualSvg: React.FC<{
  num: number;
  den: number;
  color: string;
  mode: FracShape;
}> = ({ num, den, color, mode }) => {
  const safeDen = Math.max(1, den);
  const fullWholes = Math.floor(num / safeDen);
  const remainder = num % safeDen;
  const shapesCount = Math.max(1, fullWholes + (remainder > 0 ? 1 : 0));

  if (mode === 'bar') {
    return (
      <div className="space-y-2">
        {Array.from({ length: Math.min(3, shapesCount) }, (_, wIdx) => {
          const filledInThis = wIdx < fullWholes ? safeDen : remainder;
          return (
            <svg key={wIdx} viewBox="0 0 240 42" className="h-auto w-full">
              {Array.from({ length: safeDen }, (_, i) => {
                const segW = 232 / safeDen;
                return (
                  <rect
                    key={i}
                    x={4 + i * segW}
                    y={4}
                    width={Math.max(2, segW - 2)}
                    height={34}
                    rx="4"
                    fill={i < filledInThis ? color : '#f1f5f9'}
                    stroke="#cbd5e1"
                    strokeWidth="1.2"
                  />
                );
              })}
            </svg>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {Array.from({ length: Math.min(3, shapesCount) }, (_, wIdx) => {
        const filledInThis = wIdx < fullWholes ? safeDen : remainder;
        const cx = 60;
        const cy = 60;
        const r = 52;
        return (
          <svg key={wIdx} viewBox="0 0 120 120" className="h-28 w-28">
            {safeDen === 1 ? (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={filledInThis >= 1 ? color : '#f1f5f9'}
                stroke="#94a3b8"
                strokeWidth="1.5"
              />
            ) : (
              Array.from({ length: safeDen }, (_, i) => {
                const a1 = (i * 2 * Math.PI) / safeDen - Math.PI / 2;
                const a2 = ((i + 1) * 2 * Math.PI) / safeDen - Math.PI / 2;
                const x1 = cx + r * Math.cos(a1);
                const y1 = cy + r * Math.sin(a1);
                const x2 = cx + r * Math.cos(a2);
                const y2 = cy + r * Math.sin(a2);
                const large = a2 - a1 > Math.PI ? 1 : 0;
                return (
                  <path
                    key={i}
                    d={`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`}
                    fill={i < filledInThis ? color : '#f1f5f9'}
                    stroke="#ffffff"
                    strokeWidth="1.8"
                  />
                );
              })
            )}
            <circle cx={cx} cy={cy} r={r} fill="none" stroke="#94a3b8" strokeWidth="1.4" />
          </svg>
        );
      })}
    </div>
  );
};

export const FractionsLab: React.FC = () => {
  const [n1, setN1] = useState(3);
  const [d1, setD1] = useState(4);
  const [n2, setN2] = useState(1);
  const [d2, setD2] = useState(3);
  const [fracOp, setFracOp] = useState<FracOp>('+');
  const [fracShape, setFracShape] = useState<FracShape>('pie');
  const [hideAnswer, setHideAnswer] = useState(false);

  const val1 = n1 / d1;
  const val2 = n2 / d2;
  const cmpSign = Math.abs(val1 - val2) < 1e-9 ? '=' : val1 > val2 ? '>' : '<';
  const commonDen = lcm(d1, d2);
  const m1 = commonDen / d1;
  const m2 = commonDen / d2;

  let resNum = 0;
  let resDen = 1;
  let stepExplanation = '';
  if (fracOp === '+') {
    resNum = n1 * m1 + n2 * m2;
    resDen = commonDen;
    stepExplanation = `مخرج مشترک (${toPersianDigits(commonDen)}): (${toPersianDigits(
      n1 * m1
    )} + ${toPersianDigits(n2 * m2)}) ÷ ${toPersianDigits(commonDen)}`;
  } else if (fracOp === '-') {
    resNum = n1 * m1 - n2 * m2;
    resDen = commonDen;
    stepExplanation = `مخرج مشترک (${toPersianDigits(commonDen)}): (${toPersianDigits(
      n1 * m1
    )} − ${toPersianDigits(n2 * m2)}) ÷ ${toPersianDigits(commonDen)}`;
  } else if (fracOp === '×') {
    resNum = n1 * n2;
    resDen = d1 * d2;
    stepExplanation = `صورت در صورت و مخرج در مخرج: (${toPersianDigits(n1)}×${toPersianDigits(
      n2
    )}) ÷ (${toPersianDigits(d1)}×${toPersianDigits(d2)})`;
  } else {
    resNum = n1 * d2;
    resDen = Math.max(1, d1 * Math.max(1, n2));
    stepExplanation =
      n2 === 0
        ? 'تقسیم بر صفر تعریف نشده است!'
        : `کسر اول × معکوس کسر دوم: (${toPersianDigits(n1)}×${toPersianDigits(
            d2
          )}) ÷ (${toPersianDigits(d1)}×${toPersianDigits(n2)})`;
  }
  const simplifiedRes = simplifyFraction(resNum, resDen);

  return (
    <div className="space-y-4">
      <MathStage
        title="آزمایشگاه کسرها"
        filename="آزمایشگاه-کسرها.png"
        hideAnswer={hideAnswer}
        onToggleHideAnswer={() => setHideAnswer((v) => !v)}
        toolbarExtra={
          <>
            <button
              type="button"
              onClick={() => setFracShape('pie')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                fracShape === 'pie'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              دایره‌ای (پیتزا)
            </button>
            <button
              type="button"
              onClick={() => setFracShape('bar')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                fracShape === 'bar'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              نواری (مستطیلی)
            </button>
            <div className="mr-1 flex items-center gap-1">
              {(['+', '-', '×', '÷'] as const).map((op) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => setFracOp(op)}
                  className={`h-8 w-8 rounded-xl text-sm font-black ${
                    fracOp === op
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {op}
                </button>
              ))}
            </div>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-11">
            <div className="space-y-3 rounded-2xl bg-blue-50/60 p-4 text-center md:col-span-5">
              <div className="flex items-center justify-center gap-4">
                <div className="inline-flex flex-col items-center">
                  <span className="text-2xl font-black text-blue-700">{toPersianDigits(n1)}</span>
                  <span className="my-0.5 h-0.5 w-10 bg-blue-700" />
                  <span className="text-2xl font-black text-blue-700">{toPersianDigits(d1)}</span>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <div>اعشاری: {fmtNum(val1, 2)}</div>
                  <div>درصد: {fmtNum(val1 * 100, 1)}٪</div>
                </div>
              </div>
              <FractionVisualSvg num={n1} den={d1} color="#3b82f6" mode={fracShape} />
            </div>

            <div className="flex flex-col items-center justify-center gap-1 md:col-span-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-2xl font-black text-white">
                {hideAnswer ? '؟' : cmpSign}
              </div>
              <span className="text-[10px] font-bold text-slate-400">مقایسه</span>
            </div>

            <div className="space-y-3 rounded-2xl bg-emerald-50/60 p-4 text-center md:col-span-5">
              <div className="flex items-center justify-center gap-4">
                <div className="inline-flex flex-col items-center">
                  <span className="text-2xl font-black text-emerald-700">
                    {toPersianDigits(n2)}
                  </span>
                  <span className="my-0.5 h-0.5 w-10 bg-emerald-700" />
                  <span className="text-2xl font-black text-emerald-700">
                    {toPersianDigits(d2)}
                  </span>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <div>اعشاری: {fmtNum(val2, 2)}</div>
                  <div>درصد: {fmtNum(val2 * 100, 1)}٪</div>
                </div>
              </div>
              <FractionVisualSvg num={n2} den={d2} color="#10b981" mode={fracShape} />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-extrabold text-slate-800">
                حاصل عملیات:{' '}
                <span className="text-blue-700">
                  {toPersianDigits(n1)}/{toPersianDigits(d1)}
                </span>{' '}
                {fracOp}{' '}
                <span className="text-emerald-700">
                  {toPersianDigits(n2)}/{toPersianDigits(d2)}
                </span>{' '}
                ={' '}
                {hideAnswer ? (
                  <span className="rounded-lg bg-slate-200 px-3 py-0.5 text-slate-400">؟؟؟</span>
                ) : fracOp === '÷' && n2 === 0 ? (
                  <span className="text-rose-600">تعریف‌نشده</span>
                ) : (
                  <span className="rounded-xl bg-emerald-600 px-3 py-1 text-white">
                    {fmtNum(simplifiedRes.num, 0)}
                    {simplifiedRes.den !== 1 ? `/${toPersianDigits(simplifiedRes.den)}` : ''}
                  </span>
                )}
              </div>
              {!hideAnswer && (
                <span className="text-xs font-bold text-slate-500">{stepExplanation}</span>
              )}
            </div>
          </div>
        </div>
      </MathStage>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card className="space-y-2.5">
          <div className="text-xs font-extrabold text-blue-700 dark:text-blue-400">
            تنظیم کسر اول (آبی)
          </div>
          <div>
            <div className="flex justify-between text-xs font-bold">
              <span>صورت</span>
              <span>{toPersianDigits(n1)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={18}
              value={n1}
              onChange={(e) => setN1(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-bold">
              <span>مخرج</span>
              <span>{toPersianDigits(d1)}</span>
            </div>
            <input
              type="range"
              min={1}
              max={12}
              value={d1}
              onChange={(e) => setD1(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        </Card>

        <Card className="space-y-2.5">
          <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
            تنظیم کسر دوم (سبز)
          </div>
          <div>
            <div className="flex justify-between text-xs font-bold">
              <span>صورت</span>
              <span>{toPersianDigits(n2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={18}
              value={n2}
              onChange={(e) => setN2(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-bold">
              <span>مخرج</span>
              <span>{toPersianDigits(d2)}</span>
            </div>
            <input
              type="range"
              min={1}
              max={12}
              value={d2}
              onChange={(e) => setD2(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>
        </Card>
      </div>
    </div>
  );
};

export default FractionsLab;
