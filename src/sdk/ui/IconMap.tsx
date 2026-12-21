import React from 'react';
import {
  UserCheck,
  BookOpenCheck,
  Dices,
  Timer,
  UsersRound,
  ClipboardList,
  Award,
  Sparkles,
  Wrench,
  TrendingUp,
  LayoutGrid,
  PenTool,
  CalendarDays,
  HeartHandshake,
  ListChecks,
  CheckSquare,
  BarChart3,
  Calculator,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  UserCheck,
  BookOpenCheck,
  Dices,
  Timer,
  UsersRound,
  ClipboardList,
  Award,
  Sparkles,
  Wrench,
  TrendingUp,
  LayoutGrid,
  PenTool,
  CalendarDays,
  HeartHandshake,
  ListChecks,
  CheckSquare,
  BarChart3,
  Calculator,
};

export const ModuleIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'h-5 w-5',
}) => {
  const IconComp = ICON_MAP[name] ?? Wrench;
  return <IconComp className={className} />;
};
