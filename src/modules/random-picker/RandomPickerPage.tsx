import React, { useMemo, useState } from 'react';
import {
  Dices,
  MonitorPlay,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  saveModuleSetting,
  useModuleRecords,
  useModuleSetting,
} from '../../sdk/useModuleStore';
import { Card, NoClassEmptyState } from '../../sdk/ui/Primitives';
import { toPersianDigits, todayJalali } from '../../sdk/jalali';
import { playSuccessChime, playTickSound } from '../../sdk/sound';
import { broadcastToPresenter, openPresenterWindow } from '../../core/presenter/presenterChannel';

export const RandomPickerPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, selectedDateJalali, notify } = useApp();
  const [excludeAbsent, setExcludeAbsent] = useState(true);
  const [fairRound, setFairRound] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [displayName, setDisplayName] = useState<string>('');
  const [winnerId, setWinnerId] = useState<string | null>(null);

  const todayAttendance = useModuleRecords('attendance', activeClassId, {
    dateJalali: selectedDateJalali,
    type: 'daily',
  });

  const settingKey = `random-picker:${activeClassId}`;
  const pickerState = useModuleSetting<{ pickedIds: string[] }>(settingKey, { pickedIds: [] });

  const absentIds = useMemo(() => {
    const set = new Set<string>();
    for (const r of todayAttendance) {
      if (r.studentId && r.payload.status === 'absent') {
        set.add(r.studentId);
      }
    }
    return set;
  }, [todayAttendance]);

  const eligibleStudents = useMemo(() => {
    let list = activeStudents;
    if (excludeAbsent) {
      list = list.filter((s) => !absentIds.has(s.id));
    }
    if (fairRound) {
      const remaining = list.filter((s) => !pickerState.pickedIds.includes(s.id));
      return remaining;
    }
    return list;
  }, [activeStudents, excludeAbsent, absentIds, fairRound, pickerState.pickedIds]);

  if (!activeClass) return <NoClassEmptyState />;

  const resetRound = async () => {
    await saveModuleSetting(settingKey, 'random-picker', { pickedIds: [] });
    setWinnerId(null);
    setDisplayName('');
    notify('دور پرسش کلاسی بازنشانی شد؛ همه دانش‌آموزان دوباره در چرخه هستند.', 'info');
  };

  const handleSpin = async () => {
    if (spinning) return;
    let pool = eligibleStudents;
    if (pool.length === 0) {
      if (fairRound && activeStudents.length > 0) {
        await saveModuleSetting(settingKey, 'random-picker', { pickedIds: [] });
        pool = excludeAbsent
          ? activeStudents.filter((s) => !absentIds.has(s.id))
          : activeStudents;
        notify('دور قبلی کامل شد؛ دور جدید آغاز گردید!', 'info');
      }
      if (pool.length === 0) {
        notify('دانش‌آموزی برای انتخاب وجود ندارد.', 'warn');
        return;
      }
    }

    setSpinning(true);
    setWinnerId(null);

    const finalWinner = pool[Math.floor(Math.random() * pool.length)];
    let step = 0;
    const totalSteps = 18;

    const tick = () => {
      step++;
      const preview = pool[Math.floor(Math.random() * pool.length)];
      setDisplayName(preview.fullName);
      if (soundOn) playTickSound();
      broadcastToPresenter({
        kind: 'picker',
        className: activeClass.name,
        title: 'در حال انتخاب تصادفی...',
        data: { currentName: preview.fullName, done: false },
      });

      if (step < totalSteps) {
        setTimeout(tick, 55 + step * 11);
      } else {
        setDisplayName(finalWinner.fullName);
        setWinnerId(finalWinner.id);
        setSpinning(false);
        if (soundOn) playSuccessChime();

        broadcastToPresenter({
          kind: 'picker',
          className: activeClass.name,
          title: 'نوبت پاسخگویی',
          data: { currentName: finalWinner.fullName, done: true },
        });

        if (fairRound) {
          const nextPicked = Array.from(new Set([...pickerState.pickedIds, finalWinner.id]));
          saveModuleSetting(settingKey, 'random-picker', { pickedIds: nextPicked });
        }
      }
    };

    tick();
  };

  const giveQuickBonus = async () => {
    if (!winnerId) return;
    await saveModuleRecord({
      moduleId: 'gradebook',
      classId: activeClassId,
      studentId: winnerId,
      dateJalali: todayJalali(),
      type: 'bonus',
      payload: { delta: 1 },
    });
    notify(`یک مثبت کلاسی برای ${displayName} ثبت شد!`, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Dices className="h-5 w-5 text-violet-600" />
            گردونه انتخاب عادلانه
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            باقی‌مانده در این دور: {toPersianDigits(eligibleStudents.length)} نفر
            {excludeAbsent && absentIds.size > 0
              ? ` (${toPersianDigits(absentIds.size)} غایب امروز حذف شدند)`
              : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            openPresenterWindow();
            notify('پنجره ارائه برای اسکرین‌شیر در کلاس مجازی باز شد.', 'info');
          }}
          className="flex items-center gap-1.5 rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700 hover:bg-violet-100 dark:bg-violet-950/50 dark:text-violet-300"
        >
          <MonitorPlay className="h-4 w-4" />
          نمایش در پنجره ارائه
        </button>
      </div>

      {/* کارت اصلی نمایشگر گردونه */}
      <Card className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-700 p-8 text-center text-white">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          {spinning ? 'در حال قرعه‌کشی...' : winnerId ? 'منتخب این نوبت' : activeClass.name}
        </div>

        <div
          className={`my-6 min-h-[72px] flex items-center justify-center text-3xl font-black tracking-tight transition-transform sm:text-5xl ${
            spinning ? 'scale-105 opacity-90' : winnerId ? 'scale-110 text-amber-300' : 'opacity-80'
          }`}
        >
          {displayName || 'آماده انتخاب!'}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="flex items-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-sm font-extrabold text-indigo-700 shadow-lg transition hover:scale-105 active:scale-95 disabled:opacity-60"
          >
            <Dices className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
            {spinning ? 'صبر کنید...' : 'انتخاب دانش‌آموز'}
          </button>

          {winnerId && !spinning && (
            <button
              type="button"
              onClick={giveQuickBonus}
              className="flex items-center gap-1.5 rounded-2xl bg-emerald-500 px-4 py-3.5 text-xs font-bold text-white shadow hover:bg-emerald-600"
            >
              <ThumbsUp className="h-4 w-4" />
              ثبت مثبت کلاسی
            </button>
          )}
        </div>
      </Card>

      {/* تنظیمات گردونه */}
      <Card className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap gap-4">
          <label className="flex cursor-pointer items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={excludeAbsent}
              onChange={(e) => setExcludeAbsent(e.target.checked)}
              className="h-4 w-4 rounded accent-violet-600"
            />
            حذف خودکار غایبین امروز
          </label>
          <label className="flex cursor-pointer items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={fairRound}
              onChange={(e) => setFairRound(e.target.checked)}
              className="h-4 w-4 rounded accent-violet-600"
            />
            حالت عادلانه (عدم تکرار تا پایان دور)
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className="flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold dark:border-slate-700"
          >
            {soundOn ? <Volume2 className="h-4 w-4 text-emerald-600" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
            صدا
          </button>
          <button
            type="button"
            onClick={resetRound}
            className="flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold hover:bg-slate-50 dark:border-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            شروع دور جدید
          </button>
        </div>
      </Card>
    </div>
  );
};

export default RandomPickerPage;
