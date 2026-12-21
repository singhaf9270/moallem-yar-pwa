import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const analyticsModule: ToolModule = {
  id: 'analytics',
  name: 'تحلیل پیشرفت و رادار افت تحصیلی',
  shortName: 'تحلیل پیشرفت',
  description: 'نمودار روند هر دانش‌آموز، هشدار زودهنگام افت/غیبت، حذف کمترین نمره و ارفاق کلاسی',
  version: '2.0.0',
  category: 'assessment',
  icon: 'TrendingUp',
  gradient: 'from-emerald-600 to-cyan-600',
  contexts: ['home', 'in-class'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./AnalyticsPage')),
  dashboardWidget: lazy(() => import('./EarlyWarningWidget')),
  studentProfileTab: {
    label: 'روند پیشرفت',
    component: lazy(() => import('./AnalyticsStudentTab')),
  },
};
