import React, { useMemo, useRef, useState } from 'react';
import { Dices, Eye, EyeOff, ImageDown, MonitorPlay } from 'lucide-react';
import { toPng } from 'html-to-image';
import { Card } from '../../../../sdk/ui/Primitives';
import { toEnglishDigits, toPersianDigits } from '../../../../sdk/jalali';
import { exportElementToPng } from '../../../../sdk/export';
import { broadcastToPresenter } from '../../../../core/presenter/presenterChannel';
import { useApp } from '../../../../core/context/AppContext';
import { fmtNum, gcd, getDivisors, lcm, primeFactors } from '../../sdk/mathEngine';

type SolverMode = 'linear' | 'quadratic' | 'primes';

export const EquationSolver: React.FC = () => {
  const { activeClass, notify } = useApp();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<SolverMode>('linear');
  const [hideAnswer, setHideAnswer] = useState(false);

  // ۱. معادله خطی: ax + b = cx + d
  const [la, setLa] = useState(3);
  const [lb, setLb] = useState(4);
  const [lc, setLc] = useState(1);
  const [ld, setLd] = useState(10);

  // ۲. معادله درجه دوم: ax^2 + bx + c = 0
  const [qa, setQa] = useState(1);
  const [qb, setQb] = useState(-5);
  const [qc, setQc] = useState(6);

  // ۳. تجزیه، ب.م.م و ک.م.م
  const [num1Str, setNum1Str] = useState('36');
  const [num2Str, setNum2Str] = useState('48');

  const handleBroadcast = async () => {
    if (!stageRef.current) return;
    const dataUrl = await toPng(stageRef.current, { pixelRatio: 2, backgroundColor: '#ffffff' });
    broadcastToPresenter({
      kind: 'whiteboard',
      className: activeClass?.name,
      title: 'ترازوی معادله و حل گام‌به‌گام',
      data: { imageDataUrl: dataUrl },
    });
    notify('صفحه حل معادله روی پنجره ارائه پخش شد.', 'success');
  };

  const handleExport = async () => {
    if (!stageRef.current) return;
    await exportElementToPng(stageRef.current, 'حل-معادله-معلم-یار.png', false);
    notify('تصویر حل گام‌به‌گام ذخیره شد.', 'success');
  };

  // حل خطی
  const linearSolution = useMemo(() => {
    const coef = la - lc;
    const rhs = ld - lb;
    const steps: string[] = [];
    if (lc !== 0) {
      steps.push(
        `۱. انتقال جمله‌های x به یک طرف: (${fmtNum(la)} − ${fmtNum(lc)})x = ${fmtNum(ld)} − ${fmtNum(lb)}`
      );
    } else {
      steps.push(`۱. انتقال عدد معلوم به طرف دیگر: ${fmtNum(la)}x = ${fmtNum(ld)} − ${fmtNum(lb)}`);
    }
    steps.push(`۲. ساده‌سازی دو طرف: ${fmtNum(coef)}x = ${fmtNum(rhs)}`);

    if (coef === 0) {
      return {
        steps,
        verdict: rhs === 0 ? 'بی‌شمار جواب (اتحاد)' : 'بدون جواب (معادله ناممکن)',
      };
    }
    const xVal = rhs / coef;
    steps.push(`۳. تقسیم دو طرف بر ضریب x (${fmtNum(coef)}): x = ${fmtNum(rhs)} ÷ ${fmtNum(coef)}`);
    return {
      steps,
      verdict: `x = ${fmtNum(xVal, 2)}`,
    };
  }, [la, lb, lc, ld]);

  // حل درجه دوم
  const quadSolution = useMemo(() => {
    if (qa === 0) {
      return {
        delta: null as number | null,
        status: 'ضریب a نمی‌تواند صفر باشد (معادله خطی می‌شود).',
        roots: [] as number[],
        vertex: null as { h: number; k: number } | null,
        sum: null as number | null,
        prod: null as number | null,
      };
    }
    const delta = qb * qb - 4 * qa * qc;
    const h = -qb / (2 * qa);
    const k = qa * h * h + qb * h + qc;
    const sum = -qb / qa;
    const prod = qc / qa;

    if (delta > 0) {
      const sq = Math.sqrt(delta);
      const x1 = (-qb + sq) / (2 * qa);
      const x2 = (-qb - sq) / (2 * qa);
      return {
        delta,
        status: 'دلتا مثبت است (Δ > ۰) ← دارای دو ریشه حقیقی متمایز',
        roots: [x1, x2],
        vertex: { h, k },
        sum,
        prod,
      };
    }
    if (delta === 0) {
      const x = -qb / (2 * qa);
      return {
        delta,
        status: 'دلتا صفر است (Δ = ۰) ← دارای یک ریشه مضاعف',
        roots: [x],
        vertex: { h, k },
        sum,
        prod,
      };
    }
    return {
      delta,
      status: 'دلتا منفی است (Δ < ۰) ← بدون ریشه حقیقی',
      roots: [] as number[],
      vertex: { h, k },
      sum,
      prod,
    };
  }, [qa, qb, qc]);

  // اعداد اول، ب.م.م و ک.م.م
  const num1 = Math.max(1, Math.min(99999, Number(toEnglishDigits(num1Str)) || 1));
  const num2 = Math.max(1, Math.min(99999, Number(toEnglishDigits(num2Str)) || 1));
  const pf1 = useMemo(() => primeFactors(num1), [num1]);
  const pf2 = useMemo(() => primeFactors(num2), [num2]);
  const div1 = useMemo(() => getDivisors(num1), [num1]);
  const div2 = useMemo(() => getDivisors(num2), [num2]);
  const gVal = gcd(num1, num2);
  const lVal = lcm(num1, num2);

  const randomLinear = () => {
    const xAns = Math.floor(Math.random() * 9) + 1;
    const c = Math.floor(Math.random() * 3) + 1;
    const a = c + Math.floor(Math.random() * 3) + 1;
    const b = Math.floor(Math.random() * 8) + 1;
    const d = (a - c) * xAns + b;
    setLa(a);
    setLb(b);
    setLc(c);
    setLd(d);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['linear', 'ترازوی معادله خطی'],
              ['quadratic', 'معادله درجه دوم (دلتا)'],
              ['primes', 'تجزیه، ب.م.م و ک.م.م'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                mode === id
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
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
            {hideAnswer ? 'حل مخفی' : 'مخفی کردن حل'}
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
          >
            <ImageDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ================= ۱. ترازوی معادله خطی ================= */}
      {mode === 'linear' && (
        <div className="space-y-4">
          <div
            ref={stageRef}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm"
          >
            <div className="text-center">
              <div className="text-xs font-bold text-slate-400">معادله خطی روی دو کفه ترازو</div>
              <div dir="ltr" className="mt-1 font-mono text-2xl font-black text-purple-700 sm:text-3xl">
                {fmtNum(la)}x {lb >= 0 ? `+ ${fmtNum(lb)}` : `− ${fmtNum(Math.abs(lb))}`} ={' '}
                {lc !== 0 ? `${fmtNum(lc)}x ` : ''}
                {lc !== 0
                  ? ld >= 0
                    ? `+ ${fmtNum(ld)}`
                    : `− ${fmtNum(Math.abs(ld))}`
                  : fmtNum(ld)}
              </div>
            </div>

            {/* ترازوی SVG */}
            <svg viewBox="0 0 460 155" className="mx-auto h-auto w-full max-w-lg select-none">
              {/* پایه ترازو */}
              <polygon points="210,145 250,145 230,108" fill="#475569" />
              <rect x="195" y="143" width="70" height="8" rx="4" fill="#334155" />
              {/* میله افقی متعادل */}
              <line x1="70" y1="108" x2="390" y2="108" stroke="#1e293b" strokeWidth="5" strokeLinecap="round" />
              <circle cx="230" cy="108" r="6" fill="#7c3aed" />

              {/* کفه چپ */}
              <rect x="52" y="96" width="128" height="10" rx="5" fill="#7c3aed" />
              {/* کفه راست */}
              <rect x="280" y="96" width="128" height="10" rx="5" fill="#2563eb" />

              {/* وزنه‌های کفه چپ */}
              <g>
                {Array.from({ length: Math.min(5, Math.max(0, Math.round(Math.abs(la)))) }, (_, i) => (
                  <g key={`lx_${i}`}>
                    <rect
                      x={58 + i * 24}
                      y={66}
                      width={20}
                      height={28}
                      rx="4"
                      fill={la >= 0 ? '#8b5cf6' : '#f43f5e'}
                    />
                    <text x={68 + i * 24} y={84} textAnchor="middle" fontSize="11" fontWeight="900" fill="#ffffff">
                      x
                    </text>
                  </g>
                ))}
                {lb !== 0 && (
                  <g>
                    <rect x={58} y={32} width={54} height={26} rx="6" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.5" />
                    <text x={85} y={49} textAnchor="middle" fontSize="11" fontWeight="900" fill="#92400e">
                      {lb > 0 ? `+${fmtNum(lb)}` : fmtNum(lb)}
                    </text>
                  </g>
                )}
              </g>

              {/* وزنه‌های کفه راست */}
              <g>
                {Array.from({ length: Math.min(5, Math.max(0, Math.round(Math.abs(lc)))) }, (_, i) => (
                  <g key={`rx_${i}`}>
                    <rect
                      x={286 + i * 24}
                      y={66}
                      width={20}
                      height={28}
                      rx="4"
                      fill={lc >= 0 ? '#3b82f6' : '#f43f5e'}
                    />
                    <text x={296 + i * 24} y={84} textAnchor="middle" fontSize="11" fontWeight="900" fill="#ffffff">
                      x
                    </text>
                  </g>
                ))}
                {ld !== 0 && (
                  <g>
                    <rect x={286} y={32} width={58} height={26} rx="6" fill="#dcfce7" stroke="#10b981" strokeWidth="1.5" />
                    <text x={315} y={49} textAnchor="middle" fontSize="11" fontWeight="900" fill="#065f46">
                      {ld > 0 ? `+${fmtNum(ld)}` : fmtNum(ld)}
                    </text>
                  </g>
                )}
              </g>
            </svg>

            {!hideAnswer ? (
              <div className="space-y-2 rounded-2xl bg-purple-50/70 p-4 text-xs">
                {linearSolution.steps.map((st, idx) => (
                  <div key={idx} className="font-bold text-slate-700">
                    {st}
                  </div>
                ))}
                <div className="pt-1 text-base font-black text-purple-700" dir="ltr">
                  {linearSolution.verdict}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-100 py-4 text-center text-sm font-bold text-slate-400">
                پاسخ مخفی است — دانش‌آموزان مقدار x را پیدا کنند
              </div>
            )}
          </div>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">ضرایب معادله (ax + b = cx + d)</span>
              <button
                type="button"
                onClick={randomLinear}
                className="flex items-center gap-1 rounded-xl bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-700 hover:bg-purple-100 dark:bg-purple-950/50 dark:text-purple-300"
              >
                <Dices className="h-3.5 w-3.5" /> معادله تصادفی با جواب صحیح
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ['a (ضریب x چپ)', la, setLa],
                  ['b (عدد چپ)', lb, setLb],
                  ['c (ضریب x راست)', lc, setLc],
                  ['d (عدد راست)', ld, setLd],
                ] as const
              ).map(([lbl, v, setter]) => (
                <div key={lbl}>
                  <label className="mb-1 block text-[11px] font-bold text-slate-500">{lbl}</label>
                  <input
                    type="number"
                    value={v}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ================= ۲. معادله درجه دوم ================= */}
      {mode === 'quadratic' && (
        <div className="space-y-4">
          <div
            ref={stageRef}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm"
          >
            <div className="text-center">
              <div className="text-xs font-bold text-slate-400">حل گام‌به‌گام معادله درجه دوم</div>
              <div dir="ltr" className="mt-1 font-mono text-2xl font-black text-indigo-700 sm:text-3xl">
                {fmtNum(qa)}x² {qb >= 0 ? `+ ${fmtNum(qb)}` : `− ${fmtNum(Math.abs(qb))}`}x{' '}
                {qc >= 0 ? `+ ${fmtNum(qc)}` : `− ${fmtNum(Math.abs(qc))}`} = ۰
              </div>
            </div>

            {!hideAnswer ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="space-y-2.5 text-xs md:col-span-7">
                  <div className="rounded-xl bg-slate-50 p-3 font-bold">
                    <div className="text-slate-500">۱. محاسبه دلتا (Δ = b² − ۴ac):</div>
                    <div className="mt-1 text-sm font-black text-indigo-700">
                      Δ = ({fmtNum(qb)})² − ۴({fmtNum(qa)})({fmtNum(qc)}) ={' '}
                      {quadSolution.delta !== null ? fmtNum(quadSolution.delta) : '—'}
                    </div>
                  </div>

                  <div className="rounded-xl bg-indigo-50/70 p-3 font-extrabold text-indigo-900">
                    {quadSolution.status}
                  </div>

                  {quadSolution.roots.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {quadSolution.roots.map((r, idx) => (
                        <div
                          key={idx}
                          dir="ltr"
                          className="rounded-xl bg-emerald-600 px-4 py-2 font-mono text-sm font-black text-white"
                        >
                          x{toPersianDigits(idx + 1)} = {fmtNum(r, 3)}
                        </div>
                      ))}
                    </div>
                  )}

                  {quadSolution.vertex && (
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-xl bg-slate-50 p-2">
                        <div className="text-[10px] text-slate-500">رأس سهمی</div>
                        <div className="font-extrabold">
                          ({fmtNum(quadSolution.vertex.h)}، {fmtNum(quadSolution.vertex.k)})
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2">
                        <div className="text-[10px] text-slate-500">جمع ریشه‌ها (S)</div>
                        <div className="font-extrabold">
                          {quadSolution.sum !== null ? fmtNum(quadSolution.sum) : '—'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2">
                        <div className="text-[10px] text-slate-500">ضرب ریشه‌ها (P)</div>
                        <div className="font-extrabold">
                          {quadSolution.prod !== null ? fmtNum(quadSolution.prod) : '—'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* مینی سهمی SVG */}
                <div className="flex items-center justify-center rounded-2xl border border-slate-100 bg-slate-50 p-2 md:col-span-5">
                  {(() => {
                    const rng = 8;
                    const sX = (x: number) => ((x + rng) / (2 * rng)) * 220;
                    const sY = (y: number) => ((rng - y) / (2 * rng)) * 180;
                    const pts: string[] = [];
                    for (let i = 0; i <= 100; i++) {
                      const x = -rng + (i / 100) * 2 * rng;
                      const y = qa * x * x + qb * x + qc;
                      if (Math.abs(y) <= rng * 2) {
                        pts.push(`${sX(x).toFixed(1)},${sY(y).toFixed(1)}`);
                      }
                    }
                    return (
                      <svg viewBox="0 0 220 180" className="h-44 w-full">
                        <line x1={0} y1={sY(0)} x2={220} y2={sY(0)} stroke="#94a3b8" strokeWidth="1.2" />
                        <line x1={sX(0)} y1={0} x2={sX(0)} y2={180} stroke="#94a3b8" strokeWidth="1.2" />
                        {pts.length > 1 && (
                          <polyline points={pts.join(' ')} fill="none" stroke="#4f46e5" strokeWidth="2.5" />
                        )}
                        {quadSolution.roots.map((r, idx) =>
                          Math.abs(r) <= rng ? (
                            <circle
                              key={idx}
                              cx={sX(r)}
                              cy={sY(0)}
                              r="4.5"
                              fill="#059669"
                              stroke="#ffffff"
                              strokeWidth="1.5"
                            />
                          ) : null
                        )}
                      </svg>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-100 py-5 text-center text-sm font-bold text-slate-400">
                دلتا و ریشه‌ها مخفی هستند
              </div>
            )}
          </div>

          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold">تنظیم ضرایب a , b , c</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['دو ریشه (x²-5x+6)', 1, -5, 6],
                  ['ریشه مضاعف (x²-4x+4)', 1, -4, 4],
                  ['بدون ریشه (x²+2x+5)', 1, 2, 5],
                ].map(([lbl, a, b, c]) => (
                  <button
                    key={String(lbl)}
                    type="button"
                    onClick={() => {
                      setQa(Number(a));
                      setQb(Number(b));
                      setQc(Number(c));
                    }}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold hover:bg-indigo-100 dark:bg-slate-800"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ['a (ضریب x²)', qa, setQa],
                  ['b (ضریب x)', qb, setQb],
                  ['c (عدد ثابت)', qc, setQc],
                ] as const
              ).map(([lbl, v, setter]) => (
                <div key={lbl}>
                  <label className="mb-1 block text-[11px] font-bold text-slate-500">{lbl}</label>
                  <input
                    type="number"
                    value={v}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ================= ۳. تجزیه، ب.م.م و ک.م.م ================= */}
      {mode === 'primes' && (
        <div className="space-y-4">
          <Card className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">عدد اول</label>
              <input
                type="text"
                inputMode="numeric"
                value={num1Str}
                onChange={(e) => setNum1Str(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-base font-black dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">عدد دوم</label>
              <input
                type="text"
                inputMode="numeric"
                value={num2Str}
                onChange={(e) => setNum2Str(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-base font-black dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </Card>

          <div
            ref={stageRef}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-blue-50/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-blue-800">
                    عدد {toPersianDigits(num1)}
                  </span>
                  {pf1.length === 1 && pf1[0].exp === 1 && (
                    <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      عدد اول
                    </span>
                  )}
                </div>
                <div className="mt-2 text-xs text-slate-600">تجزیه به عوامل اول:</div>
                <div dir="ltr" className="mt-1 font-mono text-base font-black text-blue-700">
                  {pf1.length === 0
                    ? toPersianDigits(num1)
                    : pf1.map((p, idx) => (
                        <span key={p.prime}>
                          {idx > 0 ? ' × ' : ''}
                          {toPersianDigits(p.prime)}
                          {p.exp > 1 && <sup>{toPersianDigits(p.exp)}</sup>}
                        </span>
                      ))}
                </div>
                <div className="mt-2 text-[11px] text-slate-500">
                  شمارنده‌ها ({toPersianDigits(div1.length)} عدد):{' '}
                  {div1.slice(0, 16).map((d) => toPersianDigits(d)).join('، ')}
                  {div1.length > 16 ? '...' : ''}
                </div>
              </div>

              <div className="rounded-2xl bg-emerald-50/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-emerald-800">
                    عدد {toPersianDigits(num2)}
                  </span>
                  {pf2.length === 1 && pf2[0].exp === 1 && (
                    <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      عدد اول
                    </span>
                  )}
                </div>
                <div className="mt-2 text-xs text-slate-600">تجزیه به عوامل اول:</div>
                <div dir="ltr" className="mt-1 font-mono text-base font-black text-emerald-700">
                  {pf2.length === 0
                    ? toPersianDigits(num2)
                    : pf2.map((p, idx) => (
                        <span key={p.prime}>
                          {idx > 0 ? ' × ' : ''}
                          {toPersianDigits(p.prime)}
                          {p.exp > 1 && <sup>{toPersianDigits(p.exp)}</sup>}
                        </span>
                      ))}
                </div>
                <div className="mt-2 text-[11px] text-slate-500">
                  شمارنده‌ها ({toPersianDigits(div2.length)} عدد):{' '}
                  {div2.slice(0, 16).map((d) => toPersianDigits(d)).join('، ')}
                  {div2.length > 16 ? '...' : ''}
                </div>
              </div>
            </div>

            {!hideAnswer && (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-indigo-600 p-4 text-center text-white">
                  <div className="text-xs opacity-85">بزرگ‌ترین مقسوم‌علیه مشترک (ب.م.م)</div>
                  <div className="mt-1 text-3xl font-black">{toPersianDigits(gVal)}</div>
                </div>
                <div className="rounded-2xl bg-teal-600 p-4 text-center text-white">
                  <div className="text-xs opacity-85">کوچک‌ترین مضرب مشترک (ک.م.م)</div>
                  <div className="mt-1 text-3xl font-black">{toPersianDigits(lVal)}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default EquationSolver;
