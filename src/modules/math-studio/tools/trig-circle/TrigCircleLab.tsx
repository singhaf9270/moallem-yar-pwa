import React, { useState } from 'react';
import { Card } from '../../../../sdk/ui/Primitives';
import { toPersianDigits } from '../../../../sdk/jalali';
import { fmtNum } from '../../sdk/mathEngine';
import { MathStage } from '../../sdk/MathStage';

const SPECIAL_ANGLES: { deg: number; radLabel: string; sinExact: string; cosExact: string }[] = [
  { deg: 0, radLabel: '۰', sinExact: '۰', cosExact: '۱' },
  { deg: 30, radLabel: 'π/۶', sinExact: '۱/۲', cosExact: '√۳/۲' },
  { deg: 45, radLabel: 'π/۴', sinExact: '√۲/۲', cosExact: '√۲/۲' },
  { deg: 60, radLabel: 'π/۳', sinExact: '√۳/۲', cosExact: '۱/۲' },
  { deg: 90, radLabel: 'π/۲', sinExact: '۱', cosExact: '۰' },
  { deg: 120, radLabel: '۲π/۳', sinExact: '√۳/۲', cosExact: '−۱/۲' },
  { deg: 135, radLabel: '۳π/۴', sinExact: '√۲/۲', cosExact: '−√۲/۲' },
  { deg: 150, radLabel: '۵π/۶', sinExact: '۱/۲', cosExact: '−√۳/۲' },
  { deg: 180, radLabel: 'π', sinExact: '۰', cosExact: '−۱' },
  { deg: 210, radLabel: '۷π/۶', sinExact: '−۱/۲', cosExact: '−√۳/۲' },
  { deg: 240, radLabel: '۴π/۳', sinExact: '−√۳/۲', cosExact: '−۱/۲' },
  { deg: 270, radLabel: '۳π/۲', sinExact: '−۱', cosExact: '۰' },
  { deg: 300, radLabel: '۵π/۳', sinExact: '−√۳/۲', cosExact: '۱/۲' },
  { deg: 330, radLabel: '۱۱π/۶', sinExact: '−۱/۲', cosExact: '√۳/۲' },
];

export const TrigCircleLab: React.FC = () => {
  const [deg, setDeg] = useState<number>(30);
  const [hideAnswer, setHideAnswer] = useState(false);

  const rad = (deg * Math.PI) / 180;
  const sinV = Math.sin(rad);
  const cosV = Math.cos(rad);
  const tanUndefined = Math.abs(cosV) < 1e-6;
  const tanV = tanUndefined ? NaN : sinV / cosV;

  const special = SPECIAL_ANGLES.find((s) => s.deg === deg % 360);

  const quadrant =
    deg % 90 === 0
      ? 'روی محورهای مختصات'
      : deg < 90
      ? 'ربع اول (+sin , +cos , +tan)'
      : deg < 180
      ? 'ربع دوم (+sin , −cos , −tan)'
      : deg < 270
      ? 'ربع سوم (−sin , −cos , +tan)'
      : 'ربع چهارم (−sin , +cos , −tan)';

  const cx = 175;
  const cy = 155;
  const r = 112;
  const px = cx + r * cosV;
  const py = cy - r * sinV;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <MathStage
          title="دایره مثلثاتی زنده"
          filename="دایره-مثلثاتی.png"
          hideAnswer={hideAnswer}
          onToggleHideAnswer={() => setHideAnswer((v) => !v)}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-indigo-700">
                θ = {toPersianDigits(deg)}° {special ? `(${special.radLabel})` : ''}
              </span>
              <span className="text-slate-500">{quadrant}</span>
            </div>

            <svg viewBox="0 0 350 310" className="mx-auto h-auto w-full max-w-sm select-none">
              {/* محورها */}
              <line x1={20} y1={cy} x2={330} y2={cy} stroke="#94a3b8" strokeWidth="1.5" />
              <line x1={cx} y1={15} x2={cx} y2={295} stroke="#94a3b8" strokeWidth="1.5" />

              {/* برچسب محورها */}
              <text x={326} y={cy - 6} textAnchor="end" fontSize="11" fontWeight="800" fill="#2563eb">
                cos (x)
              </text>
              <text x={cx + 8} y={24} textAnchor="start" fontSize="11" fontWeight="800" fill="#e11d48">
                sin (y)
              </text>

              {/* دایره واحد */}
              <circle cx={cx} cy={cy} r={r} fill="rgba(241, 245, 249, 0.5)" stroke="#334155" strokeWidth="2.2" />

              {/* تصویر کسینوس روی محور x (آبی) */}
              <line x1={cx} y1={cy} x2={px} y2={cy} stroke="#2563eb" strokeWidth="4" strokeLinecap="round" />

              {/* تصویر سینوس (عمود از نقطه روی محور x — قرمز) */}
              <line x1={px} y1={cy} x2={px} y2={py} stroke="#e11d48" strokeWidth="4" strokeLinecap="round" />

              {/* خط‌چین تصویر سینوس به محور y */}
              <line x1={px} y1={py} x2={cx} y2={py} stroke="#fda4af" strokeWidth="1.5" strokeDasharray="4 4" />

              {/* شعاع و نقطه روی دایره */}
              <line x1={cx} y1={cy} x2={px} y2={py} stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
              <circle cx={px} cy={py} r="6.5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2" />

              {/* نشانگر اعداد ۱ و -۱ */}
              <text x={cx + r + 8} y={cy + 14} fontSize="10" fontWeight="700" fill="#64748b">۱</text>
              <text x={cx - r - 14} y={cy + 14} fontSize="10" fontWeight="700" fill="#64748b">−۱</text>
              <text x={cx - 12} y={cy - r - 6} fontSize="10" fontWeight="700" fill="#64748b">۱</text>
              <text x={cx - 16} y={cy + r + 14} fontSize="10" fontWeight="700" fill="#64748b">−۱</text>
            </svg>
          </div>
        </MathStage>
      </div>

      <div className="space-y-4 lg:col-span-5">
        <Card className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-xs font-bold">
              <span>زاویه (درجه)</span>
              <span className="text-indigo-600">{toPersianDigits(deg)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              value={deg}
              onChange={(e) => setDeg(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-bold text-slate-500">زاویه‌های معروف (کمان‌های خاص):</div>
            <div className="flex flex-wrap gap-1.5">
              {SPECIAL_ANGLES.map((s) => (
                <button
                  key={s.deg}
                  type="button"
                  onClick={() => setDeg(s.deg)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    deg === s.deg
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-indigo-100 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {toPersianDigits(s.deg)}°
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card className="space-y-2.5">
          <div className="text-xs font-extrabold">نسبت‌های مثلثاتی زنده</div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-rose-50/70 p-3 dark:bg-rose-950/30">
              <span className="font-extrabold text-rose-700 dark:text-rose-300">sin({toPersianDigits(deg)}°)</span>
              <span className="font-mono text-sm font-black text-rose-700 dark:text-rose-300">
                {hideAnswer ? '؟؟؟' : `${fmtNum(sinV, 3)}${special ? `  (${special.sinExact})` : ''}`}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-blue-50/70 p-3 dark:bg-blue-950/30">
              <span className="font-extrabold text-blue-700 dark:text-blue-300">cos({toPersianDigits(deg)}°)</span>
              <span className="font-mono text-sm font-black text-blue-700 dark:text-blue-300">
                {hideAnswer ? '؟؟؟' : `${fmtNum(cosV, 3)}${special ? `  (${special.cosExact})` : ''}`}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 p-3 dark:bg-emerald-950/30">
              <span className="font-extrabold text-emerald-700 dark:text-emerald-300">tan({toPersianDigits(deg)}°)</span>
              <span className="font-mono text-sm font-black text-emerald-700 dark:text-emerald-300">
                {hideAnswer ? '؟؟؟' : tanUndefined ? 'تعریف‌نشده (∞)' : fmtNum(tanV, 3)}
              </span>
            </div>

            <div className="rounded-xl bg-slate-50 p-2.5 text-center text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              بررسی اتحاد اصلی: sin²θ + cos²θ = {fmtNum(sinV * sinV + cosV * cosV, 2)}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default TrigCircleLab;
