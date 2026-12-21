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
          const pct = total > 0 ? Math.round((rem / total) * 100) : 0;
          return (
            <div className="w-full max-w-2xl space-y-6">
              <div className="text-2xl font-extrabold text-sky-200">{payload.title}</div>
              <div
                dir="ltr"
                className={`font-mono text-8xl font-black sm:text-9xl ${
                  rem <= 30 && rem > 0 ? 'animate-pulse text-rose-400' : 'text-white'
                }`}
              >
                {toPersianDigits(String(mins).padStart(2, '0'))}:
                {toPersianDigits(String(secs).padStart(2, '0'))}
              </div>
              <div className="h-5 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    pct > 30 ? 'bg-gradient-to-l from-amber-400 to-orange-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })()}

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
