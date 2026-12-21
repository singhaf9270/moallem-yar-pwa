import React from 'react';
import { ChevronLeft, ChevronRight, Calendar, X, Users } from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import { addJalaliDays, formatJalaliFull, todayJalali } from '../jalali';
import { seedDemoClass } from '../../core/db/database';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}
  >
    {children}
  </div>
);

export const PrivacyValue: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const { privacyShield } = useApp();
  return (
    <span
      className={`transition-all duration-200 ${
        privacyShield ? 'select-none blur-sm opacity-60' : ''
      } ${className}`}
    >
      {children}
    </span>
  );
};

export const JalaliDateBar: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { selectedDateJalali, setSelectedDateJalali } = useApp();
  const isToday = selectedDateJalali === todayJalali();

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <button
        type="button"
        onClick={() => setSelectedDateJalali(addJalaliDays(selectedDateJalali, -1))}
        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        title="روز قبل"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
        <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        <span>{formatJalaliFull(selectedDateJalali)}</span>
        {!isToday && (
          <button
            type="button"
            onClick={() => setSelectedDateJalali(todayJalali())}
            className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
          >
            امروز
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => setSelectedDateJalali(addJalaliDays(selectedDateJalali, 1))}
        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        title="روز بعد"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, children, maxWidth = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const NoClassEmptyState: React.FC = () => {
  const { navigate, setActiveClassId, notify } = useApp();

  const handleLoadDemo = async () => {
    const id = await seedDemoClass();
    setActiveClassId(id);
    notify('کلاس نمونه با ۱۰ دانش‌آموز، نمره و حضوروغیاب ساخته شد.', 'success');
  };

  return (
    <Card className="mx-auto my-8 max-w-md text-center">
      <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
        <Users className="h-7 w-7" />
      </div>
      <h3 className="mb-1 text-base font-bold">هنوز کلاسی تعریف نشده است</h3>
      <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
        برای استفاده از این ابزار ابتدا یک کلاس جدید بسازید یا با یک کلیک کلاس نمونه را بارگذاری کنید تا امکانات برنامه را امتحان کنید.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={() => navigate('/classes')}
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          ساخت کلاس جدید
        </button>
        <button
          type="button"
          onClick={handleLoadDemo}
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          بارگذاری کلاس نمونه
        </button>
      </div>
    </Card>
  );
};
