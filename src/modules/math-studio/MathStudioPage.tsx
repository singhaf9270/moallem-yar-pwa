import React, { useState } from 'react';
import {
  BookOpen,
  Calculator,
  Clock,
  LayoutGrid,
  MonitorPlay,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { openPresenterWindow } from '../../core/presenter/presenterChannel';
import { GeometryLab } from './GeometryLab';
import { FunctionGrapher } from './FunctionGrapher';
import { VisualMathTools } from './VisualMathTools';
import { EquationSolver } from './EquationSolver';
import { FormulaBank } from './FormulaBank';
import { QuickPracticeGenerator } from './QuickPracticeGenerator';

type StudioTab = 'geometry' | 'graph' | 'visual' | 'solver' | 'formulas' | 'practice';

const TABS: {
  id: StudioTab;
  label: string;
  desc: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'geometry', label: 'هندسه و شکل‌ها', desc: '۲بعدی، ۳بعدی و نقاله', Icon: LayoutGrid },
  { id: 'graph', label: 'نمودار و مختصات', desc: 'تابع پارامتری و نقطه', Icon: TrendingUp },
  { id: 'visual', label: 'کسر، محور و ساعت', desc: 'بصری‌ساز ابتدایی و اول', Icon: Clock },
  { id: 'solver', label: 'ترازو و حل معادله', desc: 'خطی، دلتا، ب.م.م', Icon: Calculator },
  { id: 'formulas', label: 'بانک فرمول‌ها', desc: '۳۰ فرمول کل مقاطع', Icon: BookOpen },
  { id: 'practice', label: 'کاربرگ و تمرین سریع', desc: 'تولید سوال خودکار', Icon: Sparkles },
];

export const MathStudioPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StudioTab>('geometry');

  return (
    <div className="space-y-4">
      {/* هدر اصلی استودیو ریاضی */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Calculator className="h-5 w-5 text-blue-600" />
            آزمایشگاه هوشمند ریاضی
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            شکل‌های تعاملی، نمودار تابع، کسر و ساعت، ترازوی معادله، بانک فرمول و تولید کاربرگ تمرین (قابل پخش زنده روی پروژکتور)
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

      {/* ناوبری ۶ ابزار استودیو */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {TABS.map(({ id, label, desc, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-right transition ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:border-blue-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-800'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
                <span>{label}</span>
              </div>
              <span
                className={`text-[10px] ${
                  active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {desc}
              </span>
            </button>
          );
        })}
      </div>

      {/* محتوای ابزار فعال */}
      <div>
        {activeTab === 'geometry' && <GeometryLab />}
        {activeTab === 'graph' && <FunctionGrapher />}
        {activeTab === 'visual' && <VisualMathTools />}
        {activeTab === 'solver' && <EquationSolver />}
        {activeTab === 'formulas' && <FormulaBank />}
        {activeTab === 'practice' && <QuickPracticeGenerator />}
      </div>
    </div>
  );
};

export default MathStudioPage;
