import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Download,
  Plus,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  Pencil,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  softDeleteModuleRecord,
  useModuleRecords,
} from '../../sdk/useModuleStore';
import {
  Card,
  Modal,
  NoClassEmptyState,
  PrivacyValue,
} from '../../sdk/ui/Primitives';
import { toEnglishDigits, toPersianDigits } from '../../sdk/jalali';
import { exportToExcel } from '../../sdk/export';

export const DESCRIPTIVE_LEVELS = [
  'خیلی خوب',
  'خوب',
  'قابل قبول',
  'نیاز به تلاش',
] as const;

export const GradebookPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, notify, privacyShield, selectedDateJalali } = useApp();
  const [addColOpen, setAddColOpen] = useState(false);
  const [colTitle, setColTitle] = useState('');
  const [colWeight, setColWeight] = useState('1');
  const [colMax, setColMax] = useState('20');
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [selectedColId, setSelectedColId] = useState<string>('');
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const allRecords = useModuleRecords('gradebook', activeClassId);

  const columns = useMemo(
    () => allRecords.filter((r) => r.type === 'column'),
    [allRecords]
  );

  const scores = useMemo(
    () => allRecords.filter((r) => r.type === 'score' && r.dateJalali === selectedDateJalali),
    [allRecords, selectedDateJalali]
  );

  const bonusRecords = useMemo(
    () => allRecords.filter((r) => r.type === 'bonus' && r.dateJalali === selectedDateJalali),
    [allRecords, selectedDateJalali]
  );

  const activeColId =
    columns.some((c) => c.id === selectedColId) ? selectedColId : columns[0]?.id ?? '';
  const activeCol = columns.find((c) => c.id === activeColId);

  const scoreMap = useMemo(() => {
    const map = new Map<string, { id: string; numericValue?: number; descriptiveValue?: string }>();
    for (const s of scores) {
      if (s.studentId && s.payload.columnId) {
        map.set(`${s.studentId}:${String(s.payload.columnId)}`, {
          id: s.id,
          numericValue:
            typeof s.payload.numericValue === 'number' ? s.payload.numericValue : undefined,
          descriptiveValue:
            typeof s.payload.descriptiveValue === 'string' ? s.payload.descriptiveValue : undefined,
        });
      }
    }
    return map;
  }, [scores]);

  const bonusMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of bonusRecords) {
      if (b.studentId) {
        const delta = Number(b.payload.delta ?? 0);
        map.set(b.studentId, (map.get(b.studentId) ?? 0) + delta);
      }
    }
    return map;
  }, [bonusRecords]);

  if (!activeClass) return <NoClassEmptyState />;

  const isDescriptive = activeClass.gradingMode === 'descriptive';

  const openEditColumn = (col: (typeof columns)[number]) => {
    setEditingColId(col.id);
    setColTitle(String(col.payload.title ?? ''));
    setColWeight(String(col.payload.weight ?? 1));
    setColMax(String(col.payload.maxScore ?? 20));
    setAddColOpen(true);
  };

  const closeColumnModal = () => {
    setAddColOpen(false);
    setEditingColId(null);
    setColTitle('');
    setColWeight('1');
    setColMax('20');
  };

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colTitle.trim()) return;
    const id = await saveModuleRecord({
      ...(editingColId ? { id: editingColId } : {}),
      moduleId: 'gradebook',
      classId: activeClassId,
      dateJalali: selectedDateJalali,
      type: 'column',
      payload: {
        title: colTitle.trim(),
        weight: Math.max(0.5, Number(toEnglishDigits(colWeight)) || 1),
        maxScore: Math.max(1, Number(toEnglishDigits(colMax)) || 20),
      },
    });
    setSelectedColId(id);
    closeColumnModal();
    notify(editingColId ? 'مشخصات ستون ارزشیابی اصلاح شد.' : 'ستون ارزشیابی جدید ساخته شد.', 'success');
  };

  const handleDeleteColumn = async (colId: string) => {
    if (!confirm('این ستون نمره حذف شود؟')) return;
    await softDeleteModuleRecord(colId);
    notify('ستون حذف شد.', 'info');
  };

  const handleSaveScore = async (
    studentId: string,
    columnId: string,
    val: { numericValue?: number; descriptiveValue?: string }
  ) => {
    const existing = scores.find((record) => record.studentId === studentId && record.payload.columnId === columnId && record.dateJalali === selectedDateJalali);
    await saveModuleRecord({
      id: existing?.id ?? `grd_${activeClassId}_${columnId}_${studentId}_${selectedDateJalali.replaceAll('/', '-')}`,
      moduleId: 'gradebook',
      classId: activeClassId,
      studentId,
      dateJalali: todayJalali(),
      type: 'score',
      payload: {
        columnId,
        ...val,
      },
    });
  };

  const handleBonus = async (studentId: string, delta: 1 | -1) => {
    await saveModuleRecord({
      moduleId: 'gradebook',
      classId: activeClassId,
      studentId,
      dateJalali: todayJalali(),
      type: 'bonus',
      payload: { delta },
    });
  };

  const calcStudentAverage = (studentId: string): number | null => {
    let sum = 0;
    let totalWeight = 0;
    for (const col of columns) {
      const entry = scoreMap.get(`${studentId}:${col.id}`);
      if (entry && typeof entry.numericValue === 'number' && !isNaN(entry.numericValue)) {
        const w = Number(col.payload.weight ?? 1);
        const max = Number(col.payload.maxScore ?? 20);
        const normalized20 = (entry.numericValue / max) * 20;
        sum += normalized20 * w;
        totalWeight += w;
      }
    }
    if (totalWeight === 0) return null;
    return Number((sum / totalWeight).toFixed(2));
  };

  const handleExportExcel = () => {
    const rows = activeStudents.map((stu, i) => {
      const row: Record<string, string | number> = {
        ردیف: i + 1,
        'نام دانش‌آموز': stu.fullName,
      };
      for (const col of columns) {
        const entry = scoreMap.get(`${stu.id}:${col.id}`);
        const title = String(col.payload.title);
        row[title] = isDescriptive
          ? entry?.descriptiveValue ?? '—'
          : entry?.numericValue ?? '';
      }
      row['مثبت/منفی کلاسی'] = bonusMap.get(stu.id) ?? 0;
      if (!isDescriptive) {
        const avg = calcStudentAverage(stu.id);
        row['میانگین از ۲۰'] = avg ?? '';
      }
      return row;
    });
    exportToExcel([{ name: 'دفتر نمره', rows }], `دفتر-نمره-${activeClass.name}`);
    notify('فایل اکسل دفتر نمره دانلود شد.', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <BookOpenCheck className="h-5 w-5 text-blue-600" />
            دفتر نمره ({isDescriptive ? 'توصیفی' : 'عددی'})
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            برای ورود سریع در لپ‌تاپ پس از تایپ هر نمره کلید Enter را بزنید تا به نفر بعدی برود.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => { setEditingColId(null); setColTitle(''); setColWeight('1'); setColMax('20'); setAddColOpen(true); }}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            ستون نمره جدید
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            خروجی اکسل
          </button>
        </div>
      </div>

      {/* تب‌های ستون‌های ارزشیابی */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {columns.length === 0 ? (
          <Card className="w-full py-6 text-center text-sm text-slate-500">
            هنوز ستون ارزشیابی نساخته‌اید. روی «ستون نمره جدید» کلیک کنید (مثلاً: پرسش کلاسی، میان‌ترم، فعالیت).
          </Card>
        ) : (
          columns.map((col) => {
            const active = col.id === activeColId;
            return (
              <div
                key={col.id}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <button type="button" onClick={() => setSelectedColId(col.id)}>
                  {String(col.payload.title)}
                  {!isDescriptive && (
                    <span className="mr-1 opacity-75">
                      (از {toPersianDigits(Number(col.payload.maxScore ?? 20))})
                    </span>
                  )}
                </button>
                {active && (
                  <button
                    type="button"
                    onClick={() => handleDeleteColumn(col.id)}
                    className="rounded-md p-0.5 hover:bg-white/20"
                    title="حذف این ستون"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* جدول ورود نمره */}
      {activeCol && activeStudents.length > 0 && (
        <Card className="overflow-hidden p-0">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activeStudents.map((stu, idx) => {
              const entry = scoreMap.get(`${stu.id}:${activeCol.id}`);
              const bonus = bonusMap.get(stu.id) ?? 0;
              const avg = !isDescriptive ? calcStudentAverage(stu.id) : null;

              return (
                <div
                  key={stu.id}
                  className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {toPersianDigits(stu.seatCode || idx + 1)}
                    </span>
                    <div>
                      <div className="text-sm font-bold">{stu.fullName}</div>
                      {!isDescriptive && avg !== null && (
                        <div className="text-[11px] text-slate-500">
                          میانگین کل:{' '}
                          <PrivacyValue className="font-bold text-blue-600 dark:text-blue-400">
                            {toPersianDigits(avg)}
                          </PrivacyValue>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* امتیاز مثبت/منفی سریع سر کلاس */}
                    <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-1.5 py-1 dark:border-slate-800 dark:bg-slate-800/70">
                      <button
                        type="button"
                        onClick={() => handleBonus(stu.id, 1)}
                        className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-950"
                        title="مثبت کلاسی"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <PrivacyValue
                        className={`min-w-[24px] text-center text-xs font-extrabold ${
                          bonus > 0
                            ? 'text-emerald-600'
                            : bonus < 0
                            ? 'text-rose-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {bonus > 0 ? `+${toPersianDigits(bonus)}` : toPersianDigits(bonus)}
                      </PrivacyValue>
                      <button
                        type="button"
                        onClick={() => handleBonus(stu.id, -1)}
                        className="rounded-lg p-1 text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950"
                        title="منفی کلاسی"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* ورودی نمره */}
                    {isDescriptive ? (
                      <div className="flex flex-wrap gap-1">
                        {DESCRIPTIVE_LEVELS.map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() =>
                              handleSaveScore(stu.id, activeCol.id, { descriptiveValue: lvl })
                            }
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${
                              entry?.descriptiveValue === lvl
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <input
                        ref={(el) => {
                          inputRefs.current[stu.id] = el;
                        }}
                        type="text"
                        inputMode="decimal"
                        defaultValue={
                          entry?.numericValue !== undefined ? String(entry.numericValue) : ''
                        }
                        key={`${stu.id}-${activeCol.id}-${entry?.numericValue ?? 'empty'}`}
                        aria-label={`ویرایش نمره ${stu.fullName} در ${String(activeCol.payload.title)}`}
                        title="برای اصلاح نمره، مقدار را تغییر دهید و از کادر خارج شوید"
                        placeholder={`۰ تا ${toPersianDigits(Number(activeCol.payload.maxScore ?? 20))}`}
                        className={`w-24 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-center text-sm font-bold outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 ${
                          privacyShield ? 'blur-sm' : ''
                        }`}
                        onBlur={(e) => {
                          const raw = toEnglishDigits(e.target.value.trim()).replace('٫', '.');
                          if (raw === '') return;
                          const num = Number(raw);
                          const max = Number(activeCol.payload.maxScore ?? 20);
                          if (!isNaN(num) && num >= 0 && num <= max) {
                            handleSaveScore(stu.id, activeCol.id, { numericValue: num });
                          } else {
                            notify(`نمره باید بین ۰ تا ${toPersianDigits(max)} باشد.`, 'warn');
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.currentTarget.blur();
                            const nextStu = activeStudents[idx + 1];
                            if (nextStu) {
                              setTimeout(() => inputRefs.current[nextStu.id]?.focus(), 30);
                            }
                          }
                        }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* مودال افزودن ستون نمره */}
      <Modal
        open={addColOpen}
        onClose={() => setAddColOpen(false)}
        title={editingColId ? 'ویرایش ستون ارزشیابی' : 'ساخت ستون ارزشیابی جدید'}
      >
        <form onSubmit={handleAddColumn} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold">عنوان ارزشیابی</label>
            <input
              type="text"
              required
              autoFocus
              value={colTitle}
              onChange={(e) => setColTitle(e.target.value)}
              placeholder="مثلاً: امتحان میان‌ترم مهرماه"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          {!isDescriptive && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold">سقف نمره</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={colMax}
                  onChange={(e) => setColMax(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">ضریب در میانگین</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={colWeight}
                  onChange={(e) => setColWeight(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeColumnModal}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              {editingColId ? 'ذخیره تغییرات' : 'ایجاد ستون'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default GradebookPage;
