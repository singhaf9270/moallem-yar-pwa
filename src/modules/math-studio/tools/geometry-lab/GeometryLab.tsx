import React, { useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  ImageDown,
  LayoutGrid,
  MonitorPlay,
  RotateCcw,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { Card } from '../../../../sdk/ui/Primitives';
import { toPersianDigits } from '../../../../sdk/jalali';
import { exportElementToPng } from '../../../../sdk/export';
import { broadcastToPresenter, openPresenterWindow } from '../../../../core/presenter/presenterChannel';
import { useApp } from '../../../../core/context/AppContext';
import { fmtNum } from '../../sdk/mathEngine';

type GeoCategory = '2d' | '3d' | 'angle';
type Shape2D =
  | 'square'
  | 'rectangle'
  | 'triangle'
  | 'pythagoras'
  | 'circle'
  | 'trapezoid'
  | 'parallelogram'
  | 'polygon';
type Shape3D = 'cube' | 'cuboid' | 'cylinder' | 'cone' | 'sphere';

interface MetricRow {
  label: string;
  formula: string;
  value: string;
  highlight?: boolean;
}

const SHAPES_2D: { id: Shape2D; label: string }[] = [
  { id: 'square', label: 'مربع' },
  { id: 'rectangle', label: 'مستطیل' },
  { id: 'triangle', label: 'مثلث و ارتفاع' },
  { id: 'pythagoras', label: 'قائم‌الزاویه (فیثاغورس)' },
  { id: 'circle', label: 'دایره و قطاع' },
  { id: 'trapezoid', label: 'ذوزنقه' },
  { id: 'parallelogram', label: 'متوازی‌الاضلاع' },
  { id: 'polygon', label: 'چندضلعی منتظم' },
];

const SHAPES_3D: { id: Shape3D; label: string }[] = [
  { id: 'cube', label: 'مکعب' },
  { id: 'cuboid', label: 'مکعب‌مستطیل' },
  { id: 'cylinder', label: 'استوانه' },
  { id: 'cone', label: 'مخروط' },
  { id: 'sphere', label: 'کره' },
];

export const GeometryLab: React.FC = () => {
  const { activeClass, notify } = useApp();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [category, setCategory] = useState<GeoCategory>('2d');
  const [shape2d, setShape2d] = useState<Shape2D>('triangle');
  const [shape3d, setShape3d] = useState<Shape3D>('cylinder');

  const [showGrid, setShowGrid] = useState(true);
  const [hideAnswers, setHideAnswers] = useState(false);

  // پارامترهای تعاملی
  const [valA, setValA] = useState(8); // ضلع / طول / قاعده پایین / شعاع
  const [valB, setValB] = useState(5); // عرض / ارتفاع / قاعده بالا
  const [valC, setValC] = useState(4); // ارتفاع سوم / جابه‌جایی رأس / ضلع سوم
  const [sectorAngle, setSectorAngle] = useState(120); // زاویه قطاع دایره
  const [polySides, setPolySides] = useState(6); // تعداد اضلاع چندضلعی منتظم
  const [protractorDeg, setProtractorDeg] = useState(55); // نقاله

  const handleBroadcastStage = async () => {
    if (!stageRef.current) return;
    try {
      const dataUrl = await toPng(stageRef.current, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      broadcastToPresenter({
        kind: 'whiteboard',
        className: activeClass?.name,
        title: 'آزمایشگاه هندسه معلم‌یار',
        data: { imageDataUrl: dataUrl },
      });
      notify('شکل هندسی روی پنجره ارائه پخش شد.', 'success');
    } catch {
      notify('خطا در ارسال تصویر به پنجره ارائه.', 'error');
    }
  };

  const handleExportPng = async () => {
    if (!stageRef.current) return;
    const res = await exportElementToPng(stageRef.current, 'هندسه-معلم-یار.png', false);
    notify(res === 'shared' ? 'تصویر ارسال شد.' : 'تصویر شکل هندسی ذخیره شد.', 'success');
  };

  const metrics: MetricRow[] = useMemo(() => {
    if (category === '2d') {
      switch (shape2d) {
        case 'square':
          return [
            { label: 'محیط مربع', formula: '۴ × ضلع', value: `${fmtNum(4 * valA)} واحد` },
            {
              label: 'مساحت مربع',
              formula: 'ضلع × ضلع',
              value: `${fmtNum(valA * valA)} واحد مربع`,
              highlight: true,
            },
            { label: 'طول قطر', formula: 'a√۲', value: `${fmtNum(valA * Math.SQRT2)} واحد` },
          ];
        case 'rectangle':
          return [
            {
              label: 'محیط مستطیل',
              formula: '۲ × (طول + عرض)',
              value: `${fmtNum(2 * (valA + valB))} واحد`,
            },
            {
              label: 'مساحت مستطیل',
              formula: 'طول × عرض',
              value: `${fmtNum(valA * valB)} واحد مربع`,
              highlight: true,
            },
            {
              label: 'طول قطر',
              formula: '√(a² + b²)',
              value: `${fmtNum(Math.hypot(valA, valB))} واحد`,
            },
          ];
        case 'triangle': {
          const apexX = (valC / 10) * valA;
          const sideL = Math.hypot(apexX, valB);
          const sideR = Math.hypot(valA - apexX, valB);
          return [
            {
              label: 'مساحت مثلث',
              formula: '(قاعده × ارتفاع) ÷ ۲',
              value: `${fmtNum((valA * valB) / 2)} واحد مربع`,
              highlight: true,
            },
            {
              label: 'محیط تقریبی',
              formula: 'جمع سه ضلع',
              value: `${fmtNum(valA + sideL + sideR)} واحد`,
            },
            {
              label: 'طول اضلاع جانبی',
              formula: 'چپ و راست',
              value: `${fmtNum(sideL)} و ${fmtNum(sideR)}`,
            },
          ];
        }
        case 'pythagoras': {
          const hyp = Math.hypot(valA, valB);
          return [
            {
              label: 'طول وتر (فیثاغورس)',
              formula: 'c = √(a² + b²)',
              value: `${fmtNum(hyp)} واحد`,
              highlight: true,
            },
            {
              label: 'رابطه مربعات',
              formula: 'a² + b² = c²',
              value: `${fmtNum(valA * valA)} + ${fmtNum(valB * valB)} = ${fmtNum(hyp * hyp)}`,
            },
            {
              label: 'مساحت مثلث قائم‌الزاویه',
              formula: '(a × b) ÷ ۲',
              value: `${fmtNum((valA * valB) / 2)} واحد مربع`,
            },
            {
              label: 'محیط مثلث',
              formula: 'a + b + c',
              value: `${fmtNum(valA + valB + hyp)} واحد`,
            },
          ];
        }
        case 'circle': {
          const circ = 2 * Math.PI * valA;
          const area = Math.PI * valA * valA;
          const arc = (sectorAngle / 360) * circ;
          const secArea = (sectorAngle / 360) * area;
          return [
            { label: 'قطر دایره', formula: '۲ × r', value: `${fmtNum(2 * valA)} واحد` },
            { label: 'محیط کامل دایره', formula: '۲πr', value: `${fmtNum(circ)} واحد` },
            {
              label: 'مساحت کامل دایره',
              formula: 'πr²',
              value: `${fmtNum(area)} واحد مربع`,
              highlight: true,
            },
            {
              label: `مساحت قطاع (${toPersianDigits(sectorAngle)}°)`,
              formula: '(θ ÷ ۳۶۰) × πr²',
              value: `${fmtNum(secArea)} واحد مربع`,
            },
            {
              label: `طول کمان قطاع`,
              formula: '(θ ÷ ۳۶۰) × ۲πr',
              value: `${fmtNum(arc)} واحد`,
            },
          ];
        }
        case 'trapezoid': {
          const topBase = Math.min(valB, valA);
          const botBase = Math.max(valA, valB);
          const area = ((topBase + botBase) * valC) / 2;
          const leg = Math.hypot((botBase - topBase) / 2, valC);
          return [
            {
              label: 'مساحت ذوزنقه',
              formula: '((قاعده بالا + قاعده پایین) × ارتفاع) ÷ ۲',
              value: `${fmtNum(area)} واحد مربع`,
              highlight: true,
            },
            {
              label: 'محیط ذوزنقه متساوی‌الساقین',
              formula: 'جمع چهار ضلع',
              value: `${fmtNum(topBase + botBase + 2 * leg)} واحد`,
            },
          ];
        }
        case 'parallelogram': {
          const slant = Math.hypot(valC, valB);
          return [
            {
              label: 'مساحت متوازی‌الاضلاع',
              formula: 'قاعده × ارتفاع',
              value: `${fmtNum(valA * valB)} واحد مربع`,
              highlight: true,
            },
            {
              label: 'محیط متوازی‌الاضلاع',
              formula: '۲ × (قاعده + ضلع مایل)',
              value: `${fmtNum(2 * (valA + slant))} واحد`,
            },
          ];
        }
        case 'polygon': {
          const n = polySides;
          const sumAngles = (n - 2) * 180;
          const eachAngle = sumAngles / n;
          const area = (n * valA * valA) / (4 * Math.tan(Math.PI / n));
          return [
            {
              label: 'مجموع زاویه‌های داخلی',
              formula: '(n − ۲) × ۱۸۰°',
              value: `${toPersianDigits(sumAngles)} درجه`,
            },
            {
              label: 'اندازه هر زاویه داخلی',
              formula: '((n − ۲) × ۱۸۰°) ÷ n',
              value: `${fmtNum(eachAngle)} درجه`,
              highlight: true,
            },
            { label: 'محیط چندضلعی', formula: 'n × ضلع', value: `${fmtNum(n * valA)} واحد` },
            { label: 'مساحت تقریبی', formula: 'چندضلعی منتظم', value: `${fmtNum(area)} واحد مربع` },
          ];
        }
      }
    }

    if (category === '3d') {
      switch (shape3d) {
        case 'cube':
          return [
            {
              label: 'حجم مکعب',
              formula: 'a³',
              value: `${fmtNum(valA ** 3)} واحد مکعب`,
              highlight: true,
            },
            {
              label: 'مساحت کل (۶ وجه)',
              formula: '۶ × a²',
              value: `${fmtNum(6 * valA * valA)} واحد مربع`,
            },
            {
              label: 'مساحت جانبی (۴ وجه)',
              formula: '۴ × a²',
              value: `${fmtNum(4 * valA * valA)} واحد مربع`,
            },
          ];
        case 'cuboid':
          return [
            {
              label: 'حجم مکعب‌مستطیل',
              formula: 'طول × عرض × ارتفاع',
              value: `${fmtNum(valA * valB * valC)} واحد مکعب`,
              highlight: true,
            },
            {
              label: 'مساحت کل',
              formula: '۲(ab + ac + bc)',
              value: `${fmtNum(2 * (valA * valB + valA * valC + valB * valC))} واحد مربع`,
            },
          ];
        case 'cylinder': {
          const vol = Math.PI * valA * valA * valB;
          const lat = 2 * Math.PI * valA * valB;
          const tot = lat + 2 * Math.PI * valA * valA;
          return [
            {
              label: 'حجم استوانه',
              formula: 'πr²h (مساحت قاعده × ارتفاع)',
              value: `${fmtNum(vol)} واحد مکعب`,
              highlight: true,
            },
            { label: 'مساحت جانبی', formula: '۲πrh', value: `${fmtNum(lat)} واحد مربع` },
            { label: 'مساحت کل', formula: '۲πrh + ۲πr²', value: `${fmtNum(tot)} واحد مربع` },
          ];
        }
        case 'cone': {
          const slant = Math.hypot(valA, valB);
          const vol = (Math.PI * valA * valA * valB) / 3;
          const tot = Math.PI * valA * (valA + slant);
          return [
            {
              label: 'حجم مخروط',
              formula: '⅓ × πr²h',
              value: `${fmtNum(vol)} واحد مکعب`,
              highlight: true,
            },
            { label: 'طول مولد (ضلع مایل)', formula: '√(r² + h²)', value: `${fmtNum(slant)} واحد` },
            { label: 'مساحت کل', formula: 'πr(r + l)', value: `${fmtNum(tot)} واحد مربع` },
          ];
        }
        case 'sphere': {
          const vol = (4 / 3) * Math.PI * valA ** 3;
          const area = 4 * Math.PI * valA * valA;
          return [
            {
              label: 'حجم کره',
              formula: '⁴⁄₃ × πr³',
              value: `${fmtNum(vol)} واحد مکعب`,
              highlight: true,
            },
            { label: 'مساحت رویه کره', formula: '۴πr²', value: `${fmtNum(area)} واحد مربع` },
          ];
        }
      }
    }

    // نقاله و زاویه‌سنج
    const angleType =
      protractorDeg === 0
        ? 'زاویه صفر'
        : protractorDeg < 90
        ? 'زاویه تند (حاده)'
        : protractorDeg === 90
        ? 'زاویه راست (قائمه)'
        : protractorDeg < 180
        ? 'زاویه باز (منفرجه)'
        : protractorDeg === 180
        ? 'زاویه نیم‌صفحه'
        : protractorDeg < 360
        ? 'زاویه بازتاب (مقعر)'
        : 'زاویه کامل (یک دور)';

    const rows: MetricRow[] = [
      { label: 'نوع زاویه', formula: 'دسته‌بندی هندسی', value: angleType, highlight: true },
      {
        label: 'مقدار به رادیان',
        formula: '(θ × π) ÷ ۱۸۰',
        value: `${fmtNum((protractorDeg * Math.PI) / 180, 3)} رادیان`,
      },
    ];
    if (protractorDeg <= 90) {
      rows.push({
        label: 'زاویه متمم (تا ۹۰°)',
        formula: '۹۰° − θ',
        value: `${toPersianDigits(90 - protractorDeg)} درجه`,
      });
    }
    if (protractorDeg <= 180) {
      rows.push({
        label: 'زاویه مکمل (تا ۱۸۰°)',
        formula: '۱۸۰° − θ',
        value: `${toPersianDigits(180 - protractorDeg)} درجه`,
      });
    }
    return rows;
  }, [category, shape2d, shape3d, valA, valB, valC, sectorAngle, polySides, protractorDeg]);

  // رندر SVG شکل تعاملی
  const renderSvgContent = () => {
    if (category === 'angle') {
      const cx = 210;
      const cy = 195;
      const r = 135;
      const rad = (protractorDeg * Math.PI) / 180;
      const endX = cx + r * Math.cos(rad);
      const endY = cy - r * Math.sin(rad);
      const arcR = 46;
      const arcEndX = cx + arcR * Math.cos(rad);
      const arcEndY = cy - arcR * Math.sin(rad);
      const largeArc = protractorDeg > 180 ? 1 : 0;

      const ticks = Array.from({ length: 19 }, (_, idx) => idx * 10);

      return (
        <g>
          {/* نیم‌دایره نقاله */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy} Z`}
            fill="#eff6ff"
            stroke="#93c5fd"
            strokeWidth="2"
          />
          {ticks.map((deg) => {
            const tr = (deg * Math.PI) / 180;
            const inner = deg % 30 === 0 ? r - 14 : r - 7;
            const x1 = cx + inner * Math.cos(tr);
            const y1 = cy - inner * Math.sin(tr);
            const x2 = cx + r * Math.cos(tr);
            const y2 = cy - r * Math.sin(tr);
            const lx = cx + (r - 24) * Math.cos(tr);
            const ly = cy - (r - 24) * Math.sin(tr);
            return (
              <g key={deg}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#64748b" strokeWidth={deg % 30 === 0 ? 1.5 : 1} />
                {deg % 30 === 0 && (
                  <text x={lx} y={ly + 3} textAnchor="middle" fontSize="9" fill="#475569" fontWeight="700">
                    {toPersianDigits(deg)}°
                  </text>
                )}
              </g>
            );
          })}

          {/* قطاع زاویه */}
          {protractorDeg > 0 && protractorDeg < 360 && (
            <path
              d={`M ${cx} ${cy} L ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEndX} ${arcEndY} Z`}
              fill="rgba(37, 99, 235, 0.22)"
              stroke="#2563eb"
              strokeWidth="2"
            />
          )}
          {protractorDeg === 360 && (
            <circle cx={cx} cy={cy} r={arcR} fill="rgba(37, 99, 235, 0.22)" stroke="#2563eb" strokeWidth="2" />
          )}

          {/* دو ضلع زاویه */}
          <line x1={cx} y1={cy} x2={cx + r + 15} y2={cy} stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
          <line x1={cx} y1={cy} x2={endX} y2={endY} stroke="#2563eb" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="5" fill="#1d4ed8" />
          <circle cx={endX} cy={endY} r="5" fill="#2563eb" />

          {/* علامت زاویه قائمه */}
          {protractorDeg === 90 && (
            <rect x={cx} y={cy - 18} width="18" height="18" fill="none" stroke="#dc2626" strokeWidth="2" />
          )}

          <text x={cx} y={cy + 34} textAnchor="middle" fontSize="16" fontWeight="900" fill="#1e40af">
            θ = {toPersianDigits(protractorDeg)}°
          </text>
        </g>
      );
    }

    if (category === '2d') {
      const cx = 210;
      const cy = 145;

      if (shape2d === 'square') {
        const s = Math.max(70, Math.min(180, valA * 14));
        const x = cx - s / 2;
        const y = cy - s / 2;
        return (
          <g>
            <rect x={x} y={y} width={s} height={s} fill="rgba(37, 99, 235, 0.14)" stroke="#2563eb" strokeWidth="3" rx="3" />
            <line x1={x} y1={y + s} x2={x + s} y2={y} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5 4" />
            <rect x={x} y={y + s - 14} width="14" height="14" fill="none" stroke="#2563eb" strokeWidth="1.5" />
            <text x={cx} y={y + s + 22} textAnchor="middle" fontSize="13" fontWeight="800" fill="#1e293b">
              ضلع = {fmtNum(valA)}
            </text>
          </g>
        );
      }

      if (shape2d === 'rectangle') {
        const maxDim = Math.max(valA, valB, 1);
        const w = (valA / maxDim) * 220;
        const h = Math.max(48, (valB / maxDim) * 160);
        const x = cx - w / 2;
        const y = cy - h / 2;
        return (
          <g>
            <rect x={x} y={y} width={w} height={h} fill="rgba(16, 185, 129, 0.14)" stroke="#059669" strokeWidth="3" rx="3" />
            <line x1={x} y1={y + h} x2={x + w} y2={y} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={cx} y={y + h + 22} textAnchor="middle" fontSize="13" fontWeight="800" fill="#065f46">
              طول = {fmtNum(valA)}
            </text>
            <text x={x - 14} y={cy + 4} textAnchor="end" fontSize="13" fontWeight="800" fill="#065f46">
              عرض = {fmtNum(valB)}
            </text>
          </g>
        );
      }

      if (shape2d === 'triangle') {
        const w = Math.max(100, Math.min(250, valA * 18));
        const h = Math.max(60, Math.min(170, valB * 16));
        const x1 = cx - w / 2;
        const x2 = cx + w / 2;
        const baseY = 225;
        const apexX = x1 + (valC / 10) * w;
        const apexY = baseY - h;
        return (
          <g>
            <polygon
              points={`${x1},${baseY} ${x2},${baseY} ${apexX},${apexY}`}
              fill="rgba(99, 102, 241, 0.14)"
              stroke="#4f46e5"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {/* خط ارتفاع */}
            <line x1={apexX} y1={apexY} x2={apexX} y2={baseY} stroke="#e11d48" strokeWidth="2.5" strokeDasharray="6 4" />
            <rect x={apexX} y={baseY - 12} width="12" height="12" fill="none" stroke="#e11d48" strokeWidth="1.5" />
            <text x={cx} y={baseY + 24} textAnchor="middle" fontSize="13" fontWeight="800" fill="#312e81">
              قاعده = {fmtNum(valA)}
            </text>
            <text x={apexX + 10} y={apexY + h / 2} textAnchor="start" fontSize="12" fontWeight="800" fill="#be123c">
              ارتفاع = {fmtNum(valB)}
            </text>
          </g>
        );
      }

      if (shape2d === 'pythagoras') {
        const maxLeg = Math.max(valA, valB, 1);
        const w = Math.max(70, (valA / maxLeg) * 180);
        const h = Math.max(60, (valB / maxLeg) * 155);
        const x0 = cx - w / 2;
        const y0 = 220;
        const hyp = Math.hypot(valA, valB);
        return (
          <g>
            <polygon
              points={`${x0},${y0} ${x0 + w},${y0} ${x0},${y0 - h}`}
              fill="rgba(245, 158, 11, 0.16)"
              stroke="#d97706"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <rect x={x0} y={y0 - 16} width="16" height="16" fill="none" stroke="#dc2626" strokeWidth="2" />
            <text x={x0 + w / 2} y={y0 + 22} textAnchor="middle" fontSize="13" fontWeight="800" fill="#92400e">
              a = {fmtNum(valA)}
            </text>
            <text x={x0 - 12} y={y0 - h / 2 + 4} textAnchor="end" fontSize="13" fontWeight="800" fill="#92400e">
              b = {fmtNum(valB)}
            </text>
            <text
              x={x0 + w / 2 + 16}
              y={y0 - h / 2 - 8}
              textAnchor="start"
              fontSize="13"
              fontWeight="900"
              fill="#b91c1c"
            >
              {hideAnswers ? 'c = ؟' : `c = ${fmtNum(hyp)}`}
            </text>
          </g>
        );
      }

      if (shape2d === 'circle') {
        const r = Math.max(55, Math.min(110, valA * 9));
        const rad = (sectorAngle * Math.PI) / 180;
        const ex = cx + r * Math.cos(rad);
        const ey = cy - r * Math.sin(rad);
        const largeArc = sectorAngle > 180 ? 1 : 0;
        return (
          <g>
            <circle cx={cx} cy={cy} r={r} fill="rgba(14, 165, 233, 0.10)" stroke="#0284c7" strokeWidth="3" />
            {sectorAngle < 360 ? (
              <path
                d={`M ${cx} ${cy} L ${cx + r} ${cy} A ${r} ${r} 0 ${largeArc} 0 ${ex} ${ey} Z`}
                fill="rgba(245, 158, 11, 0.30)"
                stroke="#d97706"
                strokeWidth="2.5"
              />
            ) : (
              <circle cx={cx} cy={cy} r={r} fill="rgba(245, 158, 11, 0.22)" stroke="#d97706" strokeWidth="2.5" />
            )}
            <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke="#0369a1" strokeWidth="3" />
            <circle cx={cx} cy={cy} r="4.5" fill="#0369a1" />
            <text x={cx + r / 2} y={cy + 18} textAnchor="middle" fontSize="13" fontWeight="800" fill="#0c4a6e">
              r = {fmtNum(valA)}
            </text>
            <text x={cx} y={cy + r + 24} textAnchor="middle" fontSize="12" fontWeight="700" fill="#b45309">
              زاویه قطاع: {toPersianDigits(sectorAngle)}°
            </text>
          </g>
        );
      }

      if (shape2d === 'trapezoid') {
        const topB = Math.min(valA, valB);
        const botB = Math.max(valA, valB);
        const scale = 220 / Math.max(botB, 1);
        const wBot = botB * scale;
        const wTop = Math.max(40, topB * scale);
        const h = Math.max(55, Math.min(150, valC * 16));
        const yBot = 220;
        const yTop = yBot - h;
        return (
          <g>
            <polygon
              points={`${cx - wBot / 2},${yBot} ${cx + wBot / 2},${yBot} ${cx + wTop / 2},${yTop} ${cx - wTop / 2},${yTop}`}
              fill="rgba(168, 85, 247, 0.14)"
              stroke="#7e22ce"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <line x1={cx - wTop / 2} y1={yTop} x2={cx - wTop / 2} y2={yBot} stroke="#e11d48" strokeWidth="2" strokeDasharray="5 4" />
            <text x={cx} y={yTop - 10} textAnchor="middle" fontSize="12" fontWeight="800" fill="#581c87">
              قاعده بالا = {fmtNum(topB)}
            </text>
            <text x={cx} y={yBot + 22} textAnchor="middle" fontSize="12" fontWeight="800" fill="#581c87">
              قاعده پایین = {fmtNum(botB)}
            </text>
            <text x={cx - wTop / 2 + 8} y={yTop + h / 2 + 4} textAnchor="start" fontSize="12" fontWeight="800" fill="#be123c">
              h = {fmtNum(valC)}
            </text>
          </g>
        );
      }

      if (shape2d === 'parallelogram') {
        const w = Math.max(90, Math.min(190, valA * 15));
        const h = Math.max(55, Math.min(145, valB * 15));
        const shift = Math.min(60, valC * 8);
        const yBot = 215;
        const yTop = yBot - h;
        const x1 = cx - w / 2 - shift / 2;
        return (
          <g>
            <polygon
              points={`${x1},${yBot} ${x1 + w},${yBot} ${x1 + w + shift},${yTop} ${x1 + shift},${yTop}`}
              fill="rgba(20, 184, 166, 0.15)"
              stroke="#0f766e"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <line x1={x1 + shift} y1={yTop} x2={x1 + shift} y2={yBot} stroke="#e11d48" strokeWidth="2" strokeDasharray="5 4" />
            <text x={x1 + w / 2} y={yBot + 22} textAnchor="middle" fontSize="13" fontWeight="800" fill="#134e4a">
              قاعده = {fmtNum(valA)}
            </text>
            <text x={x1 + shift + 8} y={yTop + h / 2} textAnchor="start" fontSize="12" fontWeight="800" fill="#be123c">
              ارتفاع = {fmtNum(valB)}
            </text>
          </g>
        );
      }

      // چندضلعی منتظم
      const n = polySides;
      const r = 102;
      const pts = Array.from({ length: n }, (_, i) => {
        const ang = (i * 2 * Math.PI) / n - Math.PI / 2;
        return `${cx + r * Math.cos(ang)},${cy + r * Math.sin(ang)}`;
      }).join(' ');
      return (
        <g>
          <polygon
            points={pts}
            fill="rgba(59, 130, 246, 0.15)"
            stroke="#2563eb"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx={cx} cy={cy} r="3.5" fill="#2563eb" />
          <text x={cx} y={cy + 4} textAnchor="middle" fontSize="13" fontWeight="900" fill="#1e3a8a">
            {toPersianDigits(n)} ضلعی منتظم
          </text>
          <text x={cx} y={cy + r + 24} textAnchor="middle" fontSize="12" fontWeight="800" fill="#334155">
            طول هر ضلع = {fmtNum(valA)}
          </text>
        </g>
      );
    }

    // احجام سه‌بعدی (3D SVG Isometric)
    const cx = 210;
    const cy = 150;

    if (shape3d === 'cube' || shape3d === 'cuboid') {
      const w = shape3d === 'cube' ? 110 : Math.max(70, Math.min(165, valA * 14));
      const h = shape3d === 'cube' ? 110 : Math.max(60, Math.min(140, valB * 14));
      const d = shape3d === 'cube' ? 45 : Math.max(28, Math.min(68, valC * 9));
      const x = cx - w / 2 - d / 2;
      const y = cy - h / 2 + d / 2;
      return (
        <g>
          {/* خطوط پنهان پشت */}
          <line x1={x + d} y1={y - d} x2={x + d} y2={y + h - d} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1={x + d} y1={y + h - d} x2={x + w + d} y2={y + h - d} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1={x} y1={y + h} x2={x + d} y2={y + h - d} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 4" />
          {/* وجه بالا */}
          <polygon
            points={`${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}`}
            fill="rgba(59, 130, 246, 0.22)"
            stroke="#1d4ed8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* وجه راست */}
          <polygon
            points={`${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${y + h - d} ${x + w},${y + h}`}
            fill="rgba(37, 99, 235, 0.30)"
            stroke="#1d4ed8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* وجه جلو */}
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill="rgba(96, 165, 250, 0.16)"
            stroke="#1d4ed8"
            strokeWidth="2.5"
          />
          <text x={x + w / 2} y={y + h + 20} textAnchor="middle" fontSize="12" fontWeight="800" fill="#1e3a8a">
            {shape3d === 'cube' ? `ضلع = ${fmtNum(valA)}` : `طول = ${fmtNum(valA)}`}
          </text>
          {shape3d === 'cuboid' && (
            <>
              <text x={x - 10} y={y + h / 2} textAnchor="end" fontSize="12" fontWeight="800" fill="#1e3a8a">
                ارتفاع = {fmtNum(valB)}
              </text>
              <text x={x + w + d + 8} y={y + h - d / 2} textAnchor="start" fontSize="12" fontWeight="800" fill="#1e3a8a">
                عرض = {fmtNum(valC)}
              </text>
            </>
          )}
        </g>
      );
    }

    if (shape3d === 'cylinder') {
      const rx = Math.max(46, Math.min(88, valA * 9));
      const ry = Math.round(rx * 0.3);
      const h = Math.max(70, Math.min(155, valB * 14));
      const topY = cy - h / 2;
      const botY = cy + h / 2;
      return (
        <g>
          <path
            d={`M ${cx - rx} ${topY} L ${cx - rx} ${botY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${botY} L ${cx + rx} ${topY}`}
            fill="rgba(16, 185, 129, 0.16)"
            stroke="#047857"
            strokeWidth="2.5"
          />
          <ellipse cx={cx} cy={botY} rx={rx} ry={ry} fill="none" stroke="#047857" strokeWidth="1.5" strokeDasharray="4 4" />
          <ellipse cx={cx} cy={topY} rx={rx} ry={ry} fill="rgba(52, 211, 153, 0.25)" stroke="#047857" strokeWidth="2.5" />
          <line x1={cx} y1={topY} x2={cx + rx} y2={topY} stroke="#e11d48" strokeWidth="2.5" />
          <circle cx={cx} cy={topY} r="3.5" fill="#e11d48" />
          <text x={cx + rx / 2} y={topY - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill="#be123c">
            r = {fmtNum(valA)}
          </text>
          <text x={cx + rx + 12} y={cy + 4} textAnchor="start" fontSize="12" fontWeight="800" fill="#065f46">
            h = {fmtNum(valB)}
          </text>
        </g>
      );
    }

    if (shape3d === 'cone') {
      const rx = Math.max(46, Math.min(88, valA * 9));
      const ry = Math.round(rx * 0.28);
      const h = Math.max(75, Math.min(165, valB * 15));
      const botY = cy + h / 2 - 5;
      const topY = botY - h;
      return (
        <g>
          <path
            d={`M ${cx} ${topY} L ${cx - rx} ${botY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${botY} Z`}
            fill="rgba(249, 115, 22, 0.16)"
            stroke="#c2410c"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <ellipse cx={cx} cy={botY} rx={rx} ry={ry} fill="rgba(251, 146, 60, 0.14)" stroke="#c2410c" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1={cx} y1={topY} x2={cx} y2={botY} stroke="#dc2626" strokeWidth="2" strokeDasharray="5 4" />
          <line x1={cx} y1={botY} x2={cx + rx} y2={botY} stroke="#1d4ed8" strokeWidth="2.5" />
          <text x={cx + rx / 2} y={botY + 22} textAnchor="middle" fontSize="12" fontWeight="800" fill="#1e3a8a">
            r = {fmtNum(valA)}
          </text>
          <text x={cx - 10} y={topY + h / 2} textAnchor="end" fontSize="12" fontWeight="800" fill="#b91c1c">
            h = {fmtNum(valB)}
          </text>
        </g>
      );
    }

    // کره
    const r = Math.max(55, Math.min(102, valA * 9));
    return (
      <g>
        <defs>
          <radialGradient id="sphereGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.25" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={r} fill="url(#sphereGrad)" stroke="#1d4ed8" strokeWidth="2.5" />
        <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.3} fill="none" stroke="#1d4ed8" strokeWidth="1.6" strokeDasharray="5 4" />
        <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke="#dc2626" strokeWidth="2.5" />
        <circle cx={cx} cy={cy} r="4" fill="#dc2626" />
        <text x={cx + r / 2} y={cy - 10} textAnchor="middle" fontSize="13" fontWeight="900" fill="#b91c1c">
          r = {fmtNum(valA)}
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-4">
      {/* نوار انتخاب دسته هندسه */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['2d', 'اشکال دو‌بعدی'],
              ['3d', 'احجام سه‌بعدی'],
              ['angle', 'نقاله و زاویه‌سنج'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                category === id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHideAnswers((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              hideAnswers
                ? 'bg-amber-500 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            {hideAnswers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {hideAnswers ? 'پاسخ مخفی است (پرسش کلاسی)' : 'مخفی کردن پاسخ'}
          </button>

          <button
            type="button"
            onClick={handleBroadcastStage}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <MonitorPlay className="h-3.5 w-3.5" />
            ارسال به تخته ارائه
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            title="ذخیره تصویر PNG"
          >
            <ImageDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* انتخاب زیرشکل */}
      {category === '2d' && (
        <div className="flex flex-wrap gap-1.5">
          {SHAPES_2D.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setShape2d(s.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                shape2d === s.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {category === '3d' && (
        <div className="flex flex-wrap gap-1.5">
          {SHAPES_3D.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setShape3d(s.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                shape3d === s.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* بوم SVG شکل */}
        <div className="space-y-3 lg:col-span-7">
          <div
            ref={stageRef}
            className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
              <span className="font-extrabold text-slate-700">
                {category === 'angle'
                  ? 'نقاله و زاویه‌سنج تعاملی'
                  : category === '2d'
                  ? SHAPES_2D.find((x) => x.id === shape2d)?.label
                  : SHAPES_3D.find((x) => x.id === shape3d)?.label}
              </span>
              <span className="text-[11px]">آزمایشگاه ریاضی معلم‌یار</span>
            </div>

            <svg viewBox="0 0 420 275" className="h-auto w-full select-none">
              {showGrid && (
                <g stroke="#f1f5f9" strokeWidth="1">
                  {Array.from({ length: 21 }, (_, i) => (
                    <line key={`v${i}`} x1={i * 20} y1={0} x2={i * 20} y2={275} />
                  ))}
                  {Array.from({ length: 14 }, (_, i) => (
                    <line key={`h${i}`} x1={0} y1={i * 20} x2={420} y2={i * 20} />
                  ))}
                </g>
              )}
              {renderSvgContent()}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                showGrid
                  ? 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                  : 'border border-slate-200 text-slate-500 dark:border-slate-700'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              خطوط شطرنجی
            </button>

            <div className="flex gap-1.5">
              {category === '2d' && shape2d === 'pythagoras' && (
                <>
                  {[
                    [3, 4],
                    [5, 12],
                    [6, 8],
                  ].map(([pa, pb]) => (
                    <button
                      key={`${pa}-${pb}`}
                      type="button"
                      onClick={() => {
                        setValA(pa);
                        setValB(pb);
                      }}
                      className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300"
                    >
                      مثلث {toPersianDigits(pa)}-{toPersianDigits(pb)}-
                      {toPersianDigits(Math.round(Math.hypot(pa, pb)))}
                    </button>
                  ))}
                </>
              )}
              <button
                type="button"
                onClick={() => openPresenterWindow()}
                className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                باز کردن پنجره ارائه
              </button>
            </div>
          </div>
        </div>

        {/* کنترل‌ها و محاسبات زنده */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                تنظیم ابعاد و زاویه
              </span>
              <button
                type="button"
                onClick={() => {
                  setValA(8);
                  setValB(5);
                  setValC(4);
                  setSectorAngle(120);
                  setPolySides(6);
                  setProtractorDeg(55);
                }}
                className="flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-600"
              >
                <RotateCcw className="h-3 w-3" /> بازنشانی
              </button>
            </div>

            {category === 'angle' ? (
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs font-bold">
                    <span>اندازه زاویه (درجه)</span>
                    <span className="text-blue-600">{toPersianDigits(protractorDeg)}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={protractorDeg}
                    onChange={(e) => setProtractorDeg(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[30, 45, 60, 90, 120, 135, 180, 270].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setProtractorDeg(d)}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold hover:bg-blue-100 dark:bg-slate-800"
                    >
                      {toPersianDigits(d)}°
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* اسلایدر اول (valA) */}
                <div>
                  <div className="mb-1 flex justify-between text-xs font-bold">
                    <span>
                      {category === '2d' && shape2d === 'circle'
                        ? 'شعاع دایره (r)'
                        : category === '3d' &&
                          (shape3d === 'cylinder' || shape3d === 'cone' || shape3d === 'sphere')
                        ? 'شعاع (r)'
                        : category === '2d' && shape2d === 'trapezoid'
                        ? 'قاعده اول'
                        : 'ضلع / طول / قاعده'}
                    </span>
                    <span className="text-blue-600">{fmtNum(valA)}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    step={0.5}
                    value={valA}
                    onChange={(e) => setValA(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                {/* اسلایدر دوم (valB) */}
                {((category === '2d' &&
                  ['rectangle', 'triangle', 'pythagoras', 'trapezoid', 'parallelogram'].includes(
                    shape2d
                  )) ||
                  (category === '3d' && ['cuboid', 'cylinder', 'cone'].includes(shape3d))) && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-bold">
                      <span>
                        {category === '2d' && shape2d === 'trapezoid'
                          ? 'قاعده دوم'
                          : category === '2d' && shape2d === 'rectangle'
                          ? 'عرض (b)'
                          : 'ارتفاع (h)'}
                      </span>
                      <span className="text-blue-600">{fmtNum(valB)}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={20}
                      step={0.5}
                      value={valB}
                      onChange={(e) => setValB(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                )}

                {/* اسلایدر سوم (valC) */}
                {((category === '2d' && ['triangle', 'trapezoid', 'parallelogram'].includes(shape2d)) ||
                  (category === '3d' && shape3d === 'cuboid')) && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-bold">
                      <span>
                        {category === '2d' && shape2d === 'triangle'
                          ? 'موقعیت رأس بالا (نوع مثلث)'
                          : category === '2d' && shape2d === 'trapezoid'
                          ? 'ارتفاع ذوزنقه (h)'
                          : category === '2d' && shape2d === 'parallelogram'
                          ? 'شیب ضلع جانبی'
                          : 'عرض مکعب‌مستطیل'}
                      </span>
                      <span className="text-blue-600">{fmtNum(valC)}</span>
                    </div>
                    <input
                      type="range"
                      min={category === '2d' && shape2d === 'triangle' ? 0 : 1}
                      max={10}
                      step={0.5}
                      value={valC}
                      onChange={(e) => setValC(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                )}

                {/* زاویه قطاع دایره */}
                {category === '2d' && shape2d === 'circle' && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-bold">
                      <span>زاویه قطاع دایره</span>
                      <span className="text-amber-600">{toPersianDigits(sectorAngle)}°</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={360}
                      step={15}
                      value={sectorAngle}
                      onChange={(e) => setSectorAngle(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                )}

                {/* تعداد اضلاع چندضلعی منتظم */}
                {category === '2d' && shape2d === 'polygon' && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-bold">
                      <span>تعداد اضلاع (n)</span>
                      <span className="text-blue-600">{toPersianDigits(polySides)} ضلع</span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={12}
                      step={1}
                      value={polySides}
                      onChange={(e) => setPolySides(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* کارت فرمول‌ها و پاسخ محاسبه‌شده */}
          <Card className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">محاسبه و فرمول‌های زنده</span>
              {hideAnswers && (
                <button
                  type="button"
                  onClick={() => setHideAnswers(false)}
                  className="text-[11px] font-bold text-blue-600 hover:underline"
                >
                  نمایش پاسخ‌ها
                </button>
              )}
            </div>

            <div className="space-y-2">
              {metrics.map((m) => (
                <div
                  key={m.label}
                  className={`flex items-center justify-between gap-2 rounded-xl p-2.5 text-xs ${
                    m.highlight
                      ? 'border border-blue-200 bg-blue-50/70 dark:border-blue-900 dark:bg-blue-950/30'
                      : 'bg-slate-50 dark:bg-slate-800/70'
                  }`}
                >
                  <div>
                    <div className="font-extrabold text-slate-800 dark:text-slate-100">{m.label}</div>
                    <div className="text-[11px] text-slate-500">{m.formula}</div>
                  </div>
                  <div
                    className={`font-black transition ${
                      hideAnswers
                        ? 'select-none rounded-lg bg-slate-200 px-3 py-1 text-slate-400 dark:bg-slate-700'
                        : m.highlight
                        ? 'text-sm text-blue-700 dark:text-blue-300'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {hideAnswers ? '؟؟؟' : m.value}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default GeometryLab;
