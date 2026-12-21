import React, { useEffect, useState } from 'react';
import { MonitorPlay, Sparkles } from 'lucide-react';
import { subscribePresenter } from '../presenter/presenterChannel';
import type { PresenterPayload } from '../types/core';
import { formatJalaliFull, toPersianDigits, todayJalali } from '../../sdk/jalali';

export const PresenterPage: React.FC = () => {
  const [payload, setPayload] = useState<PresenterPayload>({
    kind: 'idle',
    title: 'آماده نمایش برای کلاس',
    sentAt: Date.now(),
  });

  useEffect(() => {
    return subscribePresenter((msg) => setPayload(msg));
  }, []);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 text-white sm:p-10">
      <header className="flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600">
            <MonitorPlay className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-black">پنجره ارائه امن معلم‌یار</div>
            <div className="text-xs text-slate-400">
              {payload.className || 'بدون نمایش نمرات و اطلاعات خصوصی'}
            </div>
          </div>
        </div>
        <div className="rounded-xl bg-white/10 px-3.5 py-1.5 text-xs font-bold">
          {formatJalaliFull(todayJalali())}
        </div>
      </header>

      <main className="my-auto flex flex-col items-center justify-center py-6 text-center">
        {payload.kind === 'picker' && (
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-bold text-amber-300">
              <Sparkles className="h-4 w-4" />
              {payload.title}
            </div>
            <div
              className={`text-5xl font-black sm:text-7xl ${
                payload.data?.done ? 'scale-105 text-amber-300' : 'text-white'
              } transition-all`}
            >
              {String(payload.data?.currentName ?? '...')}
            </div>
          </div>
        )}

        {payload.kind === 'timer' && (() => {
          const rem = Number(payload.data?.remainingSec ?? 0);
          const total = Number(payload.data?.totalSec ?? 1);
          const mins = Math.floor(rem / 60);
          const secs = rem % 60;
          const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((rem / total) * 100))) : 0;
          const running = Boolean(payload.data?.running);
          const finished = rem === 0;
          const critical = rem <= 30 && rem > 0;
          const digitsClass = (finished || critical) ? 'text-rose-300' : 'text-white';
          return (
            <section className="w-full max-w-6xl space-y-8 sm:space-y-12">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-bold text-sky-100">
                  <span className={"h-2.5 w-2.5 rounded-full " + (finished ? 'bg-rose-400' : running ? 'animate-pulse bg-emerald-400' : 'bg-amber-300')} />
                  {finished ? 'زمان به پایان رسید' : running ? 'آزمون در حال برگزاری است' : 'تایمر متوقف است'}
                </div>
                <h1 className="mx-auto max-w-4xl text-2xl font-black leading-relaxed text-sky-100 sm:text-4xl">
                  {payload.title || 'زمان باقی‌مانده'}
                </h1>
              </div>
              <div dir="ltr" className="mx-auto grid w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-[2rem] border border-white/15 bg-slate-950/45 p-3 shadow-2xl shadow-black/30 backdrop-blur-md sm:gap-6 sm:p-8">
                <div className="min-w-0 rounded-3xl border border-white/10 bg-white/[0.06] px-2 py-6 sm:px-6 sm:py-10">
                  <div dir="ltr" className={"font-[Vazirmatn] text-[clamp(4.5rem,13vw,10rem)] font-black leading-none tabular-nums tracking-tight " + digitsClass}>
                    {toPersianDigits(String(mins).padStart(2, '0'))}
                  </div>
                  <div className="mt-4 text-sm font-bold tracking-wide text-slate-300 sm:text-lg">دقیقه</div>
                </div>
                <div className={"pb-8 text-5xl font-black sm:pb-10 sm:text-8xl " + (critical ? 'text-rose-300' : 'text-amber-300')}>:</div>
                <div className="min-w-0 rounded-3xl border border-white/10 bg-white/[0.06] px-2 py-6 sm:px-6 sm:py-10">
                  <div dir="ltr" className={"font-[Vazirmatn] text-[clamp(4.5rem,13vw,10rem)] font-black leading-none tabular-nums tracking-tight " + digitsClass}>
                    {toPersianDigits(String(secs).padStart(2, '0'))}
                  </div>
                  <div className="mt-4 text-sm font-bold tracking-wide text-slate-300 sm:text-lg">ثانیه</div>
                </div>
              </div>
              <div className="mx-auto w-full max-w-5xl space-y-3">
                <div className="flex items-center justify-between text-sm font-bold text-slate-300">
                  <span>زمان باقی‌مانده</span>
                  <span>{toPersianDigits(pct)}٪</span>
                </div>
                <div className="h-4 overflow-hidden rounded-full border border-white/10 bg-white/10 sm:h-6">
                  <div className={"h-full rounded-full transition-[width] duration-700 " + (critical || finished ? 'bg-rose-500' : 'bg-gradient-to-l from-amber-300 via-amber-400 to-orange-500')} style={{ width: String(pct) + '%' }} />
                </div>
              </div>
            </section>
          );
        })()}}

        {payload.kind === 'groups' && (() => {
          const groups = (payload.data?.groups as string[][]) ?? [];
          return (
            <div className="w-full max-w-5xl space-y-6">
              <h2 className="text-2xl font-black text-cyan-300">{payload.title}</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {groups.map((members, idx) => (
                  <div
                    key={idx}
                    className="rounded-3xl border border-white/15 bg-white/10 p-5 text-right backdrop-blur-sm"
                  >
                    <div className="mb-3 text-lg font-black text-amber-300">
                      گروه {toPersianDigits(idx + 1)}
                    </div>
                    <ul className="space-y-2 text-lg font-semibold">
                      {members.map((m, i) => (
                        <li key={i} className="rounded-xl bg-white/10 px-3 py-1.5">
                          {m}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {payload.kind === 'whiteboard' && typeof payload.data?.imageDataUrl === 'string' && (
          <div className="w-full max-w-5xl space-y-3">
            <img
              src={payload.data.imageDataUrl}
              alt="تخته کلاس زنده"
              className="mx-auto max-h-[75vh] w-full rounded-3xl border border-white/15 bg-white object-contain shadow-2xl"
            />
          </div>
        )}

        {payload.kind === 'status' && (
          <div
            className="w-full max-w-2xl rounded-3xl border border-white/20 p-10 shadow-2xl"
            style={{ backgroundColor: String(payload.data?.color ?? '#2563eb') }}
          >
            <div className="text-7xl">{String(payload.data?.emoji ?? '✨')}</div>
            <h1 className="mt-4 text-4xl font-black sm:text-5xl">{payload.title}</h1>
            {payload.subtitle && (
              <p className="mt-3 text-lg font-medium text-white/90">{payload.subtitle}</p>
            )}
          </div>
        )}

        {(payload.kind === 'idle' || payload.kind === 'clear' || payload.kind === 'banner') && (
          <div className="max-w-xl space-y-3">
            <h1 className="text-4xl font-black">خوش آمدید به کلاس!</h1>
            <p className="text-sm leading-7 text-slate-300">
              این پنجره را در کلاس مجازی (اسکای‌روم، گوگل‌میت، شاد) یا روی دیتاپروژکتور به اشتراک بگذارید. هر زمان در پنل اصلی گردونه، تایمر، گروه‌بندی، وایت‌برد یا تابلوی وضعیت کلاس را اجرا کنید، اینجا زنده نمایش داده می‌شود.
            </p>
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-slate-500">
        معلم‌یار — حالت ارائه امن (بدون دسترسی به نمرات و اطلاعات خصوصی)
      </footer>
    </div>
  );
};
