import { lazy } from 'react';
import type { StudentSummaryMetric, ToolModule } from '../../core/types/module';
import { db } from '../../core/db/database';
import { toPersianDigits } from '../../sdk/jalali';

export const gradebookModule: ToolModule = {
  id: 'gradebook',
  name: 'دفتر نمره و ارزشیابی',
  shortName: 'دفتر نمره',
  description: 'ارزشیابی عددی و توصیفی، ضریب‌گذاری، مثبت/منفی کلاسی و خروجی اکسل',
  version: '1.0.0',
  category: 'assessment',
  icon: 'BookOpenCheck',
  gradient: 'from-blue-500 to-indigo-600',
  contexts: ['home', 'in-class'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./GradebookPage')),
  studentProfileTab: {
    label: 'نمرات',
    component: lazy(() => import('./GradebookStudentTab')),
  },
  getStudentSummary: async (studentId: string, classId: string) => {
    const classRecs = (
      await db.moduleRecords.where('[moduleId+classId]').equals(['gradebook', classId]).toArray()
    ).filter((r) => !r.deletedAt);
    const cols = classRecs.filter((r) => r.type === 'column');
    const scores = classRecs.filter((r) => r.type === 'score' && r.studentId === studentId);
    const bonus = classRecs
      .filter((r) => r.type === 'bonus' && r.studentId === studentId)
      .reduce((a, b) => a + Number(b.payload.delta ?? 0), 0);

    let sum = 0;
    let totalW = 0;
    for (const c of cols) {
      const s = scores.find((x) => x.payload.columnId === c.id);
      if (s && typeof s.payload.numericValue === 'number') {
        const w = Number(c.payload.weight ?? 1);
        const max = Number(c.payload.maxScore ?? 20);
        sum += (s.payload.numericValue / max) * 20 * w;
        totalW += w;
      }
    }

    const metrics: StudentSummaryMetric[] = [];
    if (totalW > 0) {
      const avg = Number((sum / totalW).toFixed(2));
      metrics.push({
        label: 'میانگین نمرات',
        value: `${toPersianDigits(avg)} از ۲۰`,
        tone: avg >= 17 ? 'good' : avg >= 14 ? 'warn' : 'bad',
      } as const);
    } else if (scores.length > 0 && scores[scores.length - 1].payload.descriptiveValue) {
      metrics.push({
        label: 'آخرین ارزشیابی',
        value: String(scores[scores.length - 1].payload.descriptiveValue),
        tone: 'good',
      } as const);
    }

    if (bonus !== 0) {
      metrics.push({
        label: 'فعالیت کلاسی',
        value: bonus > 0 ? `+${toPersianDigits(bonus)}` : toPersianDigits(bonus),
        tone: bonus > 0 ? 'good' : 'bad',
      } as const);
    }
    return metrics;
  },
};
