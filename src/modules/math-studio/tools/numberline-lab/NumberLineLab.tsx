import React, { useState } from 'react';
import { Card } from '../../../../sdk/ui/Primitives';
import { toPersianDigits } from '../../../../sdk/jalali';
import { fmtNum, fmtSigned } from '../../sdk/mathEngine';
import { MathStage } from '../../sdk/MathStage';

export const NumberLineLab: React.FC = () => {
  const [nlStart, setNlStart] = useState(-3);
  const [nlJump1, setNlJump1] = useState(7);
  const [nlJump2, setNlJump2] = useState(-2);
  const [useSecondJump, setUseSecondJump] = useState(false);
  const [hideAnswer, setHideAnswer] = useState(false);

  const nlMid = nlStart + nlJump1;
  const nlEnd = useSecondJump ? nlMid + nlJump2 : nlMid;
  const nlMin = -12;
  const nlMax = 12;
  const nlToX = (v: number) => 28 + ((v - nlMin) / (nlMax - nlMin)) * 504;

  return (
    <div className="space-y-4">
      <MathStage
        title="محور اعداد صحیح"
        filename="محور-اعداد-صحیح.png"
        hideAnswer={hideAnswer}
        onToggleHideAnswer={() => setHideAnswer((v) => !v)}
      >
        <div className="space-y-4">
          <div className="text-center text-lg font-black" dir="ltr">
            ({fmtSigned(nlStart, 0)}) {nlJump1 >= 0 ? '+' : '−'}{' '}
            {toPersianDigits(Math.abs(nlJump1))}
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
              <marker id="nlArrowGreen" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <path d="M 0 0 L 8 4 L 0 8 z" fill="#059669" />
              </marker>
              <marker id="nlArrowRose" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <path d="M 0 0 L 8 4 L 0 8 z" fill="#e11d48" />
              </marker>
            </defs>

            <line x1={14} y1={122} x2={546} y2={122} stroke="#334155" strokeWidth="2.5" />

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

            <circle cx={nlToX(nlStart)} cy={122} r="6.5" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />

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
                    markerEnd={pos ? 'url(#nlArrowGreen)' : 'url(#nlArrowRose)'}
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
                    markerEnd={pos ? 'url(#nlArrowGreen)' : 'url(#nlArrowRose)'}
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

            {!hideAnswer && nlEnd >= nlMin && nlEnd <= nlMax && (
              <circle cx={nlToX(nlEnd)} cy={122} r="7.5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2.5" />
            )}
          </svg>
        </div>
      </MathStage>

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
  );
};

export default NumberLineLab;
