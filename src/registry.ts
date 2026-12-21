import type { ToolModule } from './core/types/module';
import { attendanceModule } from './modules/attendance';
import { gradebookModule } from './modules/gradebook';
import { analyticsModule } from './modules/analytics';
import { seatingChartModule } from './modules/seating-chart';
import { randomPickerModule } from './modules/random-picker';
import { timerBoardModule } from './modules/timer-board';
import { whiteboardModule } from './modules/whiteboard';
import { groupMakerModule } from './modules/group-maker';
import { lessonPlannerModule } from './modules/lesson-planner';
import { schedulePacingModule } from './modules/schedule-pacing';
import { reportCardModule } from './modules/report-card';

/**
 * رجیستری مرکزی ماژول‌های معلم‌یار (نسخه ۲)
 * برای افزودن هر ابزار جدید:
 * ۱. پوشه ماژول را در src/modules/<your-tool>/ بسازید.
 * ۲. آن را اینجا import کرده و به آرایه MODULES اضافه کنید.
 */
export const MODULES: ToolModule[] = [
  attendanceModule,
  gradebookModule,
  analyticsModule,
  seatingChartModule,
  randomPickerModule,
  timerBoardModule,
  whiteboardModule,
  groupMakerModule,
  lessonPlannerModule,
  schedulePacingModule,
  reportCardModule,
];

export function getModuleById(id: string): ToolModule | undefined {
  return MODULES.find((m) => m.id === id);
}
