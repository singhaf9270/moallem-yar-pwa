import Dexie, { type Table } from 'dexie';
import type {
  AppSettingRecord,
  ClassRoom,
  ModuleRecord,
  ModuleSetting,
  Student,
} from '../types/core';
import { todayJalali } from '../../sdk/jalali';
import {
  buildAutoChapters,
  getDefaultAcademicDates,
} from '../../modules/schedule-pacing/smartPacingEngine';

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
    name: 'کلاس پنجم الف — نمونه',
    gradeLevel: 'پایه پنجم',
    subject: 'عمومی ابتدایی',
    gradingMode: 'numeric',
    color: '#2563eb',
    scheduleText: 'شنبه تا چهارشنبه — شیفت صبح',
    virtualRoomUrl: 'https://meet.google.com',
    archived: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  const sampleNames = [
    'محمد کیان بهرامی',
    'حامد پری‌تقی‌نژاد',
    'رضا رنجبر',
    'علی سالاری',
    'احسان سالمی‌نیا',
    'سبحان شهدادی',
    'امیرعلی کمالی',
    'آرشا میرانی',
    'امین احمدزاده',
    'مسیحا سالاری',
    'میکاییل میردورقی',
    'ماکان نصیری',
    'هانیه احمدی طیفکانی',
    'آتنا چملی‌نژاد',
    'سلما ذاکری',
    'مهنا زارعی کوهستکی',
    'سارا شایسته',
    'اسرا فراهی‌زاده',
    'حنانه مهدی‌خواه',
    'مهدیس نظری',
    'فاطمه یزدان‌پناه',
    'حنانه ذاکری‌خواهان',
  ];

  const students: Student[] = sampleNames.map((fullName, idx) => ({
    id: generateId('stu'),
    classId,
    fullName,
    seatCode: String(idx + 1),
    parentPhone: `091200000${String(10 + idx).padStart(2, '0')}`,
    notes: idx === 0 ? 'مشارکت عالی در حل تمرین پای تخته' : '',
    createdAt: now + idx,
    updatedAt: now + idx,
    deletedAt: null,
  }));

  await db.students.bulkAdd(students);

  // ۱. نمره نمونه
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

  const sampleScores = [19.5, 17, 20, 18.5, 13.5, 19, 16, 20, 17.5, 18];
  const gradeRecords: ModuleRecord[] = students.map((stu, i) => {
    const score = sampleScores[i % sampleScores.length];
    return {
      id: generateId('grd'),
      moduleId: 'gradebook',
      classId,
      studentId: stu.id,
      dateJalali: today,
      type: 'score',
      payload: {
        columnId: colId,
        numericValue: score,
        descriptiveValue: score >= 18 ? 'خیلی خوب' : 'خوب',
      },
      createdAt: now + i,
      updatedAt: now + i,
      deletedAt: null,
    };
  });
  await db.moduleRecords.bulkAdd(gradeRecords);

  // ۲. حضوروغیاب نمونه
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

  // ۳. نمونه ۳ زنگ در یک روز + تکلیف عمومی و اختصاصی
  const p1Id = generateId('per');
  const p2Id = generateId('per');
  const p3Id = generateId('per');
  await db.moduleRecords.bulkAdd([
    {
      id: p1Id,
      moduleId: 'lesson-planner',
      classId,
      dateJalali: today,
      type: 'period-plan',
      payload: {
        periodNumber: 1,
        subject: 'ریاضی',
        topic: 'کسرهای مساوی و جمع کسرها',
        bookPages: 'صفحه ۳۲ تا ۳۵',
        nextExam: '',
      },
      createdAt: now + 1,
      updatedAt: now + 1,
      deletedAt: null,
    },
    {
      id: p2Id,
      moduleId: 'lesson-planner',
      classId,
      dateJalali: today,
      type: 'period-plan',
      payload: {
        periodNumber: 2,
        subject: 'فارسی',
        topic: 'روان‌خوانی و معنی واژگان درس چهارم',
        bookPages: 'صفحه ۴۰ تا ۴۳',
        nextExam: 'دوشنبه املای تقریری',
      },
      createdAt: now + 2,
      updatedAt: now + 2,
      deletedAt: null,
    },
    {
      id: p3Id,
      moduleId: 'lesson-planner',
      classId,
      dateJalali: today,
      type: 'period-plan',
      payload: {
        periodNumber: 3,
        subject: 'علوم',
        topic: 'تغییرات فیزیکی و شیمیایی مواد',
        bookPages: 'صفحه ۲۶ تا ۲۹',
        nextExam: '',
      },
      createdAt: now + 3,
      updatedAt: now + 3,
      deletedAt: null,
    },
    {
      id: generateId('hwa'),
      moduleId: 'lesson-planner',
      classId,
      dateJalali: today,
      type: 'hw-assignment',
      payload: {
        periodId: p1Id,
        subject: 'ریاضی',
        title: 'حل تمرین‌های صفحه ۳۵ کتاب درسی',
        scope: 'all',
        targetStudentIds: [],
        category: 'عمومی',
      },
      createdAt: now + 4,
      updatedAt: now + 4,
      deletedAt: null,
    },
    {
      id: generateId('hwa'),
      moduleId: 'lesson-planner',
      classId,
      dateJalali: today,
      type: 'hw-assignment',
      payload: {
        periodId: p1Id,
        subject: 'ریاضی',
        title: 'مرور جدول ضرب و حل ۵ تمرین تقویتی کسر',
        scope: 'specific',
        targetStudentIds: [students[4].id, students[6].id],
        category: 'تقویتی',
      },
      createdAt: now + 5,
      updatedAt: now + 5,
      deletedAt: null,
    },
  ]);

  // ۴. نمونه کتاب در بودجه‌بندی هوشمند
  const dates = getDefaultAcademicDates();
  await db.moduleRecords.add({
    id: generateId('bok'),
    moduleId: 'schedule-pacing',
    classId,
    type: 'smart-book',
    payload: {
      title: 'ریاضی پنجم',
      totalPages: 148,
      currentPage: 56,
      startDateJalali: dates.start,
      endDateJalali: dates.end,
      chapters: buildAutoChapters(148, 7, [
        'فصل ۱: عددنویسی و الگوها',
        'فصل ۲: کسر',
        'فصل ۳: نسبت، تناسب و درصد',
        'فصل ۴: تقارن و چندضلعی‌ها',
        'فصل ۵: عددهای اعشاری',
        'فصل ۶: اندازه‌گیری',
        'فصل ۷: آمار و احتمال',
      ]),
    },
    createdAt: now + 6,
    updatedAt: now + 6,
    deletedAt: null,
  });

  // ۵. نمونه یک کار در لیست کارهای معلم
  await db.moduleRecords.add({
    id: generateId('tsk'),
    moduleId: 'teacher-notes',
    classId: 'global-tasks',
    dateJalali: today,
    type: 'task',
    payload: {
      title: 'تکثیر کاربرگ تمرین کسر برای زنگ اول فردا',
      urgent: true,
      done: false,
      tagClassId: classId,
    },
    createdAt: now + 7,
    updatedAt: now + 7,
    deletedAt: null,
  });

  await incrementChangeCounter();
  return classId;
}
