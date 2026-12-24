import type { ClassRoom, Student } from '../types/core';
import { addJalaliDays, JALALI_MONTHS, todayJalali, toEnglishDigits, toPersianDigits } from '../../sdk/jalali';

const ACK_STORAGE_KEY = 'my_ack_birthdays_v1';

export interface UpcomingBirthday {
  key: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  birthDateJalali: string;
  upcomingDateJalali: string;
  daysUntil: number;
  turningAge: number;
  formattedDate: string;
}

function parseJalaliParts(dateStr?: string): [number, number, number] | null {
  if (!dateStr) return null;
  const parts = toEnglishDigits(dateStr).replace(/-/g, '/').trim().split('/').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [y, m, d] = parts;
  if (y < 1300 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return [y, m, d];
}

export function getUpcomingBirthdays(
  students: Student[],
  classes: ClassRoom[],
  baseDateJalali = todayJalali(),
  horizonDays = 7
): UpcomingBirthday[] {
  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  // جدول روزهای بازه امروز تا +horizonDays بر اساس کلید "MM/DD"
  const windowMap = new Map<string, { daysUntil: number; jalaliDate: string; year: number; month: number; day: number }>();
  for (let offset = 0; offset <= horizonDays; offset++) {
    const targetStr = offset === 0 ? baseDateJalali : addJalaliDays(baseDateJalali, offset);
    const parsed = parseJalaliParts(targetStr);
    if (!parsed) continue;
    const [ty, tm, td] = parsed;
    const mdKey = `${String(tm).padStart(2, '0')}/${String(td).padStart(2, '0')}`;
    windowMap.set(mdKey, { daysUntil: offset, jalaliDate: targetStr, year: ty, month: tm, day: td });
  }

  const results: UpcomingBirthday[] = [];

  for (const stu of students) {
    if (stu.deletedAt || !stu.birthDate) continue;
    const parsedBirth = parseJalaliParts(stu.birthDate);
    if (!parsedBirth) continue;
    const [by, bm, bd] = parsedBirth;
    const mdKey = `${String(bm).padStart(2, '0')}/${String(bd).padStart(2, '0')}`;
    const match = windowMap.get(mdKey);
    if (!match) continue;

    const turningAge = Math.max(0, match.year - by);
    results.push({
      key: `${stu.id}_${match.jalaliDate}`,
      studentId: stu.id,
      studentName: stu.fullName,
      classId: stu.classId,
      className: classMap.get(stu.classId) ?? 'کلاس',
      birthDateJalali: stu.birthDate,
      upcomingDateJalali: match.jalaliDate,
      daysUntil: match.daysUntil,
      turningAge,
      formattedDate: `${toPersianDigits(match.day)} ${JALALI_MONTHS[match.month - 1] ?? ''}`,
    });
  }

  return results.sort((a, b) => a.daysUntil - b.daysUntil || a.studentName.localeCompare(b.studentName, 'fa'));
}

export function getAcknowledgedBirthdayKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(ACK_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function acknowledgeBirthdayKeys(keys: string[]): void {
  const current = getAcknowledgedBirthdayKeys();
  for (const k of keys) current.add(k);
  // نگهداری حداکثر ۲۰۰ کلید اخیر برای جلوگیری از پر شدن localStorage
  const trimmed = Array.from(current).slice(-200);
  localStorage.setItem(ACK_STORAGE_KEY, JSON.stringify(trimmed));
}
