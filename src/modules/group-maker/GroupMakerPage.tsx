import React, { useMemo, useState } from 'react';
import { MonitorPlay, Share2, Shuffle, UsersRound } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { useModuleRecords } from '../../sdk/useModuleStore';
import { Card, NoClassEmptyState } from '../../sdk/ui/Primitives';
import { toPersianDigits } from '../../sdk/jalali';
import { shareOrCopyText } from '../../sdk/export';
import { broadcastToPresenter, openPresenterWindow } from '../../core/presenter/presenterChannel';

const TEAM_COLORS = [
  'border-blue-200 bg-blue-50/70 dark:border-blue-900 dark:bg-blue-950/30',
  'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30',
  'border-violet-200 bg-violet-50/70 dark:border-violet-900 dark:bg-violet-950/30',
  'border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30',
  'border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30',
  'border-cyan-200 bg-cyan-50/70 dark:border-cyan-900 dark:bg-cyan-950/30',
];

export const GroupMakerPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, selectedDateJalali, notify } = useApp();
  const [groupCount, setGroupCount] = useState(3);
  const [excludeAbsent, setExcludeAbsent] = useState(true);
  const [groups, setGroups] = useState<string[][]>([]);

  const todayAttendance = useModuleRecords('attendance', activeClassId, {
    dateJalali: selectedDateJalali,
    type: 'daily',
  });

  const absentIds = useMemo(() => {
    const s = new Set<string>();
    for (const r of todayAttendance) {
      if (r.studentId && r.payload.status === 'absent') s.add(r.studentId);
    }
    return s;
  }, [todayAttendance]);

  if (!activeClass) return <NoClassEmptyState />;

  const generateGroups = () => {
    const pool = (excludeAbsent
      ? activeStudents.filter((s) => !absentIds.has(s.id))
      : activeStudents
    ).map((s) => s.fullName);

    if (pool.length === 0) {
      notify('دانش‌آموزی برای گروه‌بندی وجود ندارد.', 'warn');
      return;
    }

    // Fisher-Yates Shuffle
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const k = Math.max(2, Math.min(groupCount, shuffled.length));
    const result: string[][] = Array.from({ length: k }, () => []);
    shuffled.forEach((name, idx) => {
      result[idx % k].push(name);
    });

    setGroups(result);
    broadcastToPresenter({
      kind: 'groups',
      className: activeClass.name,
      title: `گروه‌بندی فعالیت کلاسی (${toPersianDigits(k)} گروه)`,
      data: { groups: result },
    });
    notify(`${toPersianDigits(k)} گروه تصادفی ساخته شد.`, 'success');
  };

  const handleShare = async () => {
    if (groups.length === 0) return;
    const text = [
      `👥 گروه‌بندی کلاس ${activeClass.name}`,
      ...groups.map(
        (members, idx) =>
          `\n🔹 گروه ${toPersianDigits(idx + 1)}:\n${members.map((m) => `• ${m}`).join('\n')}`
      ),
    ].join('\n');
    const res = await shareOrCopyText(text, 'گروه‌بندی کلاس');
    notify(res === 'shared' ? 'لیست گروه‌ها ارسال شد.' : 'لیست گروه‌ها کپی شد.', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <UsersRound className="h-5 w-5 text-cyan-600" />
            گروه‌بندی هوشمند دانش‌آموزان
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            تقسیم عادلانه و تصادفی کلاس برای کار گروهی، پژوهش و اتاق‌های گفتگوی کلاس مجازی
          </p>
        </div>

        <button
          type="button"
          onClick={() => openPresenterWindow()}
          className="flex items-center gap-1.5 rounded-xl bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-700 hover:bg-cyan-100 dark:bg-cyan-950/50 dark:text-cyan-300"
        >
          <MonitorPlay className="h-4 w-4" />
          پنجره ارائه
        </button>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span>تعداد گروه‌ها:</span>
            <input
              type="range"
              min={2}
              max={Math.max(2, Math.min(10, activeStudents.length))}
              value={groupCount}
              onChange={(e) => setGroupCount(Number(e.target.value))}
              className="accent-cyan-600"
            />
            <span className="rounded-lg bg-cyan-100 px-2.5 py-1 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200">
              {toPersianDigits(groupCount)} گروه
            </span>
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={excludeAbsent}
              onChange={(e) => setExcludeAbsent(e.target.checked)}
              className="h-4 w-4 accent-cyan-600"
            />
            حذف غایبین امروز
          </label>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={generateGroups}
            className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-700"
          >
            <Shuffle className="h-4 w-4" />
            ساخت / بر زدن گروه‌ها
          </button>
          {groups.length > 0 && (
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
            >
              <Share2 className="h-4 w-4" />
              کپی برای گروه کلاس
            </button>
          )}
        </div>
      </Card>

      {groups.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((members, idx) => (
            <div
              key={idx}
              className={`rounded-2xl border p-4 ${TEAM_COLORS[idx % TEAM_COLORS.length]}`}
            >
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-extrabold">گروه {toPersianDigits(idx + 1)}</h3>
                <span className="rounded-lg bg-white/70 px-2 py-0.5 text-[11px] font-bold dark:bg-slate-900/60">
                  {toPersianDigits(members.length)} نفر
                </span>
              </div>
              <ul className="space-y-1.5 text-sm font-medium">
                {members.map((m, i) => (
                  <li key={i} className="rounded-lg bg-white/80 px-2.5 py-1.5 dark:bg-slate-900/70">
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default GroupMakerPage;
