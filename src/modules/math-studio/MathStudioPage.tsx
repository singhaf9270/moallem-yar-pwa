import React, { Suspense, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Circle,
  Clock,
  LayoutGrid,
  ListChecks,
  MonitorPlay,
  Move,
  Pin,
  Search,
  Sparkles,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { openPresenterWindow } from '../../core/presenter/presenterChannel';
import { Card } from '../../sdk/ui/Primitives';
import { toPersianDigits } from '../../sdk/jalali';
import { MATH_TOOLS, getMathToolById } from './registry';
import {
  MATH_GRADES,
  MATH_TOPICS,
  type MathGradeLevel,
  type MathTopic,
} from './types';

const MATH_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutGrid,
  Circle,
  ListChecks,
  Clock,
  Move,
  Calculator,
  TrendingUp,
  Timer,
  BookOpen,
  Sparkles,
};

const PINNED_STORAGE_KEY = 'my_math_pinned_tools_v1';

function loadPinnedIds(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    }
  } catch {
    // ignore
  }
  return [];
}

export const MathStudioPage: React.FC = () => {
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [gradeFilter, setGradeFilter] = useState<'همه' | MathGradeLevel>('همه');
  const [topicFilter, setTopicFilter] = useState<'همه' | MathTopic>('همه');
  const [query, setQuery] = useState('');
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => loadPinnedIds());

  const activeTool = activeToolId ? getMathToolById(activeToolId) : undefined;

  const togglePin = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = MATH_TOOLS.filter((t) => {
      if (gradeFilter !== 'همه' && !t.grades.includes(gradeFilter)) return false;
      if (topicFilter !== 'همه' && t.topic !== topicFilter) return false;
      if (q) {
        const hay = `${t.name} ${t.shortName} ${t.description} ${t.topic} ${t.grades.join(' ')} ${(t.keywords ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // ابزارهای پین‌شده همیشه اول لیست می‌آیند
    return [...list].sort((a, b) => {
      const ap = pinnedIds.includes(a.id) ? 1 : 0;
      const bp = pinnedIds.includes(b.id) ? 1 : 0;
      return bp - ap;
    });
  }, [gradeFilter, topicFilter, query, pinnedIds]);

  const renderToolIcon = (iconName: string, className = 'h-5 w-5') => {
    const Comp = MATH_ICON_MAP[iconName] ?? Calculator;
    return <Comp className={className} />;
  };

  // ================= نمای اجرای یک زیرماژول انتخاب‌شده =================
  if (activeTool) {
    const ActiveComponent = activeTool.component;
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveToolId(null)}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4 rotate-180" />
              همه ابزارها
            </button>

            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm ${activeTool.gradient}`}
              >
                {renderToolIcon(activeTool.icon, 'h-4 w-4')}
              </div>
              <div>
                <h1 className="text-sm font-black sm:text-base">{activeTool.name}</h1>
                <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold text-slate-400">
                  <span>{activeTool.topic}</span>
                  <span>•</span>
                  <span>{activeTool.grades.join('، ')}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* جابه‌جایی سریع بین زیرماژول‌های ریاضی بدون بازگشت به هاب */}
            <select
              value={activeTool.id}
              onChange={(e) => setActiveToolId(e.target.value)}
              aria-label="تعویض سریع ابزار ریاضی"
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
            >
              {MATH_TOOLS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortName} ({t.topic})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => openPresenterWindow()}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              <MonitorPlay className="h-4 w-4" />
              پنجره ارائه
            </button>
          </div>
        </div>

        <Suspense
          fallback={
            <Card className="py-12 text-center text-xs font-bold text-slate-400">
              در حال بارگذاری ابزار «{activeTool.shortName}»...
            </Card>
          }
        >
          <ActiveComponent />
        </Suspense>
      </div>
    );
  }

  // ================= نمای هاب ماژولار آزمایشگاه ریاضی =================
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Calculator className="h-5 w-5 text-blue-600" />
            آزمایشگاه ماژولار ریاضی
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {toPersianDigits(MATH_TOOLS.length)} زیرماژول مستقل و قابل گسترش — بر اساس مقطع تدریس خود فیلتر یا پین کنید
          </p>
        </div>

        <button
          type="button"
          onClick={() => openPresenterWindow()}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300"
        >
          <MonitorPlay className="h-4 w-4" />
          پنجره ارائه امن (پروژکتور)
        </button>
      </div>

      {/* نوار فیلتر مقطع، موضوع و جستجو */}
      <Card className="space-y-3 p-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {MATH_GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  gradeFilter === g
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {g === 'همه' ? 'همه مقاطع' : g}
              </button>
            ))}
          </div>

          <div className="relative md:w-64">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی مبحث (کسر، فیثاغورس، ساعت...)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-8 text-xs font-bold outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          {MATH_TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopicFilter(t)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                topicFilter === t
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {t === 'همه' ? 'همه موضوعات' : t}
            </button>
          ))}
        </div>
      </Card>

      {/* گرید کارت‌های زیرماژول‌ها */}
      {filteredTools.length === 0 ? (
        <Card className="py-10 text-center text-xs text-slate-500">
          زیرماژولی با این فیلتر پیدا نشد.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => {
            const isPinned = pinnedIds.includes(tool.id);
            return (
              <div
                key={tool.id}
                role="button"
                tabIndex={0}
                onClick={() => setActiveToolId(tool.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveToolId(tool.id);
                  }
                }}
                className="group relative flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm ${tool.gradient}`}
                    >
                      {renderToolIcon(tool.icon, 'h-5 w-5')}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => togglePin(tool.id, e)}
                      className={`rounded-lg p-1.5 transition ${
                        isPinned
                          ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
                          : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-600 dark:hover:bg-slate-800'
                      }`}
                      title={isPinned ? 'برداشتن پین' : 'پین کردن در بالای لیست'}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                  </div>

                  <div>
                    <h2 className="text-sm font-black text-slate-800 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                      {tool.name}
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <div className="flex flex-wrap gap-1">
                    {tool.grades.map((gr) => (
                      <span
                        key={gr}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {gr}
                      </span>
                    ))}
                  </div>
                  <span className="text-[11px] font-extrabold text-blue-600 dark:text-blue-400">
                    ورود ←
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MathStudioPage;
