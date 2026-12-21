import { lazy } from 'react';
import type { ToolModule } from '../../core/types/module';

export const whiteboardModule: ToolModule = {
  id: 'whiteboard',
  name: 'تخته وایت‌برد و تابلوی وضعیت',
  shortName: 'وایت‌برد',
  description: 'تخته دیجیتال سازگار با قلم نوری و لمس (شطرنجی/خط‌دار/تیره) + تابلوی نظم کلاس روی پنجره ارائه',
  version: '2.0.0',
  category: 'utilities',
  icon: 'PenTool',
  gradient: 'from-blue-600 to-sky-500',
  contexts: ['in-class', 'virtual'],
  requiresClass: false,
  enabledByDefault: true,
  supportsPresenter: true,
  component: lazy(() => import('./WhiteboardPage')),
};
