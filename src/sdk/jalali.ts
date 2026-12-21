const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export const JALALI_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];

export const WEEKDAY_NAMES_FA = [
  'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'
];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

export function normalizePersian(text: string): string {
  return toEnglishDigits(text)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/أ|إ|آ/g, 'ا')
    .replace(/\u200c/g, ' ')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * تبدیل دقیق تاریخ میلادی به شمسی (الگوریتم استاندارد)
 */
export function gregorianToJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    g_d_m[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): [number, number, number] {
  jy += 1595;
  let days =
    -355668 +
    365 * jy +
    Math.floor(jy / 33) * 8 +
    Math.floor(((jy % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const sal_a = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  for (gm = 1; gm <= 12 && gd > sal_a[gm]; gm++) {
    gd -= sal_a[gm];
  }
  return [gy, gm, gd];
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function dateToJalaliStr(date: Date): string {
  const [jy, jm, jd] = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return `${jy}/${pad2(jm)}/${pad2(jd)}`;
}

export function jalaliStrToDate(jalaliStr: string): Date {
  const parts = toEnglishDigits(jalaliStr).split('/').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return new Date();
  const [gy, gm, gd] = jalaliToGregorian(parts[0], parts[1], parts[2]);
  return new Date(gy, gm - 1, gd, 12, 0, 0);
}

export function todayJalali(): string {
  return dateToJalaliStr(new Date());
}

export function addJalaliDays(jalaliStr: string, delta: number): string {
  const d = jalaliStrToDate(jalaliStr);
  d.setDate(d.getDate() + delta);
  return dateToJalaliStr(d);
}

export function formatJalaliFull(jalaliStr: string): string {
  const d = jalaliStrToDate(jalaliStr);
  const weekday = WEEKDAY_NAMES_FA[d.getDay()];
  const parts = toEnglishDigits(jalaliStr).split('/').map(Number);
  if (parts.length !== 3) return toPersianDigits(jalaliStr);
  const [jy, jm, jd] = parts;
  const monthName = JALALI_MONTHS[jm - 1] ?? '';
  return `${weekday}، ${toPersianDigits(jd)} ${monthName} ${toPersianDigits(jy)}`;
}

export function formatJalaliShort(jalaliStr: string): string {
  const parts = toEnglishDigits(jalaliStr).split('/').map(Number);
  if (parts.length !== 3) return toPersianDigits(jalaliStr);
  return `${toPersianDigits(parts[2])} ${JALALI_MONTHS[parts[1] - 1] ?? ''}`;
}

export function formatTimeAgoFa(timestamp?: number): string {
  if (!timestamp) return 'هرگز';
  const diffMin = Math.floor((Date.now() - timestamp) / 60000);
  if (diffMin < 1) return 'لحظاتی پیش';
  if (diffMin < 60) return `${toPersianDigits(diffMin)} دقیقه پیش`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${toPersianDigits(diffHr)} ساعت پیش`;
  const diffDay = Math.floor(diffHr / 24);
  return `${toPersianDigits(diffDay)} روز پیش`;
}

/**
 * تطبیق هوشمند نام دانش‌آموز در متن کپی‌شده از کلاس مجازی
 */
export function matchStudentName(studentFullName: string, pastedLines: string[]): boolean {
  const normStudent = normalizePersian(studentFullName);
  if (!normStudent) return false;
  const studentTokens = normStudent.split(' ').filter((t) => t.length > 1);

  for (const rawLine of pastedLines) {
    const normLine = normalizePersian(rawLine);
    if (!normLine) continue;
    if (normLine.includes(normStudent) || normStudent.includes(normLine)) {
      if (normLine.length >= 3) return true;
    }
    if (studentTokens.length >= 2) {
      const matchedCount = studentTokens.filter((tok) => normLine.includes(tok)).length;
      if (matchedCount >= studentTokens.length) return true;
      // تطابق نام خانوادگی + حرف اول نام یا برعکس اگر هر دو بخش مهم وجود داشت
      if (matchedCount >= 2) return true;
    }
  }
  return false;
}
