import type { ClassRoom, ModuleRecord, Student } from '../../core/types/core';
import {
  JALALI_MONTHS,
  addJalaliDays,
  dateToJalaliStr,
  formatJalaliShort,
  toEnglishDigits,
  toPersianDigits,
  todayJalali,
} from '../../sdk/jalali';

export type ReportRangeMode = 'last-30' | 'jalali-month';
export type ReportScope = 'all-classes' | 'active-class';

export interface DailyTeachingEntry {
  id: string;
  dateJalali: string;
  classId: string;
  className: string;
  periodNumber: number;
  subject: string;
  topic: string;
  bookPages: string;
  nextExam: string;
  homeworkCount: number;
}

export interface AbsentAlertItem {
  studentId: string;
  studentName: string;
  className: string;
  absentCount: number;
  lateCount: number;
}

export interface ParentContactEntry {
  id: string;
  dateJalali: string;
  studentName: string;
  className: string;
  channel: string;
  summary: string;
}

export interface WeeklyBucket {
  label: string;
  count: number;
}

export interface BookProgressSnapshot {
  id: string;
  title: string;
  className: string;
  currentPage: number;
  totalPages: number;
  pct: number;
}

export interface MonthlyReportSummary {
  rangeLabel: string;
  startDateJalali: string;
  endDateJalali: string;

  activeDaysCount: number;
  periodsTaughtCount: number;
  homeworkTotal: number;
  homeworkPublic: number;
  homeworkSpecific: number;

  gradeColumnsCount: number;
  scoresRecordedCount: number;
  rubricEvalsCount: number;

  attendanceTotal: number;
  attendancePresent: number;
  attendanceAbsent: number;
  attendanceLate: number;
  attendanceExcused: number;
  attendanceRatePct: number | null;

  positiveBadgesCount: number;
  reminderBadgesCount: number;
  parentContactsCount: number;

  tasksCompletedCount: number;
  tasksCreatedCount: number;

  dailyTeachingLog: DailyTeachingEntry[];
  topAbsents: AbsentAlertItem[];
  parentLogs: ParentContactEntry[];
  weeklyBuckets: WeeklyBucket[];
  bookSnapshots: BookProgressSnapshot[];
}

export function parseJalaliParts(jalaliStr: string): { year: number; month: number; day: number } {
  const parts = toEnglishDigits(jalaliStr).split('/').map(Number);
  return {
    year: parts[0] || 1405,
    month: parts[1] || 1,
    day: parts[2] || 1,
  };
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function getRecordJalaliDate(rec: ModuleRecord): string {
  if (rec.dateJalali && /^\d{4}\/\d{2}\/\d{2}$/.test(toEnglishDigits(rec.dateJalali))) {
    return toEnglishDigits(rec.dateJalali);
  }
  return dateToJalaliStr(new Date(rec.createdAt || Date.now()));
}

export function computeDateBounds(
  mode: ReportRangeMode,
  year: number,
  month: number
): { start: string; end: string; label: string } {
  if (mode === 'last-30') {
    const end = todayJalali();
    const start = addJalaliDays(end, -29);
    return {
      start,
      end,
      label: `۳۰ روز اخیر (${formatJalaliShort(start)} تا ${formatJalaliShort(end)})`,
    };
  }
  const monthDays = month <= 6 ? 31 : month <= 11 ? 30 : 30;
  const start = `${year}/${pad2(month)}/01`;
  const end = `${year}/${pad2(month)}/${pad2(monthDays)}`;
  const monthName = JALALI_MONTHS[month - 1] ?? '';
  return {
    start,
    end,
    label: `${monthName} ${toPersianDigits(year)}`,
  };
}

export function buildMonthlyReport(params: {
  records: ModuleRecord[];
  classes: ClassRoom[];
  students: Student[];
  scope: ReportScope;
  activeClassId: string;
  rangeMode: ReportRangeMode;
  targetYear: number;
  targetMonth: number;
}): MonthlyReportSummary {
  const {
    records,
    classes,
    students,
    scope,
    activeClassId,
    rangeMode,
    targetYear,
    targetMonth,
  } = params;

  const bounds = computeDateBounds(rangeMode, targetYear, targetMonth);

  const classMap = new Map<string, ClassRoom>();
  classes.forEach((c) => classMap.set(c.id, c));

  const studentMap = new Map<string, Student>();
  students.forEach((s) => studentMap.set(s.id, s));

  const activeRecords = records.filter((r) => !r.deletedAt);

  // فیلتر کلاس
  const matchesClassScope = (rec: ModuleRecord): boolean => {
    if (scope === 'all-classes') return true;
    if (!activeClassId) return true;
    if (rec.moduleId === 'teacher-notes' && rec.classId === 'global-tasks') {
      const tagId = String(rec.payload.tagClassId ?? '');
      return !tagId || tagId === activeClassId;
    }
    return rec.classId === activeClassId;
  };

  // کتاب‌های درسی بودجه‌بندی هوشمند (وضعیت فعلی کتاب‌ها)
  const bookSnapshots: BookProgressSnapshot[] = activeRecords
    .filter((r) => r.moduleId === 'schedule-pacing' && r.type === 'smart-book' && matchesClassScope(r))
    .map((r) => {
      const totalPages = Math.max(1, Number(r.payload.totalPages ?? 1));
      const currentPage = Math.max(0, Math.min(totalPages, Number(r.payload.currentPage ?? 0)));
      return {
        id: r.id,
        title: String(r.payload.title ?? 'کتاب درسی'),
        className: classMap.get(r.classId)?.name ?? 'کلاس',
        currentPage,
        totalPages,
        pct: Math.round((currentPage / totalPages) * 100),
      };
    });

  // رکوردهای داخل بازه زمانی انتخاب‌شده
  const inRangeRecords = activeRecords.filter((rec) => {
    if (!matchesClassScope(rec)) return false;
    const d = getRecordJalaliDate(rec);
    if (rangeMode === 'last-30') {
      return d >= bounds.start && d <= bounds.end;
    }
    const parts = parseJalaliParts(d);
    return parts.year === targetYear && parts.month === targetMonth;
  });

  const activeDaysSet = new Set<string>();
  const periodRecs: ModuleRecord[] = [];
  const hwAssignments: ModuleRecord[] = [];
  let gradeColumnsCount = 0;
  let scoresRecordedCount = 0;
  let rubricEvalsCount = 0;

  let attendancePresent = 0;
  let attendanceAbsent = 0;
  let attendanceLate = 0;
  let attendanceExcused = 0;

  const absentByStudent = new Map<string, { absent: number; late: number }>();

  let positiveBadgesCount = 0;
  let reminderBadgesCount = 0;
  const parentLogs: ParentContactEntry[] = [];

  let tasksCompletedCount = 0;
  let tasksCreatedCount = 0;

  // باکت‌های هفتگی (۴ هفته در ماه یا ۴ بازه ۷-۸ روزه)
  const bucketCounts = [0, 0, 0, 0];

  for (const rec of inRangeRecords) {
    const recDate = getRecordJalaliDate(rec);
    const parts = parseJalaliParts(recDate);

    // محاسبه باکت هفتگی
    let bucketIdx = 0;
    if (rangeMode === 'jalali-month') {
      bucketIdx = Math.min(3, Math.floor((parts.day - 1) / 8));
    } else {
      // بر اساس فاصله از تاریخ شروع ۳۰ روز اخیر
      const d1 = recDate;
      const w1 = addJalaliDays(bounds.start, 7);
      const w2 = addJalaliDays(bounds.start, 14);
      const w3 = addJalaliDays(bounds.start, 22);
      if (d1 < w1) bucketIdx = 0;
      else if (d1 < w2) bucketIdx = 1;
      else if (d1 < w3) bucketIdx = 2;
      else bucketIdx = 3;
    }

    if (rec.moduleId === 'lesson-planner') {
      if (rec.type === 'period-plan' || rec.type === 'session-plan') {
        periodRecs.push(rec);
        activeDaysSet.add(recDate);
        bucketCounts[bucketIdx] += 2;
      } else if (rec.type === 'hw-assignment') {
        hwAssignments.push(rec);
        activeDaysSet.add(recDate);
        bucketCounts[bucketIdx] += 1;
      }
    } else if (rec.moduleId === 'attendance' && rec.type === 'daily') {
      activeDaysSet.add(recDate);
      const st = String(rec.payload.status ?? 'present');
      if (st === 'present') attendancePresent++;
      else if (st === 'absent') {
        attendanceAbsent++;
        if (rec.studentId) {
          const cur = absentByStudent.get(rec.studentId) ?? { absent: 0, late: 0 };
          cur.absent++;
          absentByStudent.set(rec.studentId, cur);
        }
      } else if (st === 'late') {
        attendanceLate++;
        if (rec.studentId) {
          const cur = absentByStudent.get(rec.studentId) ?? { absent: 0, late: 0 };
          cur.late++;
          absentByStudent.set(rec.studentId, cur);
        }
      } else if (st === 'excused') {
        attendanceExcused++;
      }
      bucketCounts[bucketIdx] += 1;
    } else if (rec.moduleId === 'gradebook') {
      if (rec.type === 'column') {
        gradeColumnsCount++;
        activeDaysSet.add(recDate);
        bucketCounts[bucketIdx] += 2;
      } else if (rec.type === 'score') {
        scoresRecordedCount++;
        activeDaysSet.add(recDate);
      }
    } else if (rec.moduleId === 'rubric-eval' && rec.type === 'eval') {
      rubricEvalsCount++;
      activeDaysSet.add(recDate);
      bucketCounts[bucketIdx] += 1;
    } else if (rec.moduleId === 'behavior-badges') {
      if (rec.type === 'badge') {
        activeDaysSet.add(recDate);
        if (rec.payload.kind === 'positive') positiveBadgesCount++;
        else reminderBadgesCount++;
        bucketCounts[bucketIdx] += 1;
      } else if (rec.type === 'parent-log') {
        activeDaysSet.add(recDate);
        const stu = rec.studentId ? studentMap.get(rec.studentId) : undefined;
        parentLogs.push({
          id: rec.id,
          dateJalali: recDate,
          studentName: stu?.fullName ?? 'دانش‌آموز',
          className: classMap.get(rec.classId)?.name ?? 'کلاس',
          channel: String(rec.payload.channel ?? 'ارتباط با اولیا'),
          summary: String(rec.payload.summary ?? ''),
        });
        bucketCounts[bucketIdx] += 2;
      }
    } else if (rec.moduleId === 'teacher-notes' && rec.type === 'task') {
      tasksCreatedCount++;
      if (Boolean(rec.payload.done)) tasksCompletedCount++;
      bucketCounts[bucketIdx] += 1;
    }
  }

  // ساخت لاگ روزبه‌روز تدریس
  const hwCountByPeriod = new Map<string, number>();
  for (const hw of hwAssignments) {
    const pid = String(hw.payload.periodId ?? '');
    if (pid) hwCountByPeriod.set(pid, (hwCountByPeriod.get(pid) ?? 0) + 1);
  }

  const dailyTeachingLog: DailyTeachingEntry[] = periodRecs
    .map((p) => ({
      id: p.id,
      dateJalali: getRecordJalaliDate(p),
      classId: p.classId,
      className: classMap.get(p.classId)?.name ?? 'کلاس',
      periodNumber: Number(p.payload.periodNumber ?? 1),
      subject: String(p.payload.subject ?? classMap.get(p.classId)?.subject ?? 'عمومی'),
      topic: String(p.payload.topic ?? ''),
      bookPages: String(p.payload.bookPages ?? ''),
      nextExam: String(p.payload.nextExam ?? ''),
      homeworkCount: hwCountByPeriod.get(p.id) ?? 0,
    }))
    .sort((a, b) => {
      if (a.dateJalali !== b.dateJalali) return b.dateJalali.localeCompare(a.dateJalali);
      return a.periodNumber - b.periodNumber;
    });

  // لیست پرتکرارترین غیبت‌ها در این بازه
  const topAbsents: AbsentAlertItem[] = Array.from(absentByStudent.entries())
    .filter(([, v]) => v.absent > 0 || v.late > 0)
    .map(([stuId, v]) => {
      const stu = studentMap.get(stuId);
      const cls = stu ? classMap.get(stu.classId) : undefined;
      return {
        studentId: stuId,
        studentName: stu?.fullName ?? 'دانش‌آموز',
        className: cls?.name ?? 'کلاس',
        absentCount: v.absent,
        lateCount: v.late,
      };
    })
    .sort((a, b) => b.absentCount - a.absentCount || b.lateCount - a.lateCount);

  parentLogs.sort((a, b) => b.dateJalali.localeCompare(a.dateJalali));

  const attendanceTotal =
    attendancePresent + attendanceAbsent + attendanceLate + attendanceExcused;
  const attendanceRatePct =
    attendanceTotal > 0
      ? Math.round(((attendancePresent + attendanceLate) / attendanceTotal) * 100)
      : null;

  const homeworkSpecific = hwAssignments.filter((h) => h.payload.scope === 'specific').length;
  const homeworkPublic = hwAssignments.length - homeworkSpecific;

  const weeklyBuckets: WeeklyBucket[] = [
    { label: 'هفته اول', count: bucketCounts[0] },
    { label: 'هفته دوم', count: bucketCounts[1] },
    { label: 'هفته سوم', count: bucketCounts[2] },
    { label: 'هفته چهارم', count: bucketCounts[3] },
  ];

  return {
    rangeLabel: bounds.label,
    startDateJalali: bounds.start,
    endDateJalali: bounds.end,
    activeDaysCount: activeDaysSet.size,
    periodsTaughtCount: periodRecs.length,
    homeworkTotal: hwAssignments.length,
    homeworkPublic,
    homeworkSpecific,
    gradeColumnsCount,
    scoresRecordedCount,
    rubricEvalsCount,
    attendanceTotal,
    attendancePresent,
    attendanceAbsent,
    attendanceLate,
    attendanceExcused,
    attendanceRatePct,
    positiveBadgesCount,
    reminderBadgesCount,
    parentContactsCount: parentLogs.length,
    tasksCompletedCount,
    tasksCreatedCount,
    dailyTeachingLog,
    topAbsents,
    parentLogs,
    weeklyBuckets,
    bookSnapshots,
  };
}
