import React, { useMemo, useState } from 'react';
import { Pin, Search, Wrench } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULES } from '../../registry';
import { MODULE_CATEGORY_LABELS, type ModuleCategory } from '../types/module';
import type { WorkContext } from '../types/core';
import { ModuleIcon } from '../../sdk/ui/IconMap';
import { normalizePersian } from '../../sdk/jalali';

export const ToolsHubPage: React.FC = () => {
  const { enabledModuleIds, pinnedModuleIds, toggleModulePinned, navigate } = useApp();
  const [query, setQuery] = useState('');
  const [contextFilter, setContextFilter] = useState<'all' | WorkContext>('all');

  const filtered = useMemo(() => {
    const q = normalizePersian(query);
    return MODULES.filter((m) => {
      if (!enabledModuleIds.includes(m.id)) return false;
      if (contextFilter !== 'all' && !m.contexts.includes(contextFilter)) return false;
      if (!q) return true;
      return (
        normalizePersian(m.name).includes(q) ||
        normalizePersian(m.description).includes(q) ||
        normalizePersian(MODULE_CATEGORY_LABELS[m.category]).includes(q)
      );
    });
  }, [enabledModuleIds, contextFilter, query]);

  const grouped = useMemo(() => {
    const map = new Map<ModuleCategory, typeof filtered>();
    for (const mod of filtered) {
      const list = map.get(mod.category) ?? [];
      list.push(mod);
      map.set(mod.category, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-extrabold">
          <Wrench className="h-5 w-5 text-blue-600" />
          جعبه‌ابزار معلم‌یار
        </h1>
        <p className="text-xs text-slate-500">
          تمامی ماژول‌های فعال به تفکیک کاربرد؛ ابزارهای پرکاربرد را پین کنید تا در داشبورد «امروز» بمانند.
        </p>
      </div>

      {/* جستجو و فیلتر محیط */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی ابزار (مثلاً: نمره، گردونه، تایمر، کارنامه)..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-sm outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {(
            [
              ['all', 'همه'],
              ['in-class', 'کلاس حضوری'],
              ['home', 'خانه'],
              ['virtual', 'کلاس مجازی'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setContextFilter(id)}
              className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${
                contextFilter === id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* نمایش دسته‌بندی‌شده */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500 dark:border-slate-700">
          ابزاری با این مشخصات پیدا نشد.
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(([category, mods]) => (
            <section key={category} className="space-y-2.5">
              <h2 className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                {MODULE_CATEGORY_LABELS[category]}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {mods.map((mod) => {
                  const pinned = pinnedModuleIds.includes(mod.id);
                  return (
                    <div
                      key={mod.id}
                      onClick={() => navigate(`/tools/${mod.id}`)}
                      className="group relative flex cursor-pointer items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${mod.gradient} text-white`}
                      >
                        <ModuleIcon name={mod.icon} className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-extrabold">{mod.name}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleModulePinned(mod.id);
                            }}
                            className={`rounded-lg p-1 ${
                              pinned
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-slate-300 hover:text-slate-500 dark:text-slate-600'
                            }`}
                            title={pinned ? 'حذف از پین' : 'پین به داشبورد'}
                          >
                            <Pin className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                          {mod.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
