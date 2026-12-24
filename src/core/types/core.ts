export type WorkContext = 'in-class' | 'home' | 'virtual';

export type GradingMode = 'numeric' | 'descriptive';

export interface EncryptedField {
  v: 1;
  iv: string;
  ciphertext: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  gradeLevel: string;
  subject: string;
  gradingMode: GradingMode;
  color: string;
  scheduleText?: string;
  virtualRoomUrl?: string;
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface Student {
  id: string;
  classId: string;
  fullName: string;
  seatCode?: string;
  parentPhone?: string;
  fatherName?: string;
  /** صرفاً برای سازگاری با داده‌های قدیمی پیش از مهاجرت به حالت رمزنگاری‌شده */
  nationalId?: string;
  nationalIdEncrypted?: EncryptedField;
  birthDate?: string;
  notes?: string;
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
  dateJalali?: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface ModuleSetting {
  id: string;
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
  kind: 'idle' | 'picker' | 'timer' | 'groups' | 'whiteboard' | 'status' | 'banner' | 'clear';
  className?: string;
  title?: string;
  subtitle?: string;
  data?: Record<string, unknown>;
  sentAt: number;
}
