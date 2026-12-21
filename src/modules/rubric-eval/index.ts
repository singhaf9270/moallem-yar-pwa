import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';
import { db } from '../../core/db/database';
import { toPersianDigits } from '../../sdk/jalali';

export const rubricEvalModule: ToolModule = {
  id: 'rubric-eval',
  name: 'ارزشیابی روبریک و مهارتی',
  shortName: 'روبریک مهارتی',
  description: 'ارزشیابی روان‌خوانی، املا، انشا، آزمایشگاه و ارائه با تبدیل خودکار به نمره و بازخورد والدین',
  version: '3.0.0',
  category: 'assessment',
  icon: 'ListChecks',
  gradient: 'from-purple-600 to-fuchsia-600',
  contexts: ['in-class', 'home'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./RubricEvalPage')),
  getStudentSummary: async (studentId: string) => {
    const recs = (
      await db.moduleRecords
        .where('[moduleId+studentId]')
        .equals(['rubric-eval', studentId])
        .toArray()
    ).filter((r) => !r.deletedAt && r.type === 'eval');
    if (recs.length === 0) return [];
    const latest = recs[recs.length - 1];
    const verdict = String(latest.payload.descriptiveVerdict ?? '—');
    return [
      {
        label: `آخرین مهارت (${String(latest.payload.rubricName ?? 'روبریک')})`,
        value:
          typeof latest.payload.score20 === 'number'
            ? `${verdict} (${toPersianDigits(latest.payload.score20)})`
            : verdict,
        tone: verdict === 'خیلی خوب' || verdict === 'خوب' ? 'good' : 'warn',
      },
    ];
  },
};
