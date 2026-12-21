import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const seatingChartModule: ToolModule = {
  id: 'seating-chart',
  name: 'نقشه چیدمان صندلی‌ها',
  shortName: 'چیدمان کلاس',
  description: 'چیدمان گرافیکی صندلی‌های کلاس و ثبت مستقیم حضوروغیاب و مثبت/منفی روی هر صندلی',
  version: '2.0.0',
  category: 'classroom',
  icon: 'LayoutGrid',
  gradient: 'from-teal-500 to-emerald-600',
  contexts: ['in-class', 'home'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./SeatingChartPage')),
};
