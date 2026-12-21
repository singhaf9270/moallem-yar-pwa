import React, { useState } from 'react';
import { Clock, Dices } from 'lucide-react';
import { Card } from '../../../../sdk/ui/Primitives';
import { toPersianDigits } from '../../../../sdk/jalali';
import { fmtNum, formatPersianSpokenTime } from '../../sdk/mathEngine';
import { MathStage } from '../../sdk/MathStage';

export const ClockLab: React.FC = () => {
  const [clockH, setClockH] = useState(3);
  const [clockM, setClockM] = useState(15);
  const [hideAnswer, setHideAnswer] = useState(false);

  const hourAngleDeg = ((clockH % 12) + clockM / 60) * 30;
  const minAngleDeg = clockM * 6;
  const rawDiff = Math.abs(hourAngleDeg - minAngleDeg);
  const handsAngle = Math.min(rawDiff, 360 - rawDiff);

  const randomClock = () => {
    setClockH(Math.floor(Math.random() * 12) + 1);
    setClockM(Math.floor(Math.random() * 12) * 5);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <MathStage
          title="ساعت آموزشی تعاملی"
          filename="ساعت-آموزشی.png"
          hideAnswer={hideAnswer}
          onToggleHideAnswer={() => setHideAnswer((v) => !v)}
          toolbarExtra={
            <button
              type="button"
              onClick={randomClock}
              className="flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300"
            >
              <Dices className="h-3.5 w-3.5" /> ساعت تصادفی
            </button>
          }
        >
          <div className="flex flex-col items-center justify-center py-2">
            <svg viewBox="0 0 240 240" className="h-64 w-64 select-none">
              <circle cx={120} cy={120} r={108} fill="#f8fafc" stroke="#1e293b" strokeWidth="5" />
              <circle cx={120} cy={120} r={100} fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />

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
        </MathStage>
      </div>

      <div className="lg:col-span-5">
        <Card className="space-y-4">
          <div className="flex items-center gap-1.5 text-xs font-extrabold">
            <Clock className="h-4 w-4 text-blue-600" />
            تنظیم عقربه‌های ساعت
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
  );
};

export default ClockLab;
