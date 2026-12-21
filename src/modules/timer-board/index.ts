import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const timerBoardModule: ToolModule = {
  id: 'timer-board',
  name: 'تایمر آزمون و سکوت‌سنج',
  shortName: 'تایمر کلاس',
  description: 'تایمر شمارش معکوس با زنگ پایان، سنسور صدای کلاس و نمایش روی پنجره ارائه',
  version: '1.0.0',
  category: 'utilities',
  icon: 'Timer',
  gradient: 'from-amber-500 to-orange-600',
  contexts: ['in-class', 'virtual'],
  requiresClass: false,
  enabledByDefault: true,
  supportsPresenter: true,
  component: lazy(() => import('./TimerBoardPage')),
};
