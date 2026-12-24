import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { ClassRoom, Student, WorkContext } from '../types/core';
import { todayJalali } from '../../sdk/jalali';
import { MODULES } from '../../registry';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'warn' | 'error';
}

interface AppContextValue {
  classes: ClassRoom[];
  activeClassId: string;
  activeClass?: ClassRoom;
  activeStudents: Student[];
  setActiveClassId: (id: string) => void;

  workContext: WorkContext;
  setWorkContext: (ctx: WorkContext) => void;

  selectedDateJalali: string;
  setSelectedDateJalali: (date: string) => void;

  privacyShield: boolean;
  togglePrivacyShield: () => void;

  theme: 'light' | 'dark';
  toggleTheme: () => void;

  birthdayReminderEnabled: boolean;
  toggleBirthdayReminder: () => void;

  enabledModuleIds: string[];
  toggleModuleEnabled: (id: string) => void;

  pinnedModuleIds: string[];
  toggleModulePinned: (id: string) => void;

  changesSinceBackup: number;
  lastBackupAt?: number;

  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;

  navigate: (hashPath: string) => void;
  currentPath: string;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_ENABLED = MODULES.filter((m) => m.enabledByDefault !== false).map((m) => m.id);
const DEFAULT_PINNED = ['attendance', 'gradebook', 'random-picker', 'timer-board'];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.hash.replace(/^#/, '') || '/'
  );
  const [workContext, setWorkContextState] = useState<WorkContext>(() => {
    const saved = localStorage.getItem('my_work_context') as WorkContext | null;
    if (saved === 'in-class' || saved === 'home' || saved === 'virtual') return saved;
    return window.innerWidth < 768 ? 'in-class' : 'home';
  });
  const [activeClassId, setActiveClassIdState] = useState<string>(
    () => localStorage.getItem('my_active_class_id') || ''
  );
  const [selectedDateJalali, setSelectedDateJalali] = useState<string>(() => todayJalali());
  const [privacyShield, setPrivacyShield] = useState<boolean>(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('my_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [birthdayReminderEnabled, setBirthdayReminderEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('my_birthday_reminder_enabled');
    return saved === null ? true : saved === 'true';
  });
  const [enabledModuleIds, setEnabledModuleIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('my_enabled_modules_v3');
      return raw ? JSON.parse(raw) : DEFAULT_ENABLED;
    } catch {
      return DEFAULT_ENABLED;
    }
  });
  const [pinnedModuleIds, setPinnedModuleIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('my_pinned_modules');
      return raw ? JSON.parse(raw) : DEFAULT_PINNED;
    } catch {
      return DEFAULT_PINNED;
    }
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const classes =
    useLiveQuery(
      () =>
        db.classes
          .toArray()
          .then((list) =>
            list.filter((c) => !c.deletedAt && !c.archived).sort((a, b) => a.createdAt - b.createdAt)
          ),
      []
    ) ?? [];

  const effectiveClassId = useMemo(() => {
    if (classes.some((c) => c.id === activeClassId)) return activeClassId;
    return classes[0]?.id ?? '';
  }, [classes, activeClassId]);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === effectiveClassId),
    [classes, effectiveClassId]
  );

  const activeStudents =
    useLiveQuery(async () => {
      if (!effectiveClassId) return [];
      const list = await db.students.where('classId').equals(effectiveClassId).toArray();
      return list
        .filter((s) => !s.deletedAt)
        .sort((a, b) => {
          const sa = Number(a.seatCode ?? 9999);
          const sb = Number(b.seatCode ?? 9999);
          if (!isNaN(sa) && !isNaN(sb) && sa !== sb) return sa - sb;
          return a.fullName.localeCompare(b.fullName, 'fa');
        });
    }, [effectiveClassId]) ?? [];

  const changesRec = useLiveQuery(() => db.appSettings.get('changesSinceBackup'), []);
  const lastBackupRec = useLiveQuery(() => db.appSettings.get('lastBackupAt'), []);

  useEffect(() => {
    const onHash = () => setCurrentPath(window.location.hash.replace(/^#/, '') || '/');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('my_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key.toLowerCase() === 'p' || e.code === 'KeyP')) {
        e.preventDefault();
        setPrivacyShield((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const setWorkContext = useCallback((ctx: WorkContext) => {
    setWorkContextState(ctx);
    localStorage.setItem('my_work_context', ctx);
  }, []);

  const setActiveClassId = useCallback((id: string) => {
    setActiveClassIdState(id);
    localStorage.setItem('my_active_class_id', id);
  }, []);

  const togglePrivacyShield = useCallback(() => {
    setPrivacyShield((prev) => !prev);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleBirthdayReminder = useCallback(() => {
    setBirthdayReminderEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('my_birthday_reminder_enabled', String(next));
      return next;
    });
  }, []);

  const toggleModuleEnabled = useCallback((id: string) => {
    setEnabledModuleIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('my_enabled_modules_v3', JSON.stringify(next));
      return next;
    });
  }, []);

  const toggleModulePinned = useCallback((id: string) => {
    setPinnedModuleIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('my_pinned_modules', JSON.stringify(next));
      return next;
    });
  }, []);

  const navigate = useCallback((hashPath: string) => {
    const normalized = hashPath.startsWith('/') ? hashPath : `/${hashPath}`;
    window.location.hash = `#${normalized}`;
  }, []);

  return (
    <AppContext.Provider
      value={{
        classes,
        activeClassId: effectiveClassId,
        activeClass,
        activeStudents,
        setActiveClassId,
        workContext,
        setWorkContext,
        selectedDateJalali,
        setSelectedDateJalali,
        privacyShield,
        togglePrivacyShield,
        theme,
        toggleTheme,
        birthdayReminderEnabled,
        toggleBirthdayReminder,
        enabledModuleIds,
        toggleModuleEnabled,
        pinnedModuleIds,
        toggleModulePinned,
        changesSinceBackup: typeof changesRec?.value === 'number' ? changesRec.value : 0,
        lastBackupAt: typeof lastBackupRec?.value === 'number' ? lastBackupRec.value : undefined,
        toasts,
        notify,
        navigate,
        currentPath,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp باید داخل AppProvider استفاده شود.');
  return ctx;
}
