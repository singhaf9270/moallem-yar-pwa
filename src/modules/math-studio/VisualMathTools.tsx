import React, { useRef, useState } from 'react';
import {
  Clock,
  Dices,
  Eye,
  EyeOff,
  ImageDown,
  MonitorPlay,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { Card } from '../../sdk/ui/Primitives';
import { toPersianDigits } from '../../sdk/jalali';
import { exportElementToPng } from '../../sdk/export';
import { broadcastToPresenter } from '../../core/presenter/presenterChannel';
import { useApp } from '../../core/context/AppContext';
import {
  fmtNum,
  fmtSigned,
  formatPersianSpokenTime,
  lcm,
  simplifyFraction,
} from './mathEngine';

type VisualSubTab = 'fractions' | 'numberline' | 'clock';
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

  // حالت دایره‌ای (پیتزا)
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

export const VisualMathTools: React.FC = () => {
  const { activeClass, notify } = useApp();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [subTab, setSubTab] = useState<VisualSubTab>('fractions');
  const [hideAnswer, setHideAnswer] = useState(false);

  // ۱. آزمایشگاه کسرها
  const [n1, setN1] = useState(3);
  const [d1, setD1] = useState(4);
  const [n2, setN2] = useState(1);
  const [d2, setD2] = useState(3);
  const [fracOp, setFracOp] = useState<FracOp>('+');
  const [fracShape, setFracShape] = useState<FracShape>('pie');

  // ۲. محور اعداد صحیح
  const [nlStart, setNlStart] = useState(-3);
  const [nlJump1, setNlJump1] = useState(7);
  const [nlJump2, setNlJump2] = useState(-2);
  const [useSecondJump, setUseSecondJump] = useState(false);

  // ۳. ساعت آموزشی
  const [clockH, setClockH] = useState(3);
  const [clockM, setClockM] = useState(15);

  const handleBroadcast = async () => {
    if (!stageRef.current) return;
    const dataUrl = await toPng(stageRef.current, { pixelRatio: 2, backgroundColor: '#ffffff' });
    broadcastToPresenter({
      kind: 'whiteboard',
      className: activeClass?.name,
      title: 'ابزار بصری ریاضی',
      data: { imageDataUrl: dataUrl },
    });
    notify('تصویر آموزشی روی پنجره ارائه پخش شد.', 'success');
  };

  const handleExport = async () => {
    if (!stageRef.current) return;
    await exportElementToPng(stageRef.current, 'ابزار-بصری-ریاضی.png', false);
    notify('تصویر با کیفیت ذخیره شد.', 'success');
  };

  // محاسبات کسر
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

  // محاسبات محور اعداد
  const nlMid = nlStart + nlJump1;
  const nlEnd = useSecondJump ? nlMid + nlJump2 : nlMid;
  const nlMin = -12;
  const nlMax = 12;
  const nlToX = (v: number) => 28 + ((v - nlMin) / (nlMax - nlMin)) * 504;

  // محاسبات ساعت
  const hourAngleDeg = ((clockH % 12) + clockM / 60) * 30;
  const minAngleDeg = clockM * 6;
  const rawDiff = Math.abs(hourAngleDeg - minAngleDeg);
  const handsAngle = Math.min(rawDiff, 360 - rawDiff);

  const randomClock = () => {
    setClockH(Math.floor(Math.random() * 12) + 1);
    setClockM(Math.floor(Math.random() * 12) * 5);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['fractions', 'آزمایشگاه کسرها'],
              ['numberline', 'محور اعداد صحیح'],
              ['clock', 'ساعت آموزشی'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                subTab === id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHideAnswer((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
              hideAnswer
                ? 'bg-amber-500 text-white'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            {hideAnswer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {hideAnswer ? 'پاسخ مخفی' : 'مخفی کردن پاسخ'}
          </button>
          <button
            type="button"
            onClick={handleBroadcast}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <MonitorPlay className="h-3.5 w-3.5" />
            تخته ارائه
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
            title="ذخیره PNG"
          >
            <ImageDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ================= ۱. آزمایشگاه کسرها ================= */}
      {subTab === 'fractions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setFracShape('pie')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  fracShape === 'pie'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                نمایش دایره‌ای (پیتزا)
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
                نمایش نواری (مستطیلی)
              </button>
            </div>

            <div className="flex items-center gap-1">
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
          </div>

          <div
            ref={stageRef}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm"
          >
            <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-11">
              {/* کسر اول */}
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

              {/* علامت مقایسه در وسط */}
              <div className="flex flex-col items-center justify-center gap-1 md:col-span-1">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-2xl font-black text-white">
                  {hideAnswer ? '؟' : cmpSign}
                </div>
                <span className="text-[10px] font-bold text-slate-400">مقایسه</span>
              </div>

              {/* کسر دوم */}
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

            {/* نتیجه عملیات گام‌به‌گام */}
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

          {/* کنترل‌های تنظیم صورت و مخرج */}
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
      )}

      {/* ================= ۲. محور اعداد صحیح ================= */}
      {subTab === 'numberline' && (
        <div className="space-y-4">
          <div
            ref={stageRef}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm"
          >
            <div className="text-center text-lg font-black" dir="ltr">
              ({fmtSigned(nlStart, 0)}) {nlJump1 >= 0 ? '+' : '−'} {toPersianDigits(Math.abs(nlJump1))}
              {useSecondJump && (
                <>
                  {' '}
                  {nlJump2 >= 0 ? '+' : '−'} {toPersianDigits(Math.abs(nlJump2))}
                </>
              )}{' '}
              ={' '}
              <span className="rounded-xl bg-indigo-600 px-3 py-0.5 text-white">
                {hideAnswer ? '؟' : fmtSigned(nlEnd, 0)}
              </span>
            </div>

            <svg viewBox="0 0 560 175" className="h-auto w-full select-none">
              <defs>
                <marker id="arrowGreen" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M 0 0 L 8 4 L 0 8 z" fill="#059669" />
                </marker>
                <marker id="arrowRose" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M 0 0 L 8 4 L 0 8 z" fill="#e11d48" />
                </marker>
              </defs>

              {/* خط اصلی محور */}
              <line x1={14} y1={122} x2={546} y2={122} stroke="#334155" strokeWidth="2.5" />

              {/* تیک‌ها و اعداد */}
              {Array.from({ length: nlMax - nlMin + 1 }, (_, idx) => {
                const v = nlMin + idx;
                const x = nlToX(v);
                const isZero = v === 0;
                return (
                  <g key={v}>
                    <line
                      x1={x}
                      y1={isZero ? 110 : 116}
                      x2={x}
                      y2={isZero ? 134 : 128}
                      stroke={isZero ? '#1d4ed8' : '#64748b'}
                      strokeWidth={isZero ? 2.5 : 1.5}
                    />
                    <text
                      x={x}
                      y={152}
                      textAnchor="middle"
                      fontSize={isZero ? 12 : 10}
                      fontWeight={isZero ? 900 : 700}
                      fill={isZero ? '#1d4ed8' : '#475569'}
                    >
                      {fmtNum(v, 0)}
                    </text>
                  </g>
                );
              })}

              {/* نقطه شروع */}
              <circle cx={nlToX(nlStart)} cy={122} r="6.5" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />

              {/* کمان پرش اول */}
              {nlJump1 !== 0 && nlMid >= nlMin && nlMid <= nlMax && (() => {
                const x1 = nlToX(nlStart);
                const x2 = nlToX(nlMid);
                const midX = (x1 + x2) / 2;
                const ctrlY = 122 - Math.min(82, Math.abs(x2 - x1) * 0.45 + 24);
                const pos = nlJump1 > 0;
                return (
                  <g>
                    <path
                      d={`M ${x1} 116 Q ${midX} ${ctrlY} ${x2} 116`}
                      fill="none"
                      stroke={pos ? '#059669' : '#e11d48'}
                      strokeWidth="3"
                      markerEnd={pos ? 'url(#arrowGreen)' : 'url(#arrowRose)'}
                    />
                    <text
                      x={midX}
                      y={ctrlY + 18}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="900"
                      fill={pos ? '#047857' : '#be123c'}
                    >
                      {fmtSigned(nlJump1, 0)}
                    </text>
                  </g>
                );
              })()}

              {/* کمان پرش دوم */}
              {useSecondJump && nlJump2 !== 0 && nlEnd >= nlMin && nlEnd <= nlMax && (() => {
                const x1 = nlToX(nlMid);
                const x2 = nlToX(nlEnd);
                const midX = (x1 + x2) / 2;
                const ctrlY = 122 - Math.min(95, Math.abs(x2 - x1) * 0.45 + 36);
                const pos = nlJump2 > 0;
                return (
                  <g>
                    <path
                      d={`M ${x1} 116 Q ${midX} ${ctrlY} ${x2} 116`}
                      fill="none"
                      stroke={pos ? '#059669' : '#e11d48'}
                      strokeWidth="2.8"
                      strokeDasharray="6 3"
                      markerEnd={pos ? 'url(#arrowGreen)' : 'url(#arrowRose)'}
                    />
                    <text
                      x={midX}
                      y={ctrlY + 14}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="900"
                      fill={pos ? '#047857' : '#be123c'}
                    >
                      {fmtSigned(nlJump2, 0)}
                    </text>
                  </g>
                );
              })()}

              {/* نقطه پایان */}
              {!hideAnswer && nlEnd >= nlMin && nlEnd <= nlMax && (
                <circle cx={nlToX(nlEnd)} cy={122} r="7.5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2.5" />
              )}
            </svg>
          </div>

          <Card className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <div className="mb-1 flex justify-between text-xs font-bold">
                <span>نقطه شروع (آبی)</span>
                <span className="text-blue-600">{fmtSigned(nlStart, 0)}</span>
              </div>
              <input
                type="range"
                min={-10}
                max={10}
                value={nlStart}
                onChange={(e) => setNlStart(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs font-bold">
                <span>حرکت اول (+ راست / − چپ)</span>
                <span className={nlJump1 >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                  {fmtSigned(nlJump1, 0)}
                </span>
              </div>
              <input
                type="range"
                min={-10}
                max={10}
                value={nlJump1}
                onChange={(e) => setNlJump1(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
            <div className="space-y-1">
              <label className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={useSecondJump}
                    onChange={(e) => setUseSecondJump(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  حرکت دوم
                </span>
                {useSecondJump && <span>{fmtSigned(nlJump2, 0)}</span>}
              </label>
              {useSecondJump && (
                <input
                  type="range"
                  min={-8}
                  max={8}
                  value={nlJump2}
                  onChange={(e) => setNlJump2(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              )}
            </div>
          </Card>
        </div>
      )}

      {/* ================= ۳. ساعت آموزشی تعاملی ================= */}
      {subTab === 'clock' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div
              ref={stageRef}
              className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm"
            >
              <svg viewBox="0 0 240 240" className="h-64 w-64 select-none">
                <circle cx={120} cy={120} r={108} fill="#f8fafc" stroke="#1e293b" strokeWidth="5" />
                <circle cx={120} cy={120} r={100} fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />

                {/* تیک‌های دقیقه و ساعت */}
                {Array.from({ length: 60 }, (_, i) => {
                  const ang = (i * 6 - 90) * (Math.PI / 180);
                  const isHour = i % 5 === 0;
                  const r1 = isHour ? 86 : 93;
                  const r2 = 98;
                  return (
                    <line
                      key={i}
                      x1={120 + r1 * Math.cos(ang)}
                      y1={120 + r1 * Math.sin(ang)}
                      x2={120 + r2 * Math.cos(ang)}
                      y2={120 + r2 * Math.sin(ang)}
                      stroke={isHour ? '#0f172a' : '#94a3b8'}
                      strokeWidth={isHour ? 2.5 : 1}
                    />
                  );
                })}

                {/* اعداد ۱ تا ۱۲ */}
                {Array.from({ length: 12 }, (_, idx) => {
                  const num = idx + 1;
                  const ang = (num * 30 - 90) * (Math.PI / 180);
                  return (
                    <text
                      key={num}
                      x={120 + 73 * Math.cos(ang)}
                      y={120 + 73 * Math.sin(ang) + 5}
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="900"
                      fill="#0f172a"
                    >
                      {toPersianDigits(num)}
                    </text>
                  );
                })}

                {/* عقربه ساعت‌شمار */}
                {(() => {
                  const rad = ((hourAngleDeg - 90) * Math.PI) / 180;
                  return (
                    <line
                      x1={120}
                      y1={120}
                      x2={120 + 50 * Math.cos(rad)}
                      y2={120 + 50 * Math.sin(rad)}
                      stroke="#1d4ed8"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                  );
                })()}

                {/* عقربه دقیقه‌شمار */}
                {(() => {
                  const rad = ((minAngleDeg - 90) * Math.PI) / 180;
                  return (
                    <line
                      x1={120}
                      y1={120}
                      x2={120 + 76 * Math.cos(rad)}
                      y2={120 + 76 * Math.sin(rad)}
                      stroke="#e11d48"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  );
                })()}

                <circle cx={120} cy={120} r="6" fill="#0f172a" />
              </svg>

              <div className="mt-3 text-center">
                {hideAnswer ? (
                  <div className="rounded-xl bg-slate-100 px-5 py-2 text-lg font-black text-slate-400">
                    ساعت چند است؟
                  </div>
                ) : (
                  <>
                    <div dir="ltr" className="font-mono text-3xl font-black text-slate-900">
                      {toPersianDigits(String(clockH).padStart(2, '0'))}:
                      {toPersianDigits(String(clockM).padStart(2, '0'))}
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-blue-700">
                      {formatPersianSpokenTime(clockH, clockM)}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      زاویه بین دو عقربه: {fmtNum(handsAngle, 1)} درجه
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Clock className="h-4 w-4 text-blue-600" />
                  تنظیم عقربه‌های ساعت
                </span>
                <button
                  type="button"
                  onClick={randomClock}
                  className="flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300"
                >
                  <Dices className="h-3.5 w-3.5" /> ساعت تصادفی
                </button>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-bold">
                  <span className="text-blue-600">عقربه ساعت‌شمار (آبی)</span>
                  <span>{toPersianDigits(clockH)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={23}
                  value={clockH}
                  onChange={(e) => setClockH(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-bold">
                  <span className="text-rose-600">عقربه دقیقه‌شمار (قرمز)</span>
                  <span>{toPersianDigits(clockM)} دقیقه</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={59}
                  value={clockM}
                  onChange={(e) => setClockM(Number(e.target.value))}
                  className="w-full accent-rose-600"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  ['+۵ دقیقه', 5],
                  ['+۱۵ دقیقه (ربع)', 15],
                  ['+۳۰ دقیقه (نیم)', 30],
                  ['+۱ ساعت', 60],
                ].map(([lbl, delta]) => (
                  <button
                    key={String(lbl)}
                    type="button"
                    onClick={() => {
                      const totalMin = (clockH * 60 + clockM + Number(delta)) % (24 * 60);
                      setClockH(Math.floor(totalMin / 60));
                      setClockM(totalMin % 60);
                    }}
                    className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-blue-100 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
