import React, { useRef } from 'react';
import { Eye, EyeOff, ImageDown, MonitorPlay } from 'lucide-react';
import { toPng } from 'html-to-image';
import { exportElementToPng } from '../../../sdk/export';
import { broadcastToPresenter } from '../../../core/presenter/presenterChannel';
import { useApp } from '../../../core/context/AppContext';

interface MathStageProps {
  title: string;
  filename?: string;
  hideAnswer?: boolean;
  onToggleHideAnswer?: () => void;
  toolbarExtra?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * بوم استاندارد اشتراکی برای تمام زیرماژول‌های ریاضی:
 * هر زیرماژول جدید کافی است خروجی بصری خود را داخل MathStage بگذارد تا
 * به‌طور خودکار دکمه «ارسال به تخته ارائه»، «ذخیره PNG» و «مخفی کردن پاسخ» را داشته باشد.
 */
export const MathStage: React.FC<MathStageProps> = ({
  title,
  filename = 'math-stage.png',
  hideAnswer,
  onToggleHideAnswer,
  toolbarExtra,
  children,
}) => {
  const { activeClass, notify } = useApp();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handleBroadcast = async () => {
    if (!stageRef.current) return;
    try {
      const dataUrl = await toPng(stageRef.current, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      broadcastToPresenter({
        kind: 'whiteboard',
        className: activeClass?.name,
        title,
        data: { imageDataUrl: dataUrl },
      });
      notify(`«${title}» روی پنجره ارائه پخش شد.`, 'success');
    } catch {
      notify('خطا در ارسال تصویر به پنجره ارائه.', 'error');
    }
  };

  const handleExport = async () => {
    if (!stageRef.current) return;
    await exportElementToPng(stageRef.current, filename, false);
    notify('تصویر با کیفیت ذخیره شد.', 'success');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">{toolbarExtra}</div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleHideAnswer && (
            <button
              type="button"
              onClick={onToggleHideAnswer}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                hideAnswer
                  ? 'bg-amber-500 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {hideAnswer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {hideAnswer ? 'پاسخ مخفی' : 'مخفی کردن پاسخ'}
            </button>
          )}
          <button
            type="button"
            onClick={handleBroadcast}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <MonitorPlay className="h-3.5 w-3.5" />
            تخته ارائه
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="rounded-xl border border-slate-200 bg-white p-1.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            title="ذخیره تصویر PNG"
          >
            <ImageDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm"
      >
        {children}
      </div>
    </div>
  );
};
