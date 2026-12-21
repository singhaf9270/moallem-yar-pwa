import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const monthlyReportModule: ToolModule = {
  id: 'monthly-report',
  name: 'گزارش عملکرد ماهانه معلم',
  shortName: 'گزارش ماهانه',
  description:
    'جمع‌بندی خودکار فعالیت‌های یک ماه اخیر (تدریس روزانه، تکالیف، ارزشیابی، غیبت‌ها و اولیا) با خروجی اکسل ۴ شیتی و کارت تصویری',
  version: '1.0.0',
  category: 'reports',
  icon: 'BarChart3',
  gradient: 'from-indigo-600 to-teal-600',
  contexts: ['home', 'in-class', 'virtual'],
  requiresClass: false,
  enabledByDefault: true,
  component: lazy(() => import('./MonthlyReportPage')),
};
