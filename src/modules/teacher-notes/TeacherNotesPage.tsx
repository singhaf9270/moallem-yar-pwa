import React, { useMemo, useState } from 'react';
import { CheckCircle2, CheckSquare, Circle, Flame, Plus, Trash2, Pencil } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  softDeleteModuleRecord,
  useModuleRecords,
} from '../../sdk/useModuleStore';
import { Card } from '../../sdk/ui/Primitives';
import { formatJalaliShort, toPersianDigits } from '../../sdk/jalali';

export const TeacherNotesPage: React.FC = () => {
  const { classes, activeClassId, notify, selectedDateJalali } = useApp();
  const [title, setTitle] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [tagClassId, setTagClassId] = useState(activeClassId || '');
  const [filter, setFilter] = useState<'pending' | 'done' | 'all'>('pending');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const tasks = useModuleRecords('teacher-notes', 'global-tasks', { type: 'task' });

  const classMap = useMemo(() => {
    const m = new Map<string, string>();
    classes.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [classes]);

  const filtered = useMemo(() => {
    return [...tasks]
      .filter((t) => {
        const done = Boolean(t.payload.done);
        if (filter === 'pending') return !done;
        if (filter === 'done') return done;
        return true;
      })
      .sort((a, b) => {
        const ua = Boolean(a.payload.urgent) ? 1 : 0;
        const ub = Boolean(b.payload.urgent) ? 1 : 0;
        if (ua !== ub) return ub - ua;
        return b.createdAt - a.createdAt;
      });
  }, [tasks, filter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await saveModuleRecord({
      ...(editingTaskId ? { id: editingTaskId } : {}),
      moduleId: 'teacher-notes',
      classId: 'global-tasks',
      dateJalali: selectedDateJalali,
      type: 'task',
      payload: {
        title: title.trim(),
        urgent,
        done: editingTaskId ? Boolean(tasks.find((t) => t.id === editingTaskId)?.payload.done) : false,
        tagClassId,
      },
    });
    setTitle('');
    setUrgent(false);
    setEditingTaskId(null);
    notify(editingTaskId ? 'کار ویرایش شد.' : 'کار جدید به لیست شما اضافه شد.', 'success');
  };

  const toggleDone = async (task: (typeof tasks)[0]) => {
    await saveModuleRecord({
      ...task,
      payload: { ...task.payload, done: !task.payload.done },
    });
  };

  const pendingCount = tasks.filter((t) => !t.payload.done).length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-extrabold">
          <CheckSquare className="h-5 w-5 text-sky-600" />
          کارهای من و یادداشت سریع معلم
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          یادآوری کارهای بین زنگ (تکثیر برگه، تماس با اولیا، آماده کردن وسایل آزمایش و...)
        </p>
      </div>

      <Card>
        <form onSubmit={handleAdd} className="space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: تکثیر برگه امتحان علوم برای زنگ سوم..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="flex items-center gap-1 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-700"
            >
              {editingTaskId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {editingTaskId ? 'ذخیره اصلاحات' : 'ثبت'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <select
                value={tagClassId}
                onChange={(e) => setTagClassId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">کار عمومی (همه کلاس‌ها)</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    مربوط به: {c.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setUrgent((v) => !v)}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                  urgent
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Flame className="h-3.5 w-3.5" /> فوری
              </button>
            </div>

            <div className="flex gap-1">
              {(
                [
                  ['pending', `انجام‌نشده (${toPersianDigits(pendingCount)})`],
                  ['done', 'تکمیل‌شده'],
                  ['all', 'همه'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`rounded-lg px-2.5 py-1 font-bold ${
                    filter === id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </Card>

      <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            {filter === 'pending' ? 'همه کارها انجام شده‌اند! 🎉' : 'موردی وجود ندارد.'}
          </p>
        ) : (
          filtered.map((t) => {
            const done = Boolean(t.payload.done);
            const isUrgent = Boolean(t.payload.urgent);
            const clsName = classMap.get(String(t.payload.tagClassId ?? ''));
            return (
              <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() => toggleDone(t)}
                  className="flex min-w-0 flex-1 items-start gap-2.5 text-right"
                >
                  {done ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        isUrgent ? 'text-rose-500' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-bold ${
                        done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {String(t.payload.title)}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      {isUrgent && !done && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                          فوری
                        </span>
                      )}
                      {clsName && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold dark:bg-slate-800">
                          {clsName}
                        </span>
                      )}
                      {t.dateJalali && <span>{formatJalaliShort(t.dateJalali)}</span>}
                    </div>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => { setEditingTaskId(t.id); setTitle(String(t.payload.title ?? '')); setUrgent(Boolean(t.payload.urgent)); setTagClassId(String(t.payload.tagClassId ?? '')); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600" title="ویرایش کار">
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => softDeleteModuleRecord(t.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                </div>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
};

export default TeacherNotesPage;
