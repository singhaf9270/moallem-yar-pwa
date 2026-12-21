import React from 'react';
import { useModuleRecords, useStudentModuleRecords } from '../../sdk/useModuleStore';
import { toPersianDigits } from '../../sdk/jalali';
import { PrivacyValue } from '../../sdk/ui/Primitives';

export const GradebookStudentTab: React.FC<{ studentId: string; classId: string }> = ({
  studentId,
  classId,
}) => {
  const columns = useModuleRecords('gradebook', classId, { type: 'column' });
  const studentRecs = useStudentModuleRecords('gradebook', studentId);

  const scores = studentRecs.filter((r) => r.type === 'score');
  const bonusSum = studentRecs
    .filter((r) => r.type === 'bonus')
    .reduce((acc, r) => acc + Number(r.payload.delta ?? 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold dark:bg-slate-800">
        <span>مجموع امتیاز مثبت/منفی کلاسی:</span>
        <PrivacyValue
          className={
            bonusSum > 0 ? 'text-emerald-600' : bonusSum < 0 ? 'text-rose-600' : 'text-slate-500'
          }
        >
          {bonusSum > 0 ? `+${toPersianDigits(bonusSum)}` : toPersianDigits(bonusSum)}
        </PrivacyValue>
      </div>

      {columns.length === 0 ? (
        <p className="py-5 text-center text-xs text-slate-500">هنوز نمره‌ای ثبت نشده است.</p>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {columns.map((col) => {
            const sc = scores.find((s) => s.payload.columnId === col.id);
            const display =
              sc?.payload.descriptiveValue
                ? String(sc.payload.descriptiveValue)
                : typeof sc?.payload.numericValue === 'number'
                ? `${toPersianDigits(sc.payload.numericValue)} از ${toPersianDigits(Number(col.payload.maxScore ?? 20))}`
                : 'ثبت نشده';
            return (
              <div key={col.id} className="flex items-center justify-between px-3 py-2.5 text-xs">
                <span className="font-medium">{String(col.payload.title)}</span>
                <PrivacyValue className="font-extrabold text-blue-600 dark:text-blue-400">
                  {display}
                </PrivacyValue>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GradebookStudentTab;
