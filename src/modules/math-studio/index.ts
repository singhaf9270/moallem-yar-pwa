import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const mathStudioModule: ToolModule = {
  id: 'math-studio',
  name: 'آزمایشگاه هوشمند ریاضی',
  shortName: 'آزمایشگاه ریاضی',
  description:
    'اشکال هندسی ۲بعدی و ۳بعدی تعاملی، نقاله، نمودار تابع، کسر و ساعت، ترازوی معادله، بانک فرمول و تولید کاربرگ تمرین',
  version: '1.0.0',
  category: 'utilities',
  icon: 'Calculator',
  gradient: 'from-blue-600 to-indigo-600',
  contexts: ['in-class', 'virtual', 'home'],
  requiresClass: false,
  enabledByDefault: true,
  supportsPresenter: true,
  component: lazy(() => import('./MathStudioPage')),
};
