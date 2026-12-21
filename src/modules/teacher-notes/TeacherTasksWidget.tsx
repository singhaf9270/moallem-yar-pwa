import React from 'react';
import { ArrowLeft, CheckSquare, Circle } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { saveModuleRecord, useModuleRecords } from '../../sdk/useModuleStore';
import { toPersianDigits } from '../../sdk/jalali';

export const TeacherTasksWidget: React.FC<{ classId?: string }> = () => {
  const { navigate } = useApp();
  const tasks = useModuleRecords('teacher-notes', 'global-tasks', { type: 'task' });
  const pending = tasks.filter((t) => !t.payload.done).slice(0, 3);

  if (pending.length === 0) return null;

  return (
    <div className="rounded-2xl border border-sky-200/80 bg-sky-50/60 p-4 dark:border-sky-900/60 dark:bg-sky-950/20">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-extrabold text-sky-800 dark:text-sky-300">
          <CheckSquare className="h-4 w-4 text-sky-600" />
          کارهای باقی‌مانده شما ({toPersianDigits(tasks.filter((t) => !t.payload.done).length)} مورد)
        </div>
        <button
          type="button"
          onClick={() => navigate('/tools/teacher-notes')}
          className="flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:underline dark:text-sky-300"
        >
          مشاهده همه
          <ArrowLeft className="h-3 w-3" />
        </button>
      </div>
      <div className="space-y-1.5">
        {pending.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() =>
              saveModuleRecord({ ...t, payload: { ...t.payload, done: true } })
            }
            className="flex w-full items-center gap-2 rounded-xl bg-white px-3 py-2 text-right text-xs font-bold shadow-xs hover:bg-sky-50 dark:bg-slate-900"
          >
            <Circle className="h-4 w-4 shrink-0 text-sky-500" />
            <span className="truncate">{String(t.payload.title)}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default TeacherTasksWidget;
