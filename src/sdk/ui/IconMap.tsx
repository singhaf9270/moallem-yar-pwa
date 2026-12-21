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
};

export const ModuleIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'h-5 w-5',
}) => {
  const IconComp = ICON_MAP[name] ?? Wrench;
  return <IconComp className={className} />;
};
