import React, { useMemo } from 'react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { useModuleRecords } from '../../sdk/useModuleStore';
import { computeClassAnalytics } from './analyticsHelpers';
import { toPersianDigits } from '../../sdk/jalali';

export const EarlyWarningWidget: React.FC<{ classId?: string }> = ({ classId }) => {
  const { activeStudents, navigate } = useApp();
  const grades = useModuleRecords('gradebook', classId);
  const att = useModuleRecords('attendance', classId);
  const hw = useModuleRecords('lesson-planner', classId);

  const alertRows = useMemo(() => {
    if (!classId || activeStudents.length === 0) return [];
    const { rows } = computeClassAnalytics(activeStudents, grades, att, hw, {
      dropLowest: false,
      bonusPerPoint: 0,
      bonusPointsPer3: 0,
      curveAdd: 0,
    });
    return rows.filter((r) => r.alerts.length > 0).slice(0, 4);
  }, [classId, activeStudents, grades, att, hw]);

  if (alertRows.length === 0) return null;

  return (
    <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-extrabold text-rose-800 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 text-rose-600" />
          رادار افت و هشدار زودهنگام ({toPersianDigits(alertRows.length)} نفر)
        </div>
        <button
          type="button"
          onClick={() => navigate('/tools/analytics')}
          className="flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:underline dark:text-rose-300"
        >
          مشاهده تحلیل کامل
          <ArrowLeft className="h-3 w-3" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {alertRows.map((r) => (
          <div
            key={r.student.id}
            className="rounded-xl bg-white px-3 py-1.5 text-xs shadow-xs dark:bg-slate-900"
          >
            <span className="font-extrabold">{r.student.fullName}: </span>
            <span className="text-rose-600 dark:text-rose-400">
              {toPersianDigits(r.alerts[0])}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default EarlyWarningWidget;
