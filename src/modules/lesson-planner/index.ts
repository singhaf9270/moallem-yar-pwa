import { lazy } from 'react';
import type { StudentSummaryMetric, ToolModule } from '../../core/types/module';
import { db } from '../../core/db/database';
import { toPersianDigits } from '../../sdk/jalali';

export const lessonPlannerModule: ToolModule = {
  id: 'lesson-planner',
  name: 'طرح درس چندزنگه و تکالیف اختصاصی',
  shortName: 'طرح درس و تکلیف',
  description:
    'ثبت چند زنگ در یک روز (ابتدایی و متوسطه)، تکلیف عمومی و اختصاصی برای دانش‌آموز خاص و پوستر خلاصه روز',
  version: '3.0.0',
  category: 'planning',
  icon: 'ClipboardList',
  gradient: 'from-indigo-500 to-blue-600',
  contexts: ['home', 'virtual', 'in-class'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./LessonPlannerPage')),
  studentProfileTab: {
    label: 'تکالیف',
    component: lazy(() => import('./LessonPlannerStudentTab')),
  },
  getStudentSummary: async (studentId: string, classId: string) => {
    const classRecs = (
      await db.moduleRecords
        .where('[moduleId+classId]')
        .equals(['lesson-planner', classId])
        .toArray()
    ).filter((r) => !r.deletedAt);

    const checks = classRecs.filter((r) => r.type === 'hw-check' && r.studentId === studentId);
    const targeted = classRecs.filter((r) => {
      if (r.type !== 'hw-assignment' || r.payload.scope !== 'specific') return false;
      const ids = (r.payload.targetStudentIds as string[]) ?? [];
      return ids.includes(studentId);
    });

    const metrics: StudentSummaryMetric[] = [];
    if (checks.length > 0) {
      const done = checks.filter((r) => r.payload.status === 'done').length;
      const rate = Math.round((done / checks.length) * 100);
      metrics.push({
        label: 'انجام تکالیف',
        value: `${toPersianDigits(rate)}٪ (${toPersianDigits(done)} از ${toPersianDigits(checks.length)})`,
        tone: rate >= 80 ? 'good' : rate >= 50 ? 'warn' : 'bad',
      } as const);
    }

    if (targeted.length > 0) {
      const doneTargeted = targeted.filter((t) =>
        checks.some((c) => c.payload.assignmentId === t.id && c.payload.status === 'done')
      ).length;
      metrics.push({
        label: 'تکالیف اختصاصی',
        value: `${toPersianDigits(doneTargeted)} از ${toPersianDigits(targeted.length)} انجام‌شده`,
        tone: doneTargeted === targeted.length ? 'good' : 'warn',
      } as const);
    }
    return metrics;
  },
};
