import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const mathStudioModule: ToolModule = {
  id: 'math-studio',
  name: 'آزمایشگاه ماژولار ریاضی',
  shortName: 'آزمایشگاه ریاضی',
  description:
    'هاب ماژولار ۱۰ ابزار تعاملی ریاضی (هندسه، کسر، ارزش مکانی، ساعت، محور، معادلات، نمودار، دایره مثلثاتی، فرمول و کاربرگ) با قابلیت افزودن نامحدود ابزار جدید',
  version: '2.0.0',
  category: 'utilities',
  icon: 'Calculator',
  gradient: 'from-blue-600 to-indigo-600',
  contexts: ['in-class', 'virtual', 'home'],
  requiresClass: false,
  enabledByDefault: true,
  supportsPresenter: true,
  component: lazy(() => import('./MathStudioPage')),
};
