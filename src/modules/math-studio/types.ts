import type { ComponentType, LazyExoticComponent } from 'react';

export type MathGradeLevel = 'ابتدایی' | 'متوسطه اول' | 'متوسطه دوم';

export type MathTopic =
  | 'اعداد و کسر'
  | 'هندسه'
  | 'جبر و معادله'
  | 'توابع و نمودار'
  | 'مثلثات'
  | 'مرجع و تمرین';

export interface MathToolPlugin {
  id: string;
  name: string;
  shortName: string;
  description: string;
  grades: MathGradeLevel[];
  topic: MathTopic;
  icon: string;
  gradient: string;
  keywords?: string[];
  supportsPresenter?: boolean;
  supportsHideAnswer?: boolean;
  component: LazyExoticComponent<ComponentType>;
}

export const MATH_GRADES: ('همه' | MathGradeLevel)[] = [
  'همه',
  'ابتدایی',
  'متوسطه اول',
  'متوسطه دوم',
];

export const MATH_TOPICS: ('همه' | MathTopic)[] = [
  'همه',
  'اعداد و کسر',
  'هندسه',
  'جبر و معادله',
  'توابع و نمودار',
  'مثلثات',
  'مرجع و تمرین',
];
