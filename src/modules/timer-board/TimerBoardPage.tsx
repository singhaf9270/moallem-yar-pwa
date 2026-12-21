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

  // سنسور صدای کلاس (پردازش کاملاً محلی)
  const [micActive, setMicActive] = useState(false);
  const [noiseLevel, setNoiseLevel] = useState(0);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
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
    return () => window.clearInterval(id);
  }, [running, notify]);

  // ارسال زنده وضعیت تایمر به پنجره ارائه
  useEffect(() => {
    broadcastToPresenter({
      kind: 'timer',
      className: activeClass?.name,
      title: examTitle,
      data: { remainingSec, totalSec, running },
    });
  }, [remainingSec, totalSec, running, examTitle, activeClass?.name]);

  const stopNoiseMeter = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    const context = audioContextRef.current;
    audioContextRef.current = null;
    if (context && context.state !== 'closed') {
      void context.close().catch(() => undefined);
    }
    setMicActive(false);
    setNoiseLevel(0);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      micStreamRef.current?.getTracks().forEach((track) => track.stop());
      const context = audioContextRef.current;
      if (context && context.state !== 'closed') {
        void context.close().catch(() => undefined);
      }
    };
  }, []);

  const selectMinutes = (min: number) => {
    setRunning(false);
    setTotalSec(min * 60);
    setRemainingSec(min * 60);
  };

  const toggleNoiseMeter = async () => {
    if (micActive) {
      stopNoiseMeter();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const context = new AudioContext();
      audioContextRef.current = context;
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);

      const loop = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, value) => sum + value, 0) / data.length;
        setNoiseLevel(Math.min(100, Math.round((avg / 110) * 100)));
        rafRef.current = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      stopNoiseMeter();
      notify('دسترسی به میکروفون داده نشد یا دستگاه فاقد میکروفون است.', 'error');
    }
  };

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const minuteDigits = toPersianDigits(String(mins).padStart(2, '0'));
  const secondDigits = toPersianDigits(String(secs).padStart(2, '0'));
  const pct = totalSec > 0 ? Math.round((remainingSec / totalSec) * 100) : 0;
  const isCritical = remainingSec <= 30 && remainingSec > 0;
  const isFinished = remainingSec === 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Timer className="h-5 w-5 text-amber-600" />
            تایمر آزمون و سکوت‌سنج کلاس
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            مدیریت زمان آزمون و نمایش زنده روی پرده یا پنجره ارائه
          </p>
        </div>
        <button
          type="button"
          onClick={() => openPresenterWindow()}
          className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 transition hover:border-amber-300 hover:bg-amber-100 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <MonitorPlay className="h-4 w-4" />
          نمایش روی پرده
        </button>
      </div>

      <Card className="space-y-5 overflow-hidden text-center">
        <div className="mx-auto w-full max-w-md space-y-2">
          <label htmlFor="exam-title" className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
            عنوان آزمون یا فعالیت
          </label>
          <input
            id="exam-title"
            type="text"
            value={examTitle}
            onChange={(e) => setExamTitle(e.target.value)}
            className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-amber-400 focus:ring-4 focus:ring-amber-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            placeholder="عنوان آزمون را بنویسید"
          />
        </div>

        <div
          dir="ltr"
          className={`mx-auto grid w-full max-w-md grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-3xl border p-3 shadow-inner transition-colors duration-300 sm:gap-4 sm:p-5 ${
            isCritical
              ? 'border-rose-200 bg-rose-50/80 dark:border-rose-900/60 dark:bg-rose-950/30'
              : isFinished
              ? 'border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70'
              : 'border-amber-100 bg-gradient-to-b from-amber-50 to-white dark:border-amber-900/40 dark:from-amber-950/40 dark:to-slate-900'
          }`}
          aria-label={`زمان باقی‌مانده: ${mins} دقیقه و ${secs} ثانیه`}
          aria-live="off"
        >
          <div className="min-w-0 rounded-2xl border border-white/80 bg-white/85 px-2 py-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 sm:px-4 sm:py-5">
            <div
              className={`font-[Vazirmatn] text-5xl font-black leading-none tabular-nums tracking-tight sm:text-6xl ${
                isCritical ? 'text-rose-600 dark:text-rose-300' : 'text-slate-800 dark:text-white'
              }`}
              dir="ltr"
            >
              {minuteDigits}
            </div>
            <div className="mt-3 text-[11px] font-bold text-slate-500 dark:text-slate-400">دقیقه</div>
          </div>

          <div className={`pb-5 text-3xl font-black sm:text-4xl ${isCritical ? 'text-rose-300' : 'text-amber-400'}`} aria-hidden="true">
            :
          </div>

          <div className="min-w-0 rounded-2xl border border-white/80 bg-white/85 px-2 py-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 sm:px-4 sm:py-5">
            <div
              className={`font-[Vazirmatn] text-5xl font-black leading-none tabular-nums tracking-tight sm:text-6xl ${
                isCritical ? 'text-rose-600 dark:text-rose-300' : 'text-slate-800 dark:text-white'
              }`}
              dir="ltr"
            >
              {secondDigits}
            </div>
            <div className="mt-3 text-[11px] font-bold text-slate-500 dark:text-slate-400">ثانیه</div>
          </div>
        </div>

        <div className="mx-auto flex min-h-6 items-center justify-center gap-2 text-xs font-bold">
          <span className={`h-2 w-2 rounded-full ${isFinished ? 'bg-slate-400' : running ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'}`} />
          <span className={isCritical ? 'text-rose-600 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'}>
            {isFinished ? 'زمان آزمون به پایان رسید' : running ? 'شمارش معکوس فعال است' : 'تایمر آماده شروع است'}
          </span>
        </div>

        <div className="mx-auto max-w-md space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>زمان باقی‌مانده</span>
            <span>{toPersianDigits(pct)}٪</span>
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            aria-label="درصد زمان باقی‌مانده"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div
              className={`h-full rounded-full transition-[width] duration-500 ease-out ${
                isCritical || isFinished
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-l from-amber-400 via-amber-500 to-orange-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((value) => !value)}
            disabled={isFinished}
            className="flex min-w-36 items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-amber-500/20 transition hover:-translate-y-0.5 hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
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
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            شروع مجدد
          </button>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">انتخاب زمان آزمون</div>
          <div className="flex flex-wrap justify-center gap-2">
            {PRESETS.map((minute) => (
              <button
                key={minute}
                type="button"
                onClick={() => selectMinutes(minute)}
                aria-pressed={totalSec === minute * 60}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  totalSec === minute * 60
                    ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {toPersianDigits(minute)} دقیقه
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold">سنسور سکوت کلاس</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
              تحلیل بلندی صدای محیط به‌صورت محلی؛ هیچ صدایی ضبط یا به سرور ارسال نمی‌شود.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleNoiseMeter}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white transition ${
              micActive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {micActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {micActive ? 'خاموش کردن' : 'فعال‌سازی میکروفون'}
          </button>
        </div>

        {micActive ? (
          <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="text-slate-700 dark:text-slate-200">
                {noiseLevel < 35
                  ? 'کلاس آرام است'
                  : noiseLevel < 70
                  ? 'همهمه متوسط'
                  : 'صدای کلاس زیاد است'}
              </span>
              <span className="tabular-nums text-slate-500">{toPersianDigits(noiseLevel)}٪</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className={`h-full rounded-full transition-[width] duration-150 ${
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
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400 dark:border-slate-700">
            برای مشاهده میزان صدای کلاس، سنسور را فعال کنید.
          </div>
        )}
      </Card>
    </div>
  );
};

export default TimerBoardPage;
