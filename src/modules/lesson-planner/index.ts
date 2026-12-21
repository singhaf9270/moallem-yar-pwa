import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';
import { db } from '../../core/db/database';
import { toPersianDigits } from '../../sdk/jalali';

export const lessonPlannerModule: ToolModule = {
  id: 'lesson-planner',
  name: 'طرح درس، تکالیف و پوستر جلسه',
  shortName: 'طرح درس و تکلیف',
  description: 'ثبت مبحث هر جلسه، چک‌لیست تکالیف و تولید پوستر و متن آماده ارسال در گروه کلاس',
  version: '1.0.0',
  category: 'planning',
  icon: 'ClipboardList',
  gradient: 'from-indigo-500 to-blue-600',
  contexts: ['home', 'virtual', 'in-class'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./LessonPlannerPage')),
  getStudentSummary: async (studentId: string) => {
    const recs = (
      await db.moduleRecords
        .where('[moduleId+studentId]')
        .equals(['lesson-planner', studentId])
        .toArray()
    ).filter((r) => !r.deletedAt && r.type === 'hw-check');
    if (recs.length === 0) return [];
    const done = recs.filter((r) => r.payload.status === 'done').length;
    const rate = Math.round((done / recs.length) * 100);
    return [
      {
        label: 'انجام تکالیف',
        value: `${toPersianDigits(rate)}٪ (${toPersianDigits(done)} از ${toPersianDigits(recs.length)})`,
        tone: rate >= 80 ? 'good' : rate >= 50 ? 'warn' : 'bad',
      },
    ];
  },
};
