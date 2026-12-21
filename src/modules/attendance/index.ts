import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';
import { db } from '../../core/db/database';
import { toPersianDigits } from '../../sdk/jalali';

export const attendanceModule: ToolModule = {
  id: 'attendance',
  name: 'حضور و غیاب هوشمند',
  shortName: 'حضور و غیاب',
  description: 'ثبت تک‌ضربه‌ای سر کلاس + تطبیق هوشمند لیست کلاس مجازی (اسکای‌روم/میت/شاد)',
  version: '1.0.0',
  category: 'classroom',
  icon: 'UserCheck',
  gradient: 'from-emerald-500 to-teal-600',
  contexts: ['in-class', 'virtual'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./AttendancePage')),
  studentProfileTab: {
    label: 'حضور و غیاب',
    component: lazy(() => import('./AttendanceStudentTab')),
  },
  getStudentSummary: async (studentId: string) => {
    const recs = (
      await db.moduleRecords.where('[moduleId+studentId]').equals(['attendance', studentId]).toArray()
    ).filter((r) => !r.deletedAt);
    if (recs.length === 0) return [];
    const present = recs.filter((r) => r.payload.status === 'present' || r.payload.status === 'late').length;
    const absent = recs.filter((r) => r.payload.status === 'absent').length;
    const rate = Math.round((present / recs.length) * 100);
    return [
      {
        label: 'نرخ حضور',
        value: `${toPersianDigits(rate)}٪`,
        tone: rate >= 85 ? 'good' : rate >= 70 ? 'warn' : 'bad',
      },
      {
        label: 'تعداد غیبت',
        value: `${toPersianDigits(absent)} جلسه`,
        tone: absent === 0 ? 'good' : absent <= 2 ? 'warn' : 'bad',
      },
    ];
  },
};
