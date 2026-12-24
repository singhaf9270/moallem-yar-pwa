import React, { Suspense, useEffect } from 'react';
import { AppProvider, useApp } from './core/context/AppContext';
import { AppShell } from './core/shell/AppShell';
import { DashboardPage } from './core/shell/DashboardPage';
import { CalendarPage } from './core/shell/CalendarPage';
import { ClassesPage } from './core/shell/ClassesPage';
import { ToolsHubPage } from './core/shell/ToolsHubPage';
import { SettingsPage } from './core/shell/SettingsPage';
import { PresenterPage } from './core/shell/PresenterPage';
import { AppUpdatePrompt } from './core/pwa/AppUpdatePrompt';
import { getModuleById } from './registry';
import { requestPersistentStorage } from './core/db/database';

const RouterView: React.FC = () => {
  const { currentPath, navigate } = useApp();

  // پنجره ارائه امن (بدون پوسته اصلی و بدون اطلاعات خصوصی)
  if (currentPath === '/presenter') {
    return <PresenterPage />;
  }

  let content: React.ReactNode = <DashboardPage />;

  if (currentPath === '/calendar') {
    content = <CalendarPage />;
  } else if (currentPath === '/classes') {
    content = <ClassesPage />;
  } else if (currentPath === '/tools') {
    content = <ToolsHubPage />;
  } else if (currentPath === '/settings') {
    content = <SettingsPage />;
  } else if (currentPath.startsWith('/tools/')) {
    const modId = currentPath.replace('/tools/', '').split('/')[0];
    const mod = getModuleById(modId);
    if (mod) {
      const ModComponent = mod.component;
      content = (
        <Suspense
          fallback={
            <div className="py-16 text-center text-sm font-bold text-slate-400">
              در حال بارگذاری ابزار...
            </div>
          }
        >
          <ModComponent />
        </Suspense>
      );
    } else {
      content = (
        <div className="py-16 text-center space-y-3">
          <div className="text-sm font-bold text-slate-500">ابزار مورد نظر پیدا نشد.</div>
          <button
            type="button"
            onClick={() => navigate('/tools')}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
          >
            بازگشت به جعبه‌ابزار
          </button>
        </div>
      );
    }
  }

  return <AppShell>{content}</AppShell>;
};

export const App: React.FC = () => {
  useEffect(() => {
    requestPersistentStorage();
  }, []);

  return (
    <AppProvider>
      <RouterView />
      <AppUpdatePrompt />
    </AppProvider>
  );
};

export default App;
