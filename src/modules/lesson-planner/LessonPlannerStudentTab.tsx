import React from 'react';
import { useModuleRecords, useStudentModuleRecords } from '../../sdk/useModuleStore';
import { formatJalaliShort } from '../../sdk/jalali';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  done: { label: 'انجام داد', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  partial: { label: 'ناقص', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  missing: { label: 'نیاورد', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
};

export const LessonPlannerStudentTab: React.FC<{ studentId: string; classId: string }> = ({
  studentId,
  classId,
}) => {
  const assignments = useModuleRecords('lesson-planner', classId, { type: 'hw-assignment' });
  const stuChecks = useStudentModuleRecords('lesson-planner', studentId);

  const checkByAssignment = new Map<string, string>();
  for (const r of stuChecks) {
    if (r.type === 'hw-check') {
      checkByAssignment.set(String(r.payload.assignmentId ?? 'legacy'), String(r.payload.status));
    }
  }

  const relevantAssignments = assignments
    .filter((a) => {
      if (a.payload.scope !== 'specific') return true;
      const targets = (a.payload.targetStudentIds as string[]) ?? [];
      return targets.includes(studentId);
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  if (relevantAssignments.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-500">
        هنوز تکلیفی برای این دانش‌آموز ثبت نشده است.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {relevantAssignments.map((hw) => {
        const isSpecific = hw.payload.scope === 'specific';
        const st = checkByAssignment.get(hw.id);
        const badge = st ? STATUS_BADGE[st] : null;
        return (
          <div
            key={hw.id}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
              isSpecific
                ? 'border-violet-200 bg-violet-50/50 dark:border-violet-900 dark:bg-violet-950/20'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-blue-600 dark:text-blue-400">
                  {String(hw.payload.subject ?? 'عمومی')}
                </span>
                {isSpecific && (
                  <span className="rounded bg-violet-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    اختصاصی ({String(hw.payload.category ?? 'ویژه')})
                  </span>
                )}
                {hw.dateJalali && (
                  <span className="text-[10px] text-slate-400">
                    {formatJalaliShort(hw.dateJalali)}
                  </span>
                )}
              </div>
              <div className="mt-0.5 truncate font-semibold">{String(hw.payload.title)}</div>
            </div>

            {badge ? (
              <span className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold ${badge.cls}`}>
                {badge.label}
              </span>
            ) : (
              <span className="shrink-0 text-[11px] text-slate-400">ثبت‌نشده</span>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default LessonPlannerStudentTab;
