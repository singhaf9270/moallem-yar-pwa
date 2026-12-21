import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';
import { db } from '../../core/db/database';
import { toPersianDigits } from '../../sdk/jalali';

export const behaviorBadgesModule: ToolModule = {
  id: 'behavior-badges',
  name: 'نشان‌های تشویقی و دفتر اولیا',
  shortName: 'رفتار و اولیا',
  description: 'ثبت نشان‌های انگیزشی (سبک ClassDojo)، پیام‌های آماده برای والدین و تاریخچه تماس‌ها',
  version: '3.0.0',
  category: 'classroom',
  icon: 'HeartHandshake',
  gradient: 'from-pink-500 to-rose-600',
  contexts: ['in-class', 'home', 'virtual'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./BehaviorBadgesPage')),
  studentProfileTab: {
    label: 'نشان‌ها و اولیا',
    component: lazy(() => import('./BehaviorStudentTab')),
  },
  getStudentSummary: async (studentId: string) => {
    const recs = (
      await db.moduleRecords
        .where('[moduleId+studentId]')
        .equals(['behavior-badges', studentId])
        .toArray()
    ).filter((r) => !r.deletedAt && r.type === 'badge');
    if (recs.length === 0) return [];
    const pos = recs.filter((r) => r.payload.kind === 'positive').length;
    return [
      {
        label: 'نشان‌های تشویقی',
        value: `${toPersianDigits(pos)} نشان مثبت`,
        tone: pos >= 3 ? 'good' : 'neutral',
      },
    ];
  },
};
