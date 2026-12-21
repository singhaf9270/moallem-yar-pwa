import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  MonitorPlay,
  PenTool,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Card } from '../../sdk/ui/Primitives';
import { broadcastToPresenter, openPresenterWindow } from '../../core/presenter/presenterChannel';
import { useApp } from '../../core/context/AppContext';

type BoardBg = 'white' | 'grid' | 'lined' | 'dark';

interface Stroke {
  color: string;
  size: number;
  eraser: boolean;
  points: { x: number; y: number }[];
}

const PEN_COLORS = [
  { id: 'ink', value: '#0f172a', label: 'مشکی' },
  { id: 'blue', value: '#2563eb', label: 'آبی' },
  { id: 'red', value: '#e11d48', label: 'قرمز' },
  { id: 'green', value: '#059669', label: 'سبز' },
  { id: 'amber', value: '#f59e0b', label: 'نارنجی' },
  { id: 'white', value: '#ffffff', label: 'سفید (تخته سیاه)' },
];

const WORK_SYMBOLS = [
  { id: 'silence', emoji: '🤫', title: 'سکوت مطلق', desc: 'لطفاً در سکوت کامل روی تمرین یا آزمون تمرکز کنید.', color: '#e11d48' },
  { id: 'whisper', emoji: '💬', title: 'مشورت آرام با هم‌میزی', desc: 'می‌توانید با صدای آرام با هم‌میزی خود مشورت کنید.', color: '#0284c7' },
  { id: 'group', emoji: '👥', title: 'کار گروهی فعال', desc: 'با اعضای گروه خود گفتگو و همفکری کنید.', color: '#059669' },
  { id: 'ask', emoji: '✋', title: 'سوال دارید؟ دست بالا!', desc: 'برای پرسش یا راهنمایی دست خود را بالا ببرید.', color: '#7c3aed' },
];

export const WhiteboardPage: React.FC = () => {
  const { activeClass, notify } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [bg, setBg] = useState<BoardBg>('grid');
  const [color, setColor] = useState('#0f172a');
  const [size, setSize] = useState(3);
  const [eraser, setEraser] = useState(false);
  const [liveSync, setLiveSync] = useState(true);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const drawingRef = useRef(false);

  const redrawCanvas = (list: Stroke[], currentBg: BoardBg) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // پس‌زمینه
    ctx.fillStyle = currentBg === 'dark' ? '#0f172a' : '#ffffff';
    ctx.fillRect(0, 0, w, h);

    if (currentBg === 'grid') {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    } else if (currentBg === 'lined') {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let y = 36; y <= h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    // خطوط کشیده‌شده
    for (const s of list) {
      if (s.points.length < 2) continue;
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = s.eraser ? s.size * 5 : s.size;
      ctx.strokeStyle = s.eraser ? (currentBg === 'dark' ? '#0f172a' : '#ffffff') : s.color;
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    redrawCanvas(strokes, bg);
    if (liveSync && canvasRef.current) {
      broadcastToPresenter({
        kind: 'whiteboard',
        className: activeClass?.name,
        title: 'تخته کلاس زنده',
        data: { imageDataUrl: canvasRef.current.toDataURL('image/png') },
      });
    }
  }, [strokes, bg, liveSync, activeClass?.name]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    const pressureFactor = e.pointerType === 'pen' && e.pressure > 0 ? 0.7 + e.pressure * 0.8 : 1;
    activeStrokeRef.current = {
      color,
      size: Math.max(1.5, size * pressureFactor),
      eraser,
      points: [pt, { x: pt.x + 0.2, y: pt.y + 0.2 }],
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    const pt = getPoint(e);
    activeStrokeRef.current.points.push(pt);
    redrawCanvas([...strokes, activeStrokeRef.current], bg);
  };

  const finishStroke = () => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    drawingRef.current = false;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = `تخته-کلاس-${Date.now()}.png`;
    a.click();
    notify('تصویر تخته با فرمت PNG ذخیره شد.', 'success');
  };

  const pushWorkSymbol = (sym: (typeof WORK_SYMBOLS)[0]) => {
    broadcastToPresenter({
      kind: 'status',
      className: activeClass?.name,
      title: sym.title,
      subtitle: sym.desc,
      data: { emoji: sym.emoji, color: sym.color },
    });
    notify(`تابلوی «${sym.title}» روی پنجره ارائه نمایش داده شد.`, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <PenTool className="h-5 w-5 text-blue-600" />
            تخته وایت‌برد سریع و تابلوی وضعیت کلاس
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            سازگار با قلم نوری، ماوس و لمس — پخش زنده روی پنجره ارائه در کلاس مجازی و پروژکتور
          </p>
        </div>

        <button
          type="button"
          onClick={() => openPresenterWindow()}
          className="flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300"
        >
          <MonitorPlay className="h-4 w-4" />
          باز کردن پنجره ارائه
        </button>
      </div>

      {/* نوار ابزار تخته */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          {PEN_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setColor(c.value);
                setEraser(false);
              }}
              title={c.label}
              className={`h-7 w-7 rounded-full border border-slate-300 transition ${
                !eraser && color === c.value ? 'scale-110 ring-2 ring-blue-500 ring-offset-2' : ''
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}

          <button
            type="button"
            onClick={() => setEraser((v) => !v)}
            className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold ${
              eraser
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Eraser className="h-4 w-4" /> پاک‌کن
          </button>

          <input
            type="range"
            min={2}
            max={12}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-20 accent-blue-600"
            title="ضخامت قلم"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              ['white', 'سفید'],
              ['grid', 'شطرنجی'],
              ['lined', 'خط‌دار'],
              ['dark', 'تخته سیاه'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setBg(id);
                if (id === 'dark' && color === '#0f172a') setColor('#ffffff');
                if (id !== 'dark' && color === '#ffffff') setColor('#0f172a');
              }}
              className={`rounded-lg px-2.5 py-1.5 font-bold ${
                bg === id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700"
            title="بازگشت (Undo)"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setStrokes([])}
            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900"
            title="پاک کردن کل تخته"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" /> ذخیره PNG
          </button>
        </div>
      </Card>

      {/* بوم اصلی وایت‌برد */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800">
        <canvas
          ref={canvasRef}
          width={1200}
          height={640}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="h-[360px] w-full cursor-crosshair touch-none sm:h-[460px]"
        />
      </div>

      {/* تابلوی وضعیت کلاس برای پنجره ارائه (ClassroomScreen Style) */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold">تابلوی وضعیت کلاس (ارسال آنی به پنجره ارائه)</h3>
            <p className="text-xs text-slate-500">
              با یک کلیک وضعیت نظم و فعالیت کلاس را روی پروژکتور یا اسکرین‌شیر نمایش دهید.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold">
            <input
              type="checkbox"
              checked={liveSync}
              onChange={(e) => setLiveSync(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            پخش زنده تخته در پنجره ارائه
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {WORK_SYMBOLS.map((sym) => (
            <button
              key={sym.id}
              type="button"
              onClick={() => pushWorkSymbol(sym)}
              className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-center transition hover:-translate-y-0.5 hover:border-blue-400 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50"
            >
              <span className="text-2xl">{sym.emoji}</span>
              <span className="text-xs font-extrabold">{sym.title}</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default WhiteboardPage;
