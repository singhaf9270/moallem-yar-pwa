import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const teacherNotesModule: ToolModule = {
  id: 'teacher-notes',
  name: 'کارهای من و یادداشت سریع',
  shortName: 'کارهای معلم',
  description: 'لیست کارهای بین زنگ و یادآوری‌های شخصی معلم با ویجت سریع در داشبورد',
  version: '3.0.0',
  category: 'planning',
  icon: 'CheckSquare',
  gradient: 'from-sky-500 to-blue-600',
  contexts: ['in-class', 'home', 'virtual'],
  requiresClass: false,
  enabledByDefault: true,
  component: lazy(() => import('./TeacherNotesPage')),
  dashboardWidget: lazy(() => import('./TeacherTasksWidget')),
};
