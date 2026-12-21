import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const groupMakerModule: ToolModule = {
  id: 'group-maker',
  name: 'گروه‌بندی هوشمند',
  shortName: 'گروه‌بندی',
  description: 'تقسیم عادلانه دانش‌آموزان به گروه‌های کاری با قابلیت ارسال به پنجره ارائه و پیام‌رسان',
  version: '1.0.0',
  category: 'utilities',
  icon: 'UsersRound',
  gradient: 'from-cyan-500 to-sky-600',
  contexts: ['in-class', 'virtual'],
  requiresClass: true,
  enabledByDefault: true,
  supportsPresenter: true,
  component: lazy(() => import('./GroupMakerPage')),
};
