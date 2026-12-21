import React, { useMemo } from 'react';
import { useModuleRecords, useStudentModuleRecords } from '../../sdk/useModuleStore';
import { toPersianDigits } from '../../sdk/jalali';
import { SparklineSvg } from './SparklineSvg';
import { PrivacyValue } from '../../sdk/ui/Primitives';

export const AnalyticsStudentTab: React.FC<{ studentId: string; classId: string }> = ({
  studentId,
  classId,
}) => {
  const columns = useModuleRecords('gradebook', classId, { type: 'column' });
  const stuGrades = useStudentModuleRecords('gradebook', studentId);

  const series = useMemo(() => {
    const scores = stuGrades.filter((r) => r.type === 'score');
    return columns
      .map((col) => {
        const s = scores.find((x) => x.payload.columnId === col.id);
        if (!s || typeof s.payload.numericValue !== 'number') return null;
        const max = Number(col.payload.maxScore ?? 20);
        return {
          title: String(col.payload.title),
          score20: Number(((s.payload.numericValue / max) * 20).toFixed(2)),
        };
      })
      .filter((x): x is { title: string; score20: number } => x !== null);
  }, [columns, stuGrades]);

  if (series.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-500">
        برای رسم نمودار روند، حداقل یک نمره عددی ثبت کنید.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
        <div className="mb-2 text-xs font-bold text-slate-500">نمودار روند نمرات (تراز از ۲۰)</div>
        <SparklineSvg values={series.map((s) => s.score20)} width={260} height={70} />
      </div>
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        {series.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between px-3 py-2 text-xs">
            <span className="font-medium">{item.title}</span>
            <PrivacyValue className="font-extrabold text-blue-600 dark:text-blue-400">
              {toPersianDigits(item.score20)} از ۲۰
            </PrivacyValue>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AnalyticsStudentTab;
