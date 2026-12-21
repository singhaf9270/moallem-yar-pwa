import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  MonitorPlay,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import { Card } from '../../sdk/ui/Primitives';
import { toPersianDigits } from '../../sdk/jalali';
import { playBellEnd } from '../../sdk/sound';
import { broadcastToPresenter, openPresenterWindow } from '../../core/presenter/presenterChannel';
import { useApp } from '../../core/context/AppContext';

const PRESETS = [1, 3, 5, 10, 15, 30, 45];

export const TimerBoardPage: React.FC = () => {
  const { activeClass, notify } = useApp();
  const [totalSec, setTotalSec] = useState(5 * 60);
  const [remainingSec, setRemainingSec] = useState(5 * 60);
  const [running, setRunning] = useState(false);
  const [examTitle, setExamTitle] = useState('زمان انجام فعالیت کلاسی');

  // سنسور صدای کلاس (میکروفون آفلاین با Web Audio API)
  const [micActive, setMicActive] = useState(false);
  const [noiseLevel, setNoiseLevel] = useState(0);
  const micStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playBellEnd();
          notify('زمان به پایان رسید!', 'warn');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, notify]);

  // ارسال زنده به پنجره ارائه
  useEffect(() => {
    broadcastToPresenter({
      kind: 'timer',
      className: activeClass?.name,
      title: examTitle,
      data: { remainingSec, totalSec, running },
    });
  }, [remainingSec, totalSec, running, examTitle, activeClass?.name]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const selectMinutes = (min: number) => {
    setRunning(false);
    setTotalSec(min * 60);
    setRemainingSec(min * 60);
  };

  const toggleNoiseMeter = async () => {
    if (micActive) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setMicActive(false);
      setNoiseLevel(0);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);

      const loop = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setNoiseLevel(Math.min(100, Math.round((avg / 110) * 100)));
        rafRef.current = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      notify('دسترسی به میکروفون داده نشد یا دستگاه فاقد میکروفون است.', 'error');
    }
  };

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formatted = `${toPersianDigits(String(mins).padStart(2, '0'))}:${toPersianDigits(
    String(secs).padStart(2, '0')
  )}`;
  const pct = totalSec > 0 ? Math.round((remainingSec / totalSec) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Timer className="h-5 w-5 text-amber-600" />
            تایمر آزمون و سکوت‌سنج کلاس
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            مناسب مدیریت زمان آزمون در کلاس حضوری و نمایش زنده روی اسکرین‌شیر کلاس مجازی
          </p>
        </div>
        <button
          type="button"
          onClick={() => openPresenterWindow()}
          className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300"
        >
          <MonitorPlay className="h-4 w-4" />
          نمایش روی پنجره ارائه
        </button>
      </div>

      <Card className="space-y-5 text-center">
        <input
          type="text"
          value={examTitle}
          onChange={(e) => setExamTitle(e.target.value)}
          className="mx-auto block w-full max-w-md rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-sm font-bold outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800"
        />

        <div
          className={`font-mono text-6xl font-black tracking-wider sm:text-7xl ${
            remainingSec <= 30 && remainingSec > 0
              ? 'text-rose-600 animate-pulse'
              : 'text-slate-800 dark:text-white'
          }`}
          dir="ltr"
        >
          {formatted}
        </div>

        {/* نوار پیشرفت */}
        <div className="mx-auto h-3 max-w-md overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pct > 30 ? 'bg-gradient-to-l from-amber-500 to-orange-500' : 'bg-rose-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="flex items-center gap-2 rounded-2xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-white shadow hover:bg-amber-600"
          >
            {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            {running ? 'توقف موقت' : 'شروع شمارش'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setRemainingSec(totalSec);
            }}
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold hover:bg-slate-50 dark:border-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            از نو
          </button>
        </div>

        <div className="flex flex-wrap justify-center gap-1.5 pt-2">
          {PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => selectMinutes(m)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                totalSec === m * 60
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {toPersianDigits(m)} دقیقه
            </button>
          ))}
        </div>
      </Card>

      {/* سنسور صدای کلاس */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">سنسور سکوت کلاس (پردازش ۱۰۰٪ محلی)</h3>
            <p className="text-xs text-slate-500">
              صدا به هیچ سروری ارسال نمی‌شود و صرفاً میزان بلندی صدای محیط را نمایش می‌دهد.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleNoiseMeter}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white ${
              micActive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {micActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {micActive ? 'خاموش کردن' : 'روشن کردن سنسور'}
          </button>
        </div>

        {micActive && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span>
                وضعیت:{' '}
                {noiseLevel < 35
                  ? 'آرام و عالی 🟢'
                  : noiseLevel < 70
                  ? 'همهمه متوسط 🟡'
                  : 'سر و صدای زیاد! 🔴'}
              </span>
              <span>{toPersianDigits(noiseLevel)}٪</span>
            </div>
            <div className="h-4 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full transition-all duration-100 ${
                  noiseLevel < 35
                    ? 'bg-emerald-500'
                    : noiseLevel < 70
                    ? 'bg-amber-500'
                    : 'bg-rose-600'
                }`}
                style={{ width: `${noiseLevel}%` }}
              />
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export default TimerBoardPage;
