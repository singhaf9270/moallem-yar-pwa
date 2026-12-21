import React, { useMemo, useRef, useState } from 'react';
import {
  ImageDown,
  Minus,
  MonitorPlay,
  Plus,
  Trash2,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { Card } from '../../../../sdk/ui/Primitives';
import { toEnglishDigits } from '../../../../sdk/jalali';
import { exportElementToPng } from '../../../../sdk/export';
import { broadcastToPresenter } from '../../../../core/presenter/presenterChannel';
import { useApp } from '../../../../core/context/AppContext';
import { compileMathExpression, fmtNum } from '../../sdk/mathEngine';

interface PlotFunc {
  id: string;
  expr: string;
  color: string;
  visible: boolean;
}

interface CustomPoint {
  id: string;
  x: number;
  y: number;
  label: string;
}

const FUNC_COLORS = ['#2563eb', '#e11d48', '#059669', '#9333ea'];

const PRESETS: { label: string; expr: string }[] = [
  { label: 'سهمی پارامتری', expr: 'a*x^2 + b*x + c' },
  { label: 'خط راست', expr: '2*x + 1' },
  { label: 'قدرمطلق', expr: 'abs(x - 2) - 1' },
  { label: 'سینوس', expr: 'a*sin(x) + c' },
  { label: 'رادیکال', expr: 'sqrt(x + 2)' },
  { label: 'هموگرافیک', expr: '2/x' },
  { label: 'درجه سوم', expr: '0.2*x^3 - x' },
];

export const FunctionGrapher: React.FC = () => {
  const { activeClass, notify } = useApp();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [funcs, setFuncs] = useState<PlotFunc[]>([
    { id: 'f1', expr: 'a*x^2 + b*x + c', color: FUNC_COLORS[0], visible: true },
    { id: 'f2', expr: '2*x + 1', color: FUNC_COLORS[1], visible: false },
  ]);

  // پارامترهای تعاملی a, b, c
  const [paramA, setParamA] = useState(1);
  const [paramB, setParamB] = useState(0);
  const [paramC, setParamC] = useState(-2);

  // دامنه نمایش (از -range تا +range)
  const [range, setRange] = useState(8);

  // نقطه‌گذاری روی صفحه مختصات
  const [points, setPoints] = useState<CustomPoint[]>([]);
  const [connectPoints, setConnectPoints] = useState(true);
  const [ptX, setPtX] = useState('2');
  const [ptY, setPtY] = useState('3');

  // ردیاب زنده مختصات ماوس روی نمودار
  const [hoverX, setHoverX] = useState<number | null>(null);

  const W = 520;
  const H = 380;
  const toSvgX = (x: number) => ((x + range) / (2 * range)) * W;
  const toSvgY = (y: number) => ((range - y) / (2 * range)) * H;

  const compiled = useMemo(
    () =>
      funcs.map((f) => ({
        ...f,
        fn: compileMathExpression(f.expr),
      })),
    [funcs]
  );

  const primaryFunc = compiled.find((f) => f.visible && f.fn) ?? null;

  // ساخت مسیر SVG برای هر تابع (با شکست مسیر در مجانب‌ها مثل 1/x)
  const paths = useMemo(() => {
    const steps = 320;
    const dx = (2 * range) / steps;
    return compiled.map((item) => {
      if (!item.visible || !item.fn) return { id: item.id, color: item.color, segments: [] as string[] };
      const segments: string[] = [];
      let currentPts: string[] = [];
      let prevY: number | null = null;

      for (let i = 0; i <= steps; i++) {
        const x = -range + i * dx;
        const y = item.fn(x, { a: paramA, b: paramB, c: paramC });
        const valid = Number.isFinite(y) && Math.abs(y) <= range * 2.5;

        if (!valid || (prevY !== null && Math.abs(y - prevY) > range * 1.4)) {
          if (currentPts.length > 1) segments.push(currentPts.join(' '));
          currentPts = [];
          prevY = null;
          if (valid) {
            currentPts.push(`${toSvgX(x).toFixed(1)},${toSvgY(y).toFixed(1)}`);
            prevY = y;
          }
        } else {
          currentPts.push(`${toSvgX(x).toFixed(1)},${toSvgY(y).toFixed(1)}`);
          prevY = y;
        }
      }
      if (currentPts.length > 1) segments.push(currentPts.join(' '));
      return { id: item.id, color: item.color, segments };
    });
  }, [compiled, range, paramA, paramB, paramC]);

  // جدول نقطه‌یابی برای تابع اول فعال
  const valueTable = useMemo(() => {
    if (!primaryFunc?.fn) return [];
    const xs = [-3, -2, -1, 0, 1, 2, 3];
    return xs.map((x) => ({
      x,
      y: primaryFunc.fn!(x, { a: paramA, b: paramB, c: paramC }),
    }));
  }, [primaryFunc, paramA, paramB, paramC]);

  // یافتن تقریبی ریشه‌ها (برخورد با محور x) برای تابع اول
  const approxRoots = useMemo(() => {
    if (!primaryFunc?.fn) return [];
    const roots: number[] = [];
    const step = (2 * range) / 400;
    let prevX = -range;
    let prevY = primaryFunc.fn(prevX, { a: paramA, b: paramB, c: paramC });
    for (let i = 1; i <= 400; i++) {
      const curX = -range + i * step;
      const curY = primaryFunc.fn(curX, { a: paramA, b: paramB, c: paramC });
      if (Number.isFinite(prevY) && Number.isFinite(curY)) {
        if (Math.abs(curY) < 1e-6) {
          roots.push(curX);
        } else if (prevY * curY < 0 && Math.abs(curY - prevY) < range) {
          const rx = prevX - (prevY * (curX - prevX)) / (curY - prevY);
          if (roots.length === 0 || Math.abs(rx - roots[roots.length - 1]) > 0.15) {
            roots.push(rx);
          }
        }
      }
      prevX = curX;
      prevY = curY;
    }
    return roots.slice(0, 6);
  }, [primaryFunc, range, paramA, paramB, paramC]);

  const handleAddFunction = () => {
    if (funcs.length >= 4) {
      notify('حداکثر ۴ تابع هم‌زمان قابل رسم است.', 'info');
      return;
    }
    setFuncs((prev) => [
      ...prev,
      {
        id: `f_${Date.now()}`,
        expr: 'x',
        color: FUNC_COLORS[prev.length % FUNC_COLORS.length],
        visible: true,
      },
    ]);
  };

  const handleAddPoint = (e: React.FormEvent) => {
    e.preventDefault();
    const x = Number(toEnglishDigits(ptX));
    const y = Number(toEnglishDigits(ptY));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const labels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    setPoints((prev) => [
      ...prev,
      {
        id: `pt_${Date.now()}`,
        x,
        y,
        label: labels[prev.length % labels.length],
      },
    ]);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const mathX = relX * (2 * range) - range;
    setHoverX(Number(mathX.toFixed(2)));
  };

  const handleBroadcast = async () => {
    if (!stageRef.current) return;
    const dataUrl = await toPng(stageRef.current, { pixelRatio: 2, backgroundColor: '#ffffff' });
    broadcastToPresenter({
      kind: 'whiteboard',
      className: activeClass?.name,
      title: 'نمودار تابع و مختصات',
      data: { imageDataUrl: dataUrl },
    });
    notify('نمودار روی پنجره ارائه پخش شد.', 'success');
  };

  const handleExport = async () => {
    if (!stageRef.current) return;
    await exportElementToPng(stageRef.current, 'نمودار-ریاضی.png', false);
    notify('تصویر نمودار ذخیره شد.', 'success');
  };

  const gridStep = range <= 6 ? 1 : range <= 12 ? 2 : 4;
  const gridValues: number[] = [];
  for (let v = -range; v <= range; v += gridStep) {
    if (v !== 0) gridValues.push(v);
  }

  const hoverY =
    hoverX !== null && primaryFunc?.fn
      ? primaryFunc.fn(hoverX, { a: paramA, b: paramB, c: paramC })
      : null;

  // فاصله و نقطه میانی بین ۲ نقطه آخر
  const lastTwoInfo = useMemo(() => {
    if (points.length < 2) return null;
    const p1 = points[points.length - 2];
    const p2 = points[points.length - 1];
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;
    return { p1, p2, dist, midX, midY };
  }, [points]);

  const usesParams = funcs.some((f) => f.visible && /\b[abc]\b/i.test(f.expr));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() =>
                setFuncs((prev) =>
                  prev.map((item, idx) =>
                    idx === 0 ? { ...item, expr: p.expr, visible: true } : item
                  )
                )
              }
              className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-blue-100 hover:text-blue-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRange((r) => Math.max(4, r - 2))}
            className="rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            title="بزرگ‌نمایی"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRange((r) => Math.min(20, r + 2))}
            className="rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            title="کوچک‌نمایی"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleBroadcast}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <MonitorPlay className="h-3.5 w-3.5" />
            ارسال به تخته ارائه
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            title="ذخیره PNG"
          >
            <ImageDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* صفحه مختصات دکارتی SVG */}
        <div className="space-y-3 lg:col-span-7">
          <div
            ref={stageRef}
            className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-3 shadow-sm"
          >
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
              <div className="flex flex-wrap gap-2">
                {funcs
                  .filter((f) => f.visible)
                  .map((f) => (
                    <span
                      key={f.id}
                      dir="ltr"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-0.5 font-mono font-bold text-slate-800"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: f.color }}
                      />
                      y = {f.expr}
                    </span>
                  ))}
              </div>
              {hoverX !== null && hoverY !== null && Number.isFinite(hoverY) && (
                <span dir="ltr" className="font-mono font-bold text-blue-600">
                  ({fmtNum(hoverX)}, {fmtNum(hoverY)})
                </span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              onPointerMove={handleSvgPointerMove}
              onPointerLeave={() => setHoverX(null)}
              className="h-auto w-full cursor-crosshair select-none touch-none"
            >
              {/* شبکه شطرنجی */}
              {gridValues.map((v) => (
                <g key={v}>
                  <line
                    x1={toSvgX(v)}
                    y1={0}
                    x2={toSvgX(v)}
                    y2={H}
                    stroke="#f1f5f9"
                    strokeWidth="1"
                  />
                  <line
                    x1={0}
                    y1={toSvgY(v)}
                    x2={W}
                    y2={toSvgY(v)}
                    stroke="#f1f5f9"
                    strokeWidth="1"
                  />
                </g>
              ))}

              {/* محورهای X و Y */}
              <line x1={0} y1={toSvgY(0)} x2={W} y2={toSvgY(0)} stroke="#475569" strokeWidth="1.8" />
              <line x1={toSvgX(0)} y1={0} x2={toSvgX(0)} y2={H} stroke="#475569" strokeWidth="1.8" />

              {/* اعداد محورها */}
              {gridValues.map((v) => (
                <g key={`lbl_${v}`} fontSize="9.5" fill="#64748b" fontWeight="700">
                  <text x={toSvgX(v)} y={toSvgY(0) + 13} textAnchor="middle">
                    {fmtNum(v, 0)}
                  </text>
                  <text x={toSvgX(0) - 7} y={toSvgY(v) + 3} textAnchor="end">
                    {fmtNum(v, 0)}
                  </text>
                </g>
              ))}
              <text x={W - 12} y={toSvgY(0) - 6} fontSize="11" fontWeight="900" fill="#0f172a">
                x
              </text>
              <text x={toSvgX(0) + 8} y={14} fontSize="11" fontWeight="900" fill="#0f172a">
                y
              </text>

              {/* منحنی توابع */}
              {paths.map((p) =>
                p.segments.map((seg, i) => (
                  <polyline
                    key={`${p.id}_${i}`}
                    points={seg}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))
              )}

              {/* ریشه‌های تقریبی روی محور X */}
              {approxRoots.map((rx, idx) => (
                <circle
                  key={`root_${idx}`}
                  cx={toSvgX(rx)}
                  cy={toSvgY(0)}
                  r="4"
                  fill="#ffffff"
                  stroke="#dc2626"
                  strokeWidth="2"
                />
              ))}

              {/* خطوط وصل‌کننده نقاط سفارشی */}
              {connectPoints && points.length > 1 && (
                <polyline
                  points={points.map((pt) => `${toSvgX(pt.x)},${toSvgY(pt.y)}`).join(' ')}
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                />
              )}

              {/* نقاط سفارشی */}
              {points.map((pt) => (
                <g key={pt.id}>
                  <circle
                    cx={toSvgX(pt.x)}
                    cy={toSvgY(pt.y)}
                    r="5"
                    fill="#0f766e"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={toSvgX(pt.x) + 8}
                    y={toSvgY(pt.y) - 6}
                    fontSize="11"
                    fontWeight="800"
                    fill="#0f766e"
                  >
                    {pt.label}({fmtNum(pt.x, 1)},{fmtNum(pt.y, 1)})
                  </text>
                </g>
              ))}

              {/* ردیاب زنده روی تابع اول */}
              {hoverX !== null &&
                hoverY !== null &&
                Number.isFinite(hoverY) &&
                Math.abs(hoverY) <= range && (
                  <g>
                    <line
                      x1={toSvgX(hoverX)}
                      y1={toSvgY(0)}
                      x2={toSvgX(hoverX)}
                      y2={toSvgY(hoverY)}
                      stroke="#94a3b8"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={toSvgX(0)}
                      y1={toSvgY(hoverY)}
                      x2={toSvgX(hoverX)}
                      y2={toSvgY(hoverY)}
                      stroke="#94a3b8"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={toSvgX(hoverX)}
                      cy={toSvgY(hoverY)}
                      r="5.5"
                      fill={primaryFunc?.color ?? '#2563eb'}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                  </g>
                )}
            </svg>
          </div>

          {/* جدول نقطه‌یابی خودکار */}
          {valueTable.length > 0 && (
            <Card className="space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold">جدول نقطه‌یابی خودکار (تابع فعال اول):</span>
                {approxRoots.length > 0 && (
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    ریشه‌ها (x): {approxRoots.map((r) => fmtNum(r, 2)).join(' ، ')}
                  </span>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800">
                      <th className="bg-slate-50 px-2 py-1.5 font-extrabold dark:bg-slate-800">x</th>
                      {valueTable.map((cell) => (
                        <td key={cell.x} className="px-2 py-1.5 font-bold">
                          {fmtNum(cell.x, 0)}
                        </td>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th className="bg-slate-50 px-2 py-1.5 font-extrabold text-blue-600 dark:bg-slate-800">
                        y
                      </th>
                      {valueTable.map((cell) => (
                        <td key={cell.x} className="px-2 py-1.5 font-bold text-blue-700 dark:text-blue-300">
                          {Number.isFinite(cell.y) ? fmtNum(cell.y, 2) : '—'}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>

        {/* پنل ویرایش ضابطه توابع، اسلایدر پارامترها و نقطه‌گذاری */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">ضابطه توابع (f(x))</span>
              <button
                type="button"
                onClick={handleAddFunction}
                className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300"
              >
                <Plus className="h-3.5 w-3.5" /> تابع جدید
              </button>
            </div>

            <div className="space-y-2">
              {funcs.map((f) => (
                <div key={f.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFuncs((prev) =>
                        prev.map((item) =>
                          item.id === f.id ? { ...item, visible: !item.visible } : item
                        )
                      )
                    }
                    className={`h-5 w-5 shrink-0 rounded-full border-2 transition ${
                      f.visible ? '' : 'opacity-25'
                    }`}
                    style={{ backgroundColor: f.color, borderColor: f.color }}
                    title="نمایش / مخفی کردن تابع"
                  />
                  <span dir="ltr" className="text-xs font-black text-slate-400">
                    y =
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={f.expr}
                    onChange={(e) =>
                      setFuncs((prev) =>
                        prev.map((item) =>
                          item.id === f.id ? { ...item, expr: e.target.value, visible: true } : item
                        )
                      )
                    }
                    placeholder="مثلاً: x^2 - 4"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-bold outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                  {funcs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFuncs((prev) => prev.filter((item) => item.id !== f.id))}
                      className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11px] leading-5 text-slate-400">
              پشتیبانی از: <span dir="ltr" className="font-mono">^ , sqrt() , abs() , sin() , cos() , tan() , ln() , log() , pi</span> و پارامترهای <span dir="ltr" className="font-mono">a, b, c</span>
            </p>
          </Card>

          {/* اسلایدرهای زنده a, b, c برای آموزش انتقال و کشش نمودار */}
          {usesParams && (
            <Card className="space-y-3 border-indigo-200 bg-indigo-50/40 dark:border-indigo-900/60 dark:bg-indigo-950/20">
              <div className="text-xs font-extrabold text-indigo-800 dark:text-indigo-300">
                اسلایدرهای زنده پارامترها (آموزش انتقال و بازشدگی نمودار)
              </div>
              {(
                [
                  ['a', paramA, setParamA],
                  ['b', paramB, setParamB],
                  ['c', paramC, setParamC],
                ] as const
              ).map(([name, val, setter]) => (
                <div key={name}>
                  <div className="mb-1 flex justify-between text-xs font-bold">
                    <span dir="ltr" className="font-mono">
                      {name} = {fmtNum(val, 1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.5}
                    value={val}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              ))}
            </Card>
          )}

          {/* ابزار نقطه‌گذاری روی صفحه مختصات */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">نقطه‌گذاری مختصات (x, y)</span>
              {points.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPoints([])}
                  className="text-[11px] font-bold text-rose-500 hover:underline"
                >
                  پاک کردن نقاط
                </button>
              )}
            </div>
            <form onSubmit={handleAddPoint} className="flex items-center gap-2">
              <input
                type="text"
                dir="ltr"
                value={ptX}
                onChange={(e) => setPtX(e.target.value)}
                placeholder="x"
                className="w-16 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-center font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                dir="ltr"
                value={ptY}
                onChange={(e) => setPtY(e.target.value)}
                placeholder="y"
                className="w-16 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-center font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="flex-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700"
              >
                ثبت نقطه
              </button>
            </form>

            {points.length > 1 && (
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={connectPoints}
                  onChange={(e) => setConnectPoints(e.target.checked)}
                  className="accent-teal-600"
                />
                وصل کردن نقاط به هم با خط
              </label>
            )}

            {lastTwoInfo && (
              <div className="rounded-xl bg-teal-50/70 p-2.5 text-[11px] font-bold text-teal-800 dark:bg-teal-950/40 dark:text-teal-300">
                فاصله {lastTwoInfo.p1.label} تا {lastTwoInfo.p2.label}:{' '}
                {fmtNum(lastTwoInfo.dist, 2)} • نقطه میانی: ({fmtNum(lastTwoInfo.midX, 1)}،{' '}
                {fmtNum(lastTwoInfo.midY, 1)})
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default FunctionGrapher;
