import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const schedulePacingModule: ToolModule = {
  id: 'schedule-pacing',
  name: 'برنامه هفتگی و بودجه‌بندی کتاب',
  shortName: 'برنامه و بودجه‌بندی',
  description: 'جدول زنگ‌های هفته با پرش سریع به کلاس و نوار پیشرفت سرفصل‌های کتاب درسی',
  version: '2.0.0',
  category: 'planning',
  icon: 'CalendarDays',
  gradient: 'from-indigo-600 to-violet-600',
  contexts: ['home', 'in-class'],
  requiresClass: false,
  enabledByDefault: true,
  component: lazy(() => import('./SchedulePacingPage')),
};
