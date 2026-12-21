export type WorkContext = 'in-class' | 'home' | 'virtual';

export type GradingMode = 'numeric' | 'descriptive';

export interface ClassRoom {
  id: string;
  name: string;               // مثلاً: ریاضی نهم - کلاس ۹۰۱
  gradeLevel: string;         // مثلاً: پایه نهم
  subject: string;            // مثلاً: ریاضی
  gradingMode: GradingMode;   // عددی (۰ تا ۲۰) یا توصیفی
  color: string;              // رنگ کارت کلاس
  scheduleText?: string;      // مثلاً: یکشنبه و سه‌شنبه زنگ ۲
  virtualRoomUrl?: string;    // لینک کلاس مجازی (اسکای‌روم، میت، شاد و...)
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface Student {
  id: string;
  classId: string;
  fullName: string;
  seatCode?: string;          // شماره ردیف یا کد دانش‌آموز
  parentPhone?: string;       // شماره ولی (محافظت‌شده با Privacy Shield)
  notes?: string;             // یادداشت رفتاری و آموزشی
  tags?: string[];
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface ModuleRecord {
  id: string;
  moduleId: string;
  classId: string;
  studentId?: string;
  dateJalali?: string;        // فرمت YYYY/MM/DD شمسی
  type: string;
  payload: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface ModuleSetting {
  id: string;                 // moduleId یا moduleId:classId
  moduleId: string;
  value: Record<string, unknown>;
  updatedAt: number;
}

export interface AppSettingRecord {
  key: string;
  value: unknown;
  updatedAt: number;
}

export interface PresenterPayload {
  kind: 'idle' | 'picker' | 'timer' | 'groups' | 'banner' | 'clear';
  className?: string;
  title?: string;
  subtitle?: string;
  data?: Record<string, unknown>;
  sentAt: number;
}
