import React, { useMemo } from 'react';
import { ArrowLeft, BookMarked, CheckCircle2, AlertTriangle, TrendingUp } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { useModuleRecords } from '../../sdk/useModuleStore';
import { toPersianDigits } from '../../sdk/jalali';
import { analyzeSmartBook, type SmartBookPayload } from './smartPacingEngine';

export const PacingAlertWidget: React.FC<{ classId?: string }> = ({ classId }) => {
  const { navigate } = useApp();
  const bookRecs = useModuleRecords('schedule-pacing', classId, { type: 'smart-book' });

  const summaries = useMemo(() => {
    return bookRecs.slice(0, 3).map((rec) => {
      const book = rec.payload as unknown as SmartBookPayload;
      return {
        id: rec.id,
        title: book.title,
        currentPage: book.currentPage,
        totalPages: book.totalPages,
        analysis: analyzeSmartBook(book),
      };
    });
  }, [bookRecs]);

  if (summaries.length === 0) return null;

  return (
    <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-800 dark:text-indigo-300">
          <BookMarked className="h-4 w-4 text-indigo-600" />
          وضعیت هوشمند بودجه‌بندی کتاب‌ها
        </div>
        <button
          type="button"
          onClick={() => navigate('/tools/schedule-pacing')}
          className="flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline dark:text-indigo-300"
        >
          مدیریت بودجه‌بندی
          <ArrowLeft className="h-3 w-3" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {summaries.map((item) => {
          const st = item.analysis.status;
          return (
            <div
              key={item.id}
              className="rounded-xl bg-white p-3 text-xs shadow-sm dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-1 font-extrabold">
                <span className="truncate">{item.title}</span>
                <span className="text-[11px] text-slate-500">
                  ص {toPersianDigits(item.currentPage)}/{toPersianDigits(item.totalPages)}
                </span>
              </div>
              <div
                className={`mt-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                  st === 'ahead'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : st === 'behind'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                }`}
              >
                {st === 'ahead' ? (
                  <TrendingUp className="h-3 w-3" />
                ) : st === 'behind' ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" />
                )}
                <span>{item.analysis.statusLabel}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PacingAlertWidget;
