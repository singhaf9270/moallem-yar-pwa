import React from 'react';
import { useStudentModuleRecords } from '../../sdk/useModuleStore';
import { formatJalaliShort, toPersianDigits } from '../../sdk/jalali';
import { PrivacyValue } from '../../sdk/ui/Primitives';

export const BehaviorStudentTab: React.FC<{ studentId: string; classId: string }> = ({
  studentId,
}) => {
  const recs = useStudentModuleRecords('behavior-badges', studentId);
  const badges = recs.filter((r) => r.type === 'badge');
  const logs = recs.filter((r) => r.type === 'parent-log');

  if (recs.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-500">
        هنوز نشان تشویقی یا سابقه ارتباط با اولیا ثبت نشده است.
      </p>
    );
  }

  const posCount = badges.filter((b) => b.payload.kind === 'positive').length;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex gap-2">
        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          نشان مثبت: {toPersianDigits(posCount)}
        </span>
        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold dark:bg-slate-800">
          ارتباط با اولیا: {toPersianDigits(logs.length)}
        </span>
      </div>

      {badges.length > 0 && (
        <div className="space-y-1.5">
          {badges.slice(0, 10).map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 dark:border-slate-800"
            >
              <div>
                <span className="ml-1.5">{String(b.payload.emoji ?? '⭐')}</span>
                <span className="font-bold">{String(b.payload.label)}</span>
                {Boolean(b.payload.note) && (
                  <PrivacyValue className="mr-1.5 text-slate-500">
                    — {String(b.payload.note)}
                  </PrivacyValue>
                )}
              </div>
              {b.dateJalali && (
                <span className="text-[10px] text-slate-400">{formatJalaliShort(b.dateJalali)}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default BehaviorStudentTab;
