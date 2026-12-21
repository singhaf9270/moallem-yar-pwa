import type { ModuleRecord, Student } from '../../core/types/core';

export interface StudentAnalyticsRow {
  student: Student;
  series: { label: string; score20: number }[];
  average: number | null;
  simulatedFinal: number | null;
  trendDelta: number | null; // آخرین نمره منهای میانگین قبلی
  absentCount: number;
  lateCount: number;
  missingHwCount: number;
  bonusSum: number;
  alerts: string[];
}

export interface FormulaConfig {
  dropLowest: boolean;
  bonusPerPoint: number; // مثلاً هر ۳ مثبت = ۰.۵ نمره -> مقدار 0.167 یا 0.25 یا 0.5 به ازای هر ۳ مثبت
  bonusPointsPer3: number;
  curveAdd: number;
}

export function computeClassAnalytics(
  students: Student[],
  gradeRecords: ModuleRecord[],
  attendanceRecords: ModuleRecord[],
  homeworkRecords: ModuleRecord[],
  formula: FormulaConfig
): { rows: StudentAnalyticsRow[]; classAverage: number | null } {
  const columns = gradeRecords
    .filter((r) => r.type === 'column')
    .sort((a, b) => a.createdAt - b.createdAt);
  const scores = gradeRecords.filter((r) => r.type === 'score');
  const bonuses = gradeRecords.filter((r) => r.type === 'bonus');

  const rows: StudentAnalyticsRow[] = students.map((student) => {
    const stuScores = scores.filter((s) => s.studentId === student.id);
    const series: { label: string; score20: number; weight: number }[] = [];

    for (const col of columns) {
      const s = stuScores.find((x) => x.payload.columnId === col.id);
      if (s && typeof s.payload.numericValue === 'number' && !isNaN(s.payload.numericValue)) {
        const max = Number(col.payload.maxScore ?? 20);
        const weight = Number(col.payload.weight ?? 1);
        const score20 = Number(((s.payload.numericValue / max) * 20).toFixed(2));
        series.push({ label: String(col.payload.title ?? 'ارزشیابی'), score20, weight });
      }
    }

    let average: number | null = null;
    if (series.length > 0) {
      const wSum = series.reduce((a, b) => a + b.weight, 0);
      const valSum = series.reduce((a, b) => a + b.score20 * b.weight, 0);
      average = Number((valSum / wSum).toFixed(2));
    }

    const bonusSum = bonuses
      .filter((b) => b.studentId === student.id)
      .reduce((acc, r) => acc + Number(r.payload.delta ?? 0), 0);

    // محاسبه نمره نهایی با فرمول دلخواه معلم
    let simulatedFinal: number | null = null;
    if (series.length > 0) {
      let calcList = [...series];
      if (formula.dropLowest && calcList.length >= 2) {
        let minIdx = 0;
        for (let i = 1; i < calcList.length; i++) {
          if (calcList[i].score20 < calcList[minIdx].score20) minIdx = i;
        }
        calcList.splice(minIdx, 1);
      }
      const wSum = calcList.reduce((a, b) => a + b.weight, 0);
      const base = calcList.reduce((a, b) => a + b.score20 * b.weight, 0) / wSum;
      const bonusAdj =
        formula.bonusPointsPer3 > 0 ? (bonusSum / 3) * formula.bonusPointsPer3 : 0;
      const rawFinal = base + bonusAdj + formula.curveAdd;
      simulatedFinal = Number(Math.max(0, Math.min(20, rawFinal)).toFixed(2));
    }

    let trendDelta: number | null = null;
    if (series.length >= 2) {
      const prevAvg =
        series.slice(0, -1).reduce((a, b) => a + b.score20, 0) / (series.length - 1);
      trendDelta = Number((series[series.length - 1].score20 - prevAvg).toFixed(2));
    }

    const stuAtt = attendanceRecords.filter((a) => a.studentId === student.id);
    const absentCount = stuAtt.filter((a) => a.payload.status === 'absent').length;
    const lateCount = stuAtt.filter((a) => a.payload.status === 'late').length;

    const stuHw = homeworkRecords.filter(
      (h) => h.studentId === student.id && h.type === 'hw-check'
    );
    const missingHwCount = stuHw.filter(
      (h) => h.payload.status === 'missing' || h.payload.status === 'partial'
    ).length;

    const alerts: string[] = [];
    if (absentCount >= 2) alerts.push(`${absentCount} جلسه غیبت`);
    if (trendDelta !== null && trendDelta <= -2.5)
      alerts.push(`افت ${Math.abs(trendDelta)} نمره‌ای اخیر`);
    if (average !== null && average < 14) alerts.push(`میانگین زیر ۱۴`);
    if (missingHwCount >= 2) alerts.push(`${missingHwCount} تکلیف ناقص/انجام‌نشده`);
    if (bonusSum <= -2) alerts.push(`امتیاز انضباطی منفی`);

    return {
      student,
      series: series.map(({ label, score20 }) => ({ label, score20 })),
      average,
      simulatedFinal,
      trendDelta,
      absentCount,
      lateCount,
      missingHwCount,
      bonusSum,
      alerts,
    };
  });

  const withAvg = rows.filter((r) => r.average !== null);
  const classAverage =
    withAvg.length > 0
      ? Number(
          (withAvg.reduce((a, b) => a + (b.average ?? 0), 0) / withAvg.length).toFixed(2)
        )
      : null;

  return { rows, classAverage };
}
