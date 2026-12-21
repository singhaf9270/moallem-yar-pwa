import Dexie, { type Table } from 'dexie';
import type {
  AppSettingRecord,
  ClassRoom,
  ModuleRecord,
  ModuleSetting,
  Student,
} from '../types/core';
import { todayJalali } from '../../sdk/jalali';

export class MoallemYarDB extends Dexie {
  classes!: Table<ClassRoom, string>;
  students!: Table<Student, string>;
  moduleRecords!: Table<ModuleRecord, string>;
  moduleSettings!: Table<ModuleSetting, string>;
  appSettings!: Table<AppSettingRecord, string>;

  constructor() {
    super('MoallemYarDB_v1');
    this.version(1).stores({
      classes: 'id, name, archived, updatedAt, deletedAt',
      students: 'id, classId, fullName, updatedAt, deletedAt',
      moduleRecords:
        'id, moduleId, classId, studentId, dateJalali, type, updatedAt, deletedAt, [moduleId+classId], [moduleId+classId+dateJalali], [moduleId+studentId]',
      moduleSettings: 'id, moduleId, updatedAt',
      appSettings: 'key, updatedAt',
    });
  }
}

export const db = new MoallemYarDB();

export function generateId(prefix = 'id'): string {
  const timePart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${timePart}_${randPart}`;
}

export async function requestPersistentStorage(): Promise<{
  persisted: boolean;
  usageMB: number;
  quotaMB: number;
}> {
  let persisted = false;
  try {
    if (navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted();
      if (!persisted && navigator.storage.persist) {
        persisted = await navigator.storage.persist();
      }
    }
  } catch {
    persisted = false;
  }

  let usageMB = 0;
  let quotaMB = 0;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usageMB = Number(((est.usage ?? 0) / (1024 * 1024)).toFixed(2));
      quotaMB = Number(((est.quota ?? 0) / (1024 * 1024)).toFixed(0));
    }
  } catch {
    // ignore
  }

  return { persisted, usageMB, quotaMB };
}

export async function incrementChangeCounter(): Promise<void> {
  const rec = await db.appSettings.get('changesSinceBackup');
  const nextVal = (typeof rec?.value === 'number' ? rec.value : 0) + 1;
  await db.appSettings.put({
    key: 'changesSinceBackup',
    value: nextVal,
    updatedAt: Date.now(),
  });
}

export async function seedDemoClass(): Promise<string> {
  const now = Date.now();
  const classId = generateId('cls');
  const today = todayJalali();

  await db.classes.add({
    id: classId,
    name: 'ریاضی نهم — کلاس ۹۰۱ (نمونه)',
    gradeLevel: 'پایه نهم',
    subject: 'ریاضی',
    gradingMode: 'numeric',
    color: '#2563eb',
    scheduleText: 'یکشنبه و سه‌شنبه — زنگ دوم',
    virtualRoomUrl: 'https://meet.google.com',
    archived: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  const sampleNames = [
    'امیرحسین رضایی',
    'پارسا محمدی',
    'زهرا کریمی',
    'فاطمه حسینی',
    'محمدطاها احمدی',
    'سارا جعفری',
    'علی مرادی',
    'نازنین شریفی',
    'مهدی صادقی',
    'هستی قاسمی',
  ];

  const students: Student[] = sampleNames.map((fullName, idx) => ({
    id: generateId('stu'),
    classId,
    fullName,
    seatCode: String(idx + 1),
    parentPhone: `091200000${10 + idx}`,
    notes: idx === 0 ? 'مشارکت عالی در حل تمرین پای تخته' : '',
    createdAt: now + idx,
    updatedAt: now + idx,
    deletedAt: null,
  }));

  await db.students.bulkAdd(students);

  // ثبت یک ستون نمره نمونه
  const colId = generateId('col');
  await db.moduleRecords.add({
    id: colId,
    moduleId: 'gradebook',
    classId,
    dateJalali: today,
    type: 'column',
    payload: {
      title: 'پرسش کلاسی فصل اول',
      weight: 1,
      maxScore: 20,
    },
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  const sampleScores = [19.5, 17, 20, 18.5, 15.5, 19, 16, 20, 17.5, 18];
  const gradeRecords: ModuleRecord[] = students.map((stu, i) => ({
    id: generateId('grd'),
    moduleId: 'gradebook',
    classId,
    studentId: stu.id,
    dateJalali: today,
    type: 'score',
    payload: {
      columnId: colId,
      numericValue: sampleScores[i],
      descriptiveValue: sampleScores[i] >= 18 ? 'خیلی خوب' : 'خوب',
    },
    createdAt: now + i,
    updatedAt: now + i,
    deletedAt: null,
  }));

  await db.moduleRecords.bulkAdd(gradeRecords);

  // ثبت حضوروغیاب نمونه برای امروز
  const attRecords: ModuleRecord[] = students.map((stu, i) => ({
    id: `att_${classId}_${today}_${stu.id}`,
    moduleId: 'attendance',
    classId,
    studentId: stu.id,
    dateJalali: today,
    type: 'daily',
    payload: {
      status: i === 4 ? 'absent' : i === 6 ? 'late' : 'present',
      note: i === 6 ? '۱۰ دقیقه تأخیر' : '',
    },
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }));

  await db.moduleRecords.bulkAdd(attRecords);
  await incrementChangeCounter();

  return classId;
}
