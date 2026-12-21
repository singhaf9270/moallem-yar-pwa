import type { ComponentType, LazyExoticComponent } from 'react';
import type { WorkContext } from './core';

export type ModuleCategory =
  | 'classroom'
  | 'assessment'
  | 'utilities'
  | 'planning'
  | 'reports';

export interface StudentSummaryMetric {
  label: string;
  value: string;
  tone?: 'neutral' | 'good' | 'warn' | 'bad';
}

export interface ToolModule {
  id: string;
  name: string;
  shortName: string;
  description: string;
  version: string;
  category: ModuleCategory;
  icon: string;
  gradient: string;
  contexts: WorkContext[];
  requiresClass?: boolean;
  enabledByDefault?: boolean;
  supportsPresenter?: boolean;

  component: LazyExoticComponent<ComponentType>;

  dashboardWidget?: LazyExoticComponent<ComponentType<{ classId?: string }>>;

  studentProfileTab?: {
    label: string;
    component: LazyExoticComponent<ComponentType<{ studentId: string; classId: string }>>;
  };

  getStudentSummary?: (studentId: string, classId: string) => Promise<StudentSummaryMetric[]>;

  buildShareText?: (classId: string, dateJalali: string) => Promise<string | null>;
}

export const MODULE_CATEGORY_LABELS: Record<ModuleCategory, string> = {
  classroom: 'مدیریت کلاس',
  assessment: 'ارزشیابی و نمره',
  utilities: 'ابزارک‌های زنده سر کلاس',
  planning: 'برنامه‌ریزی و طرح درس',
  reports: 'گزارش و خروجی',
};
