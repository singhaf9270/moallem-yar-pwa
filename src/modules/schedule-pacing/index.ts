import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const schedulePacingModule: ToolModule = {
  id: 'schedule-pacing',
  name: 'بودجه‌بندی هوشمند کتاب و برنامه هفتگی',
  shortName: 'بودجه‌بندی هوشمند',
  description:
    'محاسبه خودکار صفحه هدف امروز، تشخیص جلو/عقب بودن از کتاب، تقسیم ماهانه سال تحصیلی و برنامه هفتگی',
  version: '3.0.0',
  category: 'planning',
  icon: 'CalendarDays',
  gradient: 'from-indigo-600 to-violet-600',
  contexts: ['home', 'in-class'],
  requiresClass: false,
  enabledByDefault: true,
  component: lazy(() => import('./SchedulePacingPage')),
  dashboardWidget: lazy(() => import('./PacingAlertWidget')),
};
