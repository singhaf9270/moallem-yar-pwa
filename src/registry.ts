import type { ToolModule } from './core/types/module';
import { attendanceModule } from './modules/attendance';
import { gradebookModule } from './modules/gradebook';
import { analyticsModule } from './modules/analytics';
import { rubricEvalModule } from './modules/rubric-eval';
import { seatingChartModule } from './modules/seating-chart';
import { behaviorBadgesModule } from './modules/behavior-badges';
import { lessonPlannerModule } from './modules/lesson-planner';
import { schedulePacingModule } from './modules/schedule-pacing';
import { teacherNotesModule } from './modules/teacher-notes';
import { randomPickerModule } from './modules/random-picker';
import { timerBoardModule } from './modules/timer-board';
import { whiteboardModule } from './modules/whiteboard';
import { groupMakerModule } from './modules/group-maker';
import { reportCardModule } from './modules/report-card';
import { monthlyReportModule } from './modules/monthly-report';
import { mathStudioModule } from './modules/math-studio';

/**
 * رجیستری مرکزی ماژول‌های معلم‌یار (نسخه ۳.۰ — ۱۵ ماژول مستقل)
 */
export const MODULES: ToolModule[] = [
  attendanceModule,
  lessonPlannerModule,
  schedulePacingModule,
  gradebookModule,
  analyticsModule,
  rubricEvalModule,
  seatingChartModule,
  behaviorBadgesModule,
  teacherNotesModule,
  randomPickerModule,
  timerBoardModule,
  whiteboardModule,
  groupMakerModule,
  reportCardModule,
  monthlyReportModule,
  mathStudioModule,
];

export function getModuleById(id: string): ToolModule | undefined {
  return MODULES.find((m) => m.id === id);
}
