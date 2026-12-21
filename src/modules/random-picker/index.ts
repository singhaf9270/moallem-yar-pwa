import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const randomPickerModule: ToolModule = {
  id: 'random-picker',
  name: 'گردونه انتخاب عادلانه',
  shortName: 'گردونه شانس',
  description: 'پرسش کلاسی بدون تکرار، حذف خودکار غایبین و پخش زنده روی پنجره ارائه',
  version: '1.0.0',
  category: 'utilities',
  icon: 'Dices',
  gradient: 'from-violet-500 to-purple-600',
  contexts: ['in-class', 'virtual'],
  requiresClass: true,
  enabledByDefault: true,
  supportsPresenter: true,
  component: lazy(() => import('./RandomPickerPage')),
};
