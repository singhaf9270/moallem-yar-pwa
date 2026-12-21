import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  LayoutGrid,
  Move,
  Shuffle,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  saveModuleSetting,
  useModuleRecords,
  useModuleSetting,
} from '../../sdk/useModuleStore';
import { Card, Modal, NoClassEmptyState } from '../../sdk/ui/Primitives';
import { toPersianDigits, todayJalali } from '../../sdk/jalali';
import { eventBus } from '../../core/event-bus/eventBus';

interface SeatingConfig {
  rows: number;
  cols: number;
  seats: Record<string, string>; // key: "r-c" -> studentId
}

export const SeatingChartPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, selectedDateJalali, notify } = useApp();
  const [mode, setMode] = useState<'action' | 'arrange'>('action');
  const [selectedSeatKey, setSelectedSeatKey] = useState<string | null>(null);
  const [actionStudentId, setActionStudentId] = useState<string | null>(null);

  const settingKey = `seating-chart:${activeClassId}`;
  const config = useModuleSetting<SeatingConfig>(settingKey, {
    rows: 4,
    cols: 4,
    seats: {},
  });

  const dayAtt = useModuleRecords('attendance', activeClassId, {
    dateJalali: selectedDateJalali,
    type: 'daily',
  });
  const bonusRecs = useModuleRecords('gradebook', activeClassId, { type: 'bonus' });

  const studentById = useMemo(() => {
    const m = new Map<string, (typeof activeStudents)[0]>();
    activeStudents.forEach((s) => m.set(s.id, s));
    return m;
  }, [activeStudents]);

  const attMap = useMemo(() => {
    const m = new Map<string, string>();
    dayAtt.forEach((r) => {
      if (r.studentId) m.set(r.studentId, String(r.payload.status));
    });
    return m;
  }, [dayAtt]);

  const bonusMap = useMemo(() => {
    const m = new Map<string, number>();
    bonusRecs.forEach((r) => {
      if (r.studentId) m.set(r.studentId, (m.get(r.studentId) ?? 0) + Number(r.payload.delta ?? 0));
    });
    return m;
  }, [bonusRecs]);

  if (!activeClass) return <NoClassEmptyState />;

  const saveConfig = async (next: SeatingConfig) => {
    await saveModuleSetting(settingKey, 'seating-chart', next as unknown as Record<string, unknown>);
  };

  const assignedIds = new Set(Object.values(config.seats));
  const unassignedStudents = activeStudents.filter((s) => !assignedIds.has(s.id));

  const autoFillSeats = async (shuffle: boolean) => {
    const list = [...activeStudents];
    if (shuffle) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    const needed = list.length;
    let rows = config.rows;
    let cols = config.cols;
    while (rows * cols < needed && rows < 8) rows++;

    const nextSeats: Record<string, string> = {};
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (idx < list.length) {
          nextSeats[`${r}-${c}`] = list[idx].id;
          idx++;
        }
      }
    }
    await saveConfig({ rows, cols, seats: nextSeats });
    setSelectedSeatKey(null);
    notify(shuffle ? 'چیدمان تصادفی جدید انجام شد!' : 'دانش‌آموزان به ترتیب روی صندلی‌ها قرار گرفتند.', 'success');
  };

  const handleSeatClick = async (key: string) => {
    const occupantId = config.seats[key];

    if (mode === 'action') {
      if (occupantId && studentById.has(occupantId)) {
        setActionStudentId(occupantId);
      } else {
        notify('این صندلی خالی است. برای چیدمان به حالت «ویرایش چیدمان» بروید.', 'info');
      }
      return;
    }

    // Arrange / Swap Mode
    if (!selectedSeatKey) {
      setSelectedSeatKey(key);
      return;
    }
    if (selectedSeatKey === key) {
      setSelectedSeatKey(null);
      return;
    }

    const nextSeats = { ...config.seats };
    const a = nextSeats[selectedSeatKey];
    const b = nextSeats[key];
    if (a) nextSeats[key] = a;
    else delete nextSeats[key];
    if (b) nextSeats[selectedSeatKey] = b;
    else delete nextSeats[selectedSeatKey];

    await saveConfig({ ...config, seats: nextSeats });
    setSelectedSeatKey(null);
    notify('جای صندلی‌ها جابه‌جا شد.', 'success');
  };

  const assignStudentToSelected = async (studentId: string) => {
    if (!selectedSeatKey) {
      notify('ابتدا روی یک صندلی خالی یا پر کلیک کنید.', 'warn');
      return;
    }
    const nextSeats = { ...config.seats };
    // حذف از صندلی قبلی در صورت وجود
    for (const [k, v] of Object.entries(nextSeats)) {
      if (v === studentId) delete nextSeats[k];
    }
    nextSeats[selectedSeatKey] = studentId;
    await saveConfig({ ...config, seats: nextSeats });
    setSelectedSeatKey(null);
  };

  const markAtt = async (studentId: string, status: 'present' | 'absent' | 'late') => {
    await saveModuleRecord({
      id: `att_${activeClassId}_${selectedDateJalali}_${studentId}`,
      moduleId: 'attendance',
      classId: activeClassId,
      studentId,
      dateJalali: selectedDateJalali,
      type: 'daily',
      payload: { status, note: '' },
    });
    eventBus.emit('attendance:updated', { classId: activeClassId, dateJalali: selectedDateJalali });
    notify('وضعیت حضور ثبت شد.', 'success');
  };

  const giveBonus = async (studentId: string, delta: 1 | -1) => {
    await saveModuleRecord({
      moduleId: 'gradebook',
      classId: activeClassId,
      studentId,
      dateJalali: todayJalali(),
      type: 'bonus',
      payload: { delta },
    });
    notify(delta > 0 ? 'یک مثبت ثبت شد!' : 'یک منفی ثبت شد.', 'info');
  };

  const activeStu = actionStudentId ? studentById.get(actionStudentId) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <LayoutGrid className="h-5 w-5 text-teal-600" />
            نقشه تعاملی چیدمان صندلی‌ها
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === 'action'
              ? 'روی هر صندلی بزنید تا همان‌جا غیبت یا مثبت/منفی ثبت کنید.'
              : 'دو صندلی را یکی پس از دیگری انتخاب کنید تا جای آن‌ها عوض شود.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('action');
              setSelectedSeatKey(null);
            }}
            className={`flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${
              mode === 'action'
                ? 'bg-teal-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            حالت کلاس (ثبت سریع)
          </button>
          <button
            type="button"
            onClick={() => setMode('arrange')}
            className={`flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${
              mode === 'arrange'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Move className="h-4 w-4" />
            ویرایش چیدمان
          </button>
        </div>
      </div>

      {/* کنترل ابعاد و چیدمان خودکار */}
      <Card className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 font-bold">
            ردیف:
            <select
              value={config.rows}
              onChange={(e) => saveConfig({ ...config, rows: Number(e.target.value) })}
              className="rounded-lg bg-slate-100 px-2 py-1 dark:bg-slate-800"
            >
              {[2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {toPersianDigits(n)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 font-bold">
            ستون:
            <select
              value={config.cols}
              onChange={(e) => saveConfig({ ...config, cols: Number(e.target.value) })}
              className="rounded-lg bg-slate-100 px-2 py-1 dark:bg-slate-800"
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {toPersianDigits(n)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => autoFillSeats(false)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 font-bold hover:bg-slate-50 dark:border-slate-700"
          >
            چیدمان خودکار
          </button>
          <button
            type="button"
            onClick={() => autoFillSeats(true)}
            className="flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 font-bold text-white hover:bg-violet-700"
          >
            <Shuffle className="h-3.5 w-3.5" />
            چیدمان تصادفی
          </button>
        </div>
      </Card>

      {/* نشانگر تخته کلاس */}
      <div className="mx-auto max-w-md rounded-xl bg-slate-800 py-1.5 text-center text-xs font-extrabold text-white dark:bg-slate-700">
        تخته کلاس و میز معلم (جلوی کلاس)
      </div>

      {/* شبکه صندلی‌ها */}
      <div
        className="grid gap-2.5"
        style={{ gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: config.rows }).map((_, r) =>
          Array.from({ length: config.cols }).map((__, c) => {
            const key = `${r}-${c}`;
            const stuId = config.seats[key];
            const stu = stuId ? studentById.get(stuId) : undefined;
            const st = stu ? attMap.get(stu.id) : undefined;
            const bonus = stu ? bonusMap.get(stu.id) ?? 0 : 0;
            const isSelected = selectedSeatKey === key;

            const borderCls = isSelected
              ? 'border-blue-600 ring-2 ring-blue-500/30 bg-blue-50 dark:bg-blue-950/40'
              : st === 'absent'
              ? 'border-rose-400 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30'
              : st === 'late'
              ? 'border-amber-400 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
              : st === 'present'
              ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';

            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSeatClick(key)}
                className={`flex min-h-[78px] flex-col items-center justify-center rounded-2xl border p-2 text-center transition hover:shadow-sm ${borderCls}`}
              >
                {stu ? (
                  <>
                    <span className="line-clamp-2 text-xs font-extrabold leading-5">
                      {stu.fullName}
                    </span>
                    <div className="mt-1 flex items-center gap-1 text-[10px] font-bold">
                      {st === 'absent' && <span className="text-rose-600">غایب</span>}
                      {st === 'late' && <span className="text-amber-600">تأخیر</span>}
                      {bonus !== 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.2 ${
                            bonus > 0
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          }`}
                        >
                          {bonus > 0 ? `+${toPersianDigits(bonus)}` : toPersianDigits(bonus)}
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <span className="text-[11px] text-slate-400">صندلی خالی</span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* دانش‌آموزان بدون صندلی (در حالت ویرایش) */}
      {unassignedStudents.length > 0 && (
        <Card className="space-y-2">
          <div className="text-xs font-extrabold text-slate-500">
            دانش‌آموزان بدون صندلی ({toPersianDigits(unassignedStudents.length)} نفر) — یک صندلی انتخاب و سپس روی نام بزنید:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unassignedStudents.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setMode('arrange');
                  assignStudentToSelected(s.id);
                }}
                className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold hover:bg-blue-100 hover:text-blue-700 dark:bg-slate-800"
              >
                + {s.fullName}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* پنجره اکشن سریع روی صندلی */}
      <Modal
        open={Boolean(activeStu)}
        onClose={() => setActionStudentId(null)}
        title={activeStu ? `ثبت سریع: ${activeStu.fullName}` : ''}
      >
        {activeStu && (
          <div className="space-y-4">
            <div>
              <div className="mb-2 text-xs font-bold text-slate-500">حضور و غیاب امروز:</div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => markAtt(activeStu.id, 'present')}
                  className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white"
                >
                  <Check className="h-4 w-4" /> حاضر
                </button>
                <button
                  type="button"
                  onClick={() => markAtt(activeStu.id, 'absent')}
                  className="flex items-center justify-center gap-1 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white"
                >
                  <X className="h-4 w-4" /> غایب
                </button>
                <button
                  type="button"
                  onClick={() => markAtt(activeStu.id, 'late')}
                  className="flex items-center justify-center gap-1 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-white"
                >
                  <Clock className="h-4 w-4" /> تأخیر
                </button>
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold text-slate-500">
                امتیاز کلاسی (مجموع فعلی: {toPersianDigits(bonusMap.get(activeStu.id) ?? 0)}):
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => giveBonus(activeStu.id, 1)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-3 text-xs font-extrabold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <ThumbsUp className="h-4 w-4" /> مثبت کلاسی (+۱)
                </button>
                <button
                  type="button"
                  onClick={() => giveBonus(activeStu.id, -1)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-3 text-xs font-extrabold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  <ThumbsDown className="h-4 w-4" /> منفی کلاسی (-۱)
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SeatingChartPage;
