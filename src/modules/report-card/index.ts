import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const reportCardModule: ToolModule = {
  id: 'report-card',
  name: 'کارنامه‌ساز تصویری و اکسل جامع',
  shortName: 'کارنامه‌ساز',
  description: 'تولید کارت گزارش تصویری فارسی (PNG) برای والدین و خروجی اکسل جامع از کل کلاس',
  version: '1.0.0',
  category: 'reports',
  icon: 'Award',
  gradient: 'from-rose-500 to-pink-600',
  contexts: ['home', 'virtual'],
  requiresClass: true,
  enabledByDefault: true,
  component: lazy(() => import('./ReportCardPage')),
};
