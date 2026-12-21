import React from 'react';

export const SparklineSvg: React.FC<{
  values: number[];
  width?: number;
  height?: number;
}> = ({ values, width = 120, height = 34 }) => {
  if (values.length === 0) {
    return <span className="text-[11px] text-slate-400">بدون داده</span>;
  }

  const pad = 4;
  const max = 20;
  const min = 0;

  if (values.length === 1) {
    const y = height - pad - ((values[0] - min) / (max - min)) * (height - pad * 2);
    return (
      <svg width={width} height={height} className="overflow-visible">
        <line x1={pad} y1={y} x2={width - pad} y2={y} stroke="#94a3b8" strokeDasharray="3 3" />
        <circle cx={width / 2} cy={y} r={3.5} fill="#2563eb" />
      </svg>
    );
  }

  const points = values.map((v, idx) => {
    const x = pad + (idx / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * (height - pad * 2);
    return { x, y };
  });

  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const rising = values[values.length - 1] >= values[0];
  const color = rising ? '#10b981' : '#f43f5e';

  return (
    <svg width={width} height={height} className="overflow-visible">
      <path d={d} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, idx) => (
        <circle key={idx} cx={p.x} cy={p.y} r={idx === points.length - 1 ? 3.5 : 2} fill={color} />
      ))}
    </svg>
  );
};
