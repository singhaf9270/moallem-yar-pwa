import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULES } from '../../registry';
import { normalizePersian } from '../../sdk/jalali';
import { ModuleIcon } from '../../sdk/ui/IconMap';

export const CommandPalette: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { enabledModuleIds, classes, setActiveClassId, navigate } = useApp();
  const [q, setQ] = useState('');

  useEffect(() => {
    if (open) setQ('');
  }, [open]);

  const results = useMemo(() => {
    const nq = normalizePersian(q);
    const modItems = MODULES.filter(
      (m) =>
        enabledModuleIds.includes(m.id) &&
        (!nq || normalizePersian(m.name).includes(nq) || normalizePersian(m.description).includes(nq))
    ).map((m) => ({
      id: `mod:${m.id}`,
      label: m.name,
      sub: m.description,
      icon: m.icon,
      run: () => navigate(`/tools/${m.id}`),
    }));

    const clsItems = classes
      .filter((c) => !nq || normalizePersian(c.name).includes(nq))
      .map((c) => ({
        id: `cls:${c.id}`,
        label: `تعویض کلاس به: ${c.name}`,
        sub: c.gradeLevel,
        icon: 'Sparkles',
        run: () => setActiveClassId(c.id),
      }));

    return [...modItems, ...clsItems].slice(0, 8);
  }, [q, enabledModuleIds, classes, navigate, setActiveClassId]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-20 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && results[0]) {
                results[0].run();
                onClose();
              }
            }}
            placeholder="پرش سریع به ابزار یا کلاس..."
            className="w-full bg-transparent text-sm outline-none"
          />
          <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">موردی یافت نشد.</div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  onClose();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ModuleIcon name={item.icon} className="h-4 w-4 shrink-0 text-blue-600" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{item.label}</div>
                  <div className="truncate text-[11px] text-slate-500">{item.sub}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
