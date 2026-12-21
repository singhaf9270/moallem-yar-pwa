import { jalaliStrToDate, todayJalali, toEnglishDigits, toPersianDigits } from '../../sdk/jalali';

export interface BookChapterPlan {
  index: number;
  title: string;
  startPage: number;
  endPage: number;
}

export interface SmartBookPayload {
  title: string;
  totalPages: number;
  currentPage: number;
  startDateJalali: string;
  endDateJalali: string;
  chapters: BookChapterPlan[];
}

export interface MonthlyPlanRow {
  monthName: string;
  monthIndex: number; // 7..12, 1..2
  startPage: number;
  endPage: number;
  chaptersInMonth: string[];
  isCurrentMonth: boolean;
}

export interface SmartBookAnalysis {
  expectedPage: number;
  diffPages: number;
  status: 'ahead' | 'on-track' | 'behind';
  statusLabel: string;
  actualPct: number;
  expectedPct: number;
  remainingPages: number;
  remainingWeeks: number;
  recommendedPagesPerWeek: number;
  currentChapter?: BookChapterPlan;
  expectedChapter?: BookChapterPlan;
  monthlyPlan: MonthlyPlanRow[];
}

export function getDefaultAcademicDates(): { start: string; end: string } {
  const today = toEnglishDigits(todayJalali()).split('/').map(Number);
  const jy = today[0] || 1405;
  const jm = today[1] || 7;
  const startYear = jm >= 7 ? jy : jy - 1;
  return {
    start: `${startYear}/07/01`,
    end: `${startYear + 1}/02/25`,
  };
}

export function buildAutoChapters(
  totalPages: number,
  chapterCount: number,
  customTitles?: string[]
): BookChapterPlan[] {
  const safePages = Math.max(1, Math.round(totalPages));
  const safeChapters = Math.max(1, Math.min(safePages, Math.round(chapterCount)));
  const result: BookChapterPlan[] = [];
  for (let i = 0; i < safeChapters; i++) {
    const startPage = Math.floor((i * safePages) / safeChapters) + 1;
    const endPage =
      i === safeChapters - 1
        ? safePages
        : Math.floor(((i + 1) * safePages) / safeChapters);
    const custom = customTitles?.[i]?.trim();
    result.push({
      index: i + 1,
      title: custom || `فصل ${toPersianDigits(i + 1)}`,
      startPage,
      endPage: Math.max(startPage, endPage),
    });
  }
  return result;
}

// وزن آموزشی ماه‌های سال تحصیلی ایران (فروردین به‌دلیل تعطیلات نوروز وزن کمتر دارد، دی به‌دلیل امتحانات نوبت اول)
const ACADEMIC_MONTHS: { monthIndex: number; name: string; weight: number }[] = [
  { monthIndex: 7, name: 'مهر', weight: 1.0 },
  { monthIndex: 8, name: 'آبان', weight: 1.0 },
  { monthIndex: 9, name: 'آذر', weight: 1.0 },
  { monthIndex: 10, name: 'دی (نوبت اول)', weight: 0.65 },
  { monthIndex: 11, name: 'بهمن', weight: 0.95 },
  { monthIndex: 12, name: 'اسفند', weight: 0.9 },
  { monthIndex: 1, name: 'فروردین (نوروز)', weight: 0.5 },
  { monthIndex: 2, name: 'اردیبهشت', weight: 0.85 },
];

export function analyzeSmartBook(book: SmartBookPayload): SmartBookAnalysis {
  const totalPages = Math.max(1, Number(book.totalPages) || 1);
  const currentPage = Math.max(0, Math.min(totalPages, Number(book.currentPage) || 0));

  const startDate = jalaliStrToDate(book.startDateJalali);
  const endDate = jalaliStrToDate(book.endDateJalali);
  const nowDate = jalaliStrToDate(todayJalali());

  const totalMs = Math.max(86400000, endDate.getTime() - startDate.getTime());
  const elapsedMs = Math.max(0, Math.min(totalMs, nowDate.getTime() - startDate.getTime()));
  const progressRatio = elapsedMs / totalMs;

  const expectedPage = Math.round(totalPages * progressRatio);
  const diffPages = currentPage - expectedPage;

  let status: 'ahead' | 'on-track' | 'behind' = 'on-track';
  let statusLabel = 'دقیقاً مطابق بودجه‌بندی';
  if (diffPages >= 2) {
    status = 'ahead';
    statusLabel = `${toPersianDigits(diffPages)} صفحه جلوتر از بودجه‌بندی`;
  } else if (diffPages <= -2) {
    status = 'behind';
    statusLabel = `${toPersianDigits(Math.abs(diffPages))} صفحه عقب‌تر از بودجه‌بندی`;
  }

  const remainingMs = Math.max(0, endDate.getTime() - nowDate.getTime());
  const remainingWeeks = Math.max(1, Number((remainingMs / (7 * 86400000)).toFixed(1)));
  const remainingPages = Math.max(0, totalPages - currentPage);
  const recommendedPagesPerWeek =
    remainingPages === 0 ? 0 : Number((remainingPages / remainingWeeks).toFixed(1));

  const actualPct = Math.round((currentPage / totalPages) * 100);
  const expectedPct = Math.round(progressRatio * 100);

  const chapters =
    Array.isArray(book.chapters) && book.chapters.length > 0
      ? book.chapters
      : buildAutoChapters(totalPages, 6);

  const findChapterForPage = (p: number) =>
    chapters.find((c) => p >= c.startPage && p <= c.endPage) ??
    (p === 0 ? chapters[0] : chapters[chapters.length - 1]);

  const currentChapter = findChapterForPage(currentPage);
  const expectedChapter = findChapterForPage(Math.max(1, expectedPage));

  // تولید جدول هوشمند ماهانه (مهر تا اردیبهشت)
  const todayParts = toEnglishDigits(todayJalali()).split('/').map(Number);
  const currentJm = todayParts[1] || 7;
  const totalWeight = ACADEMIC_MONTHS.reduce((a, b) => a + b.weight, 0);

  let cursorWeight = 0;
  let prevEnd = 0;
  const monthlyPlan: MonthlyPlanRow[] = ACADEMIC_MONTHS.map((m, idx) => {
    cursorWeight += m.weight;
    const startPage = Math.min(totalPages, prevEnd + 1);
    const endPage =
      idx === ACADEMIC_MONTHS.length - 1
        ? totalPages
        : Math.max(startPage, Math.round((cursorWeight / totalWeight) * totalPages));
    prevEnd = endPage;

    const chaptersInMonth = chapters
      .filter((ch) => ch.endPage >= startPage && ch.startPage <= endPage)
      .map((ch) => ch.title);

    return {
      monthName: m.name,
      monthIndex: m.monthIndex,
      startPage,
      endPage,
      chaptersInMonth,
      isCurrentMonth: m.monthIndex === currentJm,
    };
  });

  return {
    expectedPage,
    diffPages,
    status,
    statusLabel,
    actualPct,
    expectedPct,
    remainingPages,
    remainingWeeks,
    recommendedPagesPerWeek,
    currentChapter,
    expectedChapter,
    monthlyPlan,
  };
}
