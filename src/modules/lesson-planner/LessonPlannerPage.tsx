import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  ImageDown,
  Plus,
  Save,
  Share2,
  Trash2,
  UserCheck,
  Users,
  XCircle,
  Send,
  Pencil,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  softDeleteModuleRecord,
  useModuleRecords,
} from '../../sdk/useModuleStore';
import { Card, JalaliDateBar, Modal, NoClassEmptyState } from '../../sdk/ui/Primitives';
import { formatJalaliFull, formatJalaliShort, toPersianDigits } from '../../sdk/jalali';
import { exportElementToPng, shareOrCopyText } from '../../sdk/export';

type HwStatus = 'done' | 'partial' | 'missing';
type HwScope = 'all' | 'specific';
type HwCategory = 'عمومی' | 'تقویتی' | 'پیشرفته' | 'جبران غیبت' | 'ویژه';

const SUBJECT_PRESETS = [
  'ریاضی',
  'فارسی',
  'علوم',
  'املا',
  'نگارش',
  'هدیه‌های آسمان',
  'مطالعات اجتماعی',
  'قرآن',
  'هنر',
  'زبان انگلیسی',
  'عمومی',
];

const HW_CATEGORIES: HwCategory[] = ['تقویتی', 'پیشرفته', 'جبران غیبت', 'ویژه', 'عمومی'];

export const LessonPlannerPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, selectedDateJalali, notify } = useApp();

  const [viewMode, setViewMode] = useState<'daily' | 'targeted'>('daily');
  const [activePeriodId, setActivePeriodId] = useState<string>('');

  // فرم ویرایش زنگ فعال
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [bookPages, setBookPages] = useState('');
  const [nextExam, setNextExam] = useState('');

  // مودال افزودن زنگ جدید
  const [addPeriodOpen, setAddPeriodOpen] = useState(false);
  const [newPeriodSubject, setNewPeriodSubject] = useState('ریاضی');

  // مودال افزودن تکلیف (عمومی یا اختصاصی)
  const [addHwOpen, setAddHwOpen] = useState(false);
  const [hwTitle, setHwTitle] = useState('');
  const [hwScope, setHwScope] = useState<HwScope>('all');
  const [hwTargetIds, setHwTargetIds] = useState<string[]>([]);
  const [hwCategory, setHwCategory] = useState<HwCategory>('تقویتی');
  const [hwPeriodIdForModal, setHwPeriodIdForModal] = useState<string>('');

  // کدام تکلیف چک‌لیستش باز است
  const [expandedHwId, setExpandedHwId] = useState<string | null>(null);

  const posterRef = useRef<HTMLDivElement | null>(null);

  const allModuleRecs = useModuleRecords('lesson-planner', activeClassId);

  // زنگ‌های روز انتخاب‌شده
  const dayPeriods = useMemo(
    () =>
      allModuleRecs
        .filter((r) => r.type === 'period-plan' && r.dateJalali === selectedDateJalali)
        .sort(
          (a, b) =>
            Number(a.payload.periodNumber ?? 1) - Number(b.payload.periodNumber ?? 1) ||
            a.createdAt - b.createdAt
        ),
    [allModuleRecs, selectedDateJalali]
  );

  // تکالیف روز انتخاب‌شده
  const dayAssignments = useMemo(
    () =>
      allModuleRecs.filter(
        (r) => r.type === 'hw-assignment' && r.dateJalali === selectedDateJalali
      ),
    [allModuleRecs, selectedDateJalali]
  );

  // همه تکالیف اختصاصی در کل روزها (برای تب پیگیری تکالیف ویژه)
  const allTargetedAssignments = useMemo(
    () =>
      allModuleRecs
        .filter((r) => r.type === 'hw-assignment' && r.payload.scope === 'specific')
        .sort((a, b) => b.createdAt - a.createdAt),
    [allModuleRecs]
  );

  // وضعیت انجام تکالیف (کلید: assignmentId:studentId)
  const checkMap = useMemo(() => {
    const map = new Map<string, HwStatus>();
    for (const r of allModuleRecs) {
      if (r.type === 'hw-check' && r.studentId) {
        const aid = String(r.payload.assignmentId ?? 'legacy');
        map.set(`${aid}:${r.studentId}`, (r.payload.status as HwStatus) || 'done');
      }
    }
    return map;
  }, [allModuleRecs]);

  const studentById = useMemo(() => {
    const m = new Map<string, (typeof activeStudents)[0]>();
    activeStudents.forEach((s) => m.set(s.id, s));
    return m;
  }, [activeStudents]);

  const currentPeriod =
    dayPeriods.find((p) => p.id === activePeriodId) ?? dayPeriods[0] ?? null;

  useEffect(() => {
    if (currentPeriod) {
      setSubject(String(currentPeriod.payload.subject ?? ''));
      setTopic(String(currentPeriod.payload.topic ?? ''));
      setBookPages(String(currentPeriod.payload.bookPages ?? ''));
      setNextExam(String(currentPeriod.payload.nextExam ?? ''));
    } else {
      setSubject(activeClass?.subject || 'عمومی');
      setTopic('');
      setBookPages('');
      setNextExam('');
    }
  }, [currentPeriod?.id, selectedDateJalali, activeClassId, activeClass?.subject]);

  // تکالیف مربوط به زنگ فعال (یا تکالیف بدون زنگ در همان روز)
  const periodAssignments = useMemo(() => {
    if (!currentPeriod) return dayAssignments;
    return dayAssignments.filter(
      (hw) => hw.payload.periodId === currentPeriod.id || !hw.payload.periodId
    );
  }, [dayAssignments, currentPeriod]);

  if (!activeClass) return <NoClassEmptyState />;

  const handleCreatePeriod = async (subj: string) => {
    const nextNum = dayPeriods.length + 1;
    const id = await saveModuleRecord({
      moduleId: 'lesson-planner',
      classId: activeClassId,
      dateJalali: selectedDateJalali,
      type: 'period-plan',
      payload: {
        periodNumber: nextNum,
        subject: subj.trim() || `زنگ ${toPersianDigits(nextNum)}`,
        topic: '',
        bookPages: '',
        nextExam: '',
      },
    });
    setActivePeriodId(id);
    setAddPeriodOpen(false);
    notify(`زنگ ${toPersianDigits(nextNum)} (${subj}) ایجاد شد.`, 'success');
  };

  const handleQuickCreate3Periods = async () => {
    const defaults = ['ریاضی', 'فارسی', 'علوم'];
    let firstId = '';
    for (let i = 0; i < defaults.length; i++) {
      const id = await saveModuleRecord({
        moduleId: 'lesson-planner',
        classId: activeClassId,
        dateJalali: selectedDateJalali,
        type: 'period-plan',
        payload: {
          periodNumber: dayPeriods.length + i + 1,
          subject: defaults[i],
          topic: '',
          bookPages: '',
          nextExam: '',
        },
      });
      if (i === 0) firstId = id;
    }
    setActivePeriodId(firstId);
    notify('سه زنگ پیش‌فرض (ریاضی، فارسی، علوم) برای امروز ساخته شد.', 'success');
  };

  const handleSavePeriod = async () => {
    if (!currentPeriod) {
      const id = await saveModuleRecord({
        moduleId: 'lesson-planner',
        classId: activeClassId,
        dateJalali: selectedDateJalali,
        type: 'period-plan',
        payload: {
          periodNumber: 1,
          subject: subject.trim() || activeClass.subject || 'عمومی',
          topic,
          bookPages,
          nextExam,
        },
      });
      setActivePeriodId(id);
    } else {
      await saveModuleRecord({
        ...currentPeriod,
        payload: {
          ...currentPeriod.payload,
          subject: subject.trim() || String(currentPeriod.payload.subject),
          topic,
          bookPages,
          nextExam,
        },
      });
    }
    notify('اطلاعات این زنگ ذخیره شد.', 'success');
  };

  const handleDeletePeriod = async (periodId: string) => {
    if (!confirm('این زنگ و طرح درس آن حذف شود؟')) return;
    await softDeleteModuleRecord(periodId);
    setActivePeriodId('');
    notify('زنگ حذف شد.', 'info');
  };

  const openAddHwModal = (scope: HwScope, periodId?: string) => {
    setHwTitle('');
    setHwScope(scope);
    setHwTargetIds([]);
    setHwCategory(scope === 'specific' ? 'تقویتی' : 'عمومی');
    setHwPeriodIdForModal(periodId ?? currentPeriod?.id ?? '');
    setAddHwOpen(true);
  };

  const toggleTargetStudent = (stuId: string) => {
    setHwTargetIds((prev) =>
      prev.includes(stuId) ? prev.filter((x) => x !== stuId) : [...prev, stuId]
    );
  };

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    if (hwScope === 'specific' && hwTargetIds.length === 0) {
      notify('لطفاً حداقل یک دانش‌آموز را برای تکلیف اختصاصی انتخاب کنید.', 'warn');
      return;
    }

    const periodObj = dayPeriods.find((p) => p.id === hwPeriodIdForModal);
    const subjName = periodObj
      ? String(periodObj.payload.subject)
      : subject || activeClass.subject || 'عمومی';

    const id = await saveModuleRecord({
      moduleId: 'lesson-planner',
      classId: activeClassId,
      dateJalali: selectedDateJalali,
      type: 'hw-assignment',
      payload: {
        periodId: periodObj?.id ?? '',
        subject: subjName,
        title: hwTitle.trim(),
        scope: hwScope,
        targetStudentIds: hwScope === 'specific' ? hwTargetIds : [],
        category: hwScope === 'all' ? 'عمومی' : hwCategory,
      },
    });
    setExpandedHwId(id);
    setAddHwOpen(false);
    notify(
      hwScope === 'specific'
        ? `تکلیف اختصاصی برای ${toPersianDigits(hwTargetIds.length)} دانش‌آموز ثبت شد.`
        : 'تکلیف جدید برای کل کلاس ثبت شد.',
      'success'
    );
  };

  const editHomeworkTitle = async (hwRec: (typeof allModuleRecs)[0]) => {
    const nextTitle = window.prompt('اصلاح شرح تکلیف', String(hwRec.payload.title ?? ''));
    if (nextTitle === null || !nextTitle.trim()) return;
    await saveModuleRecord({
      ...hwRec,
      payload: { ...hwRec.payload, title: nextTitle.trim() },
    });
    notify('شرح تکلیف اصلاح شد.', 'success');
  };

  const setStudentHwStatus = async (assignmentId: string, studentId: string, status: HwStatus) => {
    await saveModuleRecord({
      id: `hwchk_${assignmentId}_${studentId}`,
      moduleId: 'lesson-planner',
      classId: activeClassId,
      studentId,
      dateJalali: selectedDateJalali,
      type: 'hw-check',
      payload: { assignmentId, status },
    });
  };

  const shareIndividualHw = async (hwRec: (typeof allModuleRecs)[0]) => {
    const ids = (hwRec.payload.targetStudentIds as string[]) ?? [];
    const names = ids.map((id) => studentById.get(id)?.fullName).filter(Boolean);
    const subj = String(hwRec.payload.subject ?? '');
    const cat = String(hwRec.payload.category ?? 'ویژه');
    const text = [
      `🌿 سلام و احترام خدمت اولیای گرامی ${names.join('، ')}`,
      `📌 تکلیف اختصاصی (${cat}) — درس ${subj}`,
      `📅 تاریخ: ${formatJalaliFull(hwRec.dateJalali || selectedDateJalali)}`,
      `✍️ شرح تکلیف:\n${String(hwRec.payload.title)}`,
      `با تشکر از همراهی شما 🙏`,
    ].join('\n\n');

    const res = await shareOrCopyText(text, 'تکلیف اختصاصی دانش‌آموز');
    notify(
      res === 'shared' ? 'پیام تکلیف اختصاصی ارسال شد.' : 'متن پیام برای ولی در حافظه کپی شد.',
      'success'
    );
  };

  // ساخت متن کامل خلاصه کل زنگ‌های امروز (فقط تکالیف عمومی کلاس برای حفظ حریم خصوصی تکالیف اختصاصی)
  const handleShareDailyText = async () => {
    if (currentPeriod) await handleSavePeriod();

    const blocks: string[] = [
      `📚 گزارش روزانه کلاس — ${activeClass.name}`,
      `📅 ${formatJalaliFull(selectedDateJalali)}`,
    ];

    if (dayPeriods.length > 0) {
      dayPeriods.forEach((p, idx) => {
        const pNum = Number(p.payload.periodNumber ?? idx + 1);
        const pSubj = String(p.payload.subject ?? '');
        const pTopic = String(p.payload.topic ?? '');
        const pPages = String(p.payload.bookPages ?? '');
        const pExam = String(p.payload.nextExam ?? '');
        const pPublicHws = dayAssignments.filter(
          (hw) => hw.payload.periodId === p.id && hw.payload.scope !== 'specific'
        );

        const lines = [`🔹 زنگ ${toPersianDigits(pNum)} (${pSubj}):`];
        if (pTopic) lines.push(`   • تدریس: ${pTopic}${pPages ? ` (${pPages})` : ''}`);
        else if (pPages) lines.push(`   • صفحات کتاب: ${pPages}`);
        if (pPublicHws.length > 0) {
          lines.push(
            `   ✍️ تکلیف:\n${pPublicHws.map((h) => `      - ${String(h.payload.title)}`).join('\n')}`
          );
        }
        if (pExam) lines.push(`   📌 آزمون/پرسش: ${pExam}`);
        blocks.push(lines.join('\n'));
      });
    } else if (topic || bookPages) {
      blocks.push(`🔹 مبحث: ${topic}\n📖 صفحات: ${bookPages}`);
    }

    const unlinkedPublicHws = dayAssignments.filter(
      (hw) => !hw.payload.periodId && hw.payload.scope !== 'specific'
    );
    if (unlinkedPublicHws.length > 0) {
      blocks.push(
        `✍️ تکالیف عمومی:\n${unlinkedPublicHws.map((h) => `• ${String(h.payload.title)}`).join('\n')}`
      );
    }

    const res = await shareOrCopyText(blocks.join('\n\n'), `خلاصه روز ${activeClass.name}`);
    notify(
      res === 'shared'
        ? 'گزارش کامل روز ارسال شد.'
        : 'گزارش کامل همه زنگ‌های امروز کپی شد؛ آماده ارسال در شاد/ایتا/تلگرام!',
      'success'
    );
  };

  const handleExportPoster = async () => {
    if (!posterRef.current) return;
    if (currentPeriod) await handleSavePeriod();
    const res = await exportElementToPng(
      posterRef.current,
      `گزارش-روزانه-${selectedDateJalali.replace(/\//g, '-')}.png`,
      true
    );
    notify(
      res === 'shared' ? 'پوستر کل روز به اشتراک گذاشته شد.' : 'پوستر کل روز ذخیره شد.',
      'success'
    );
  };

  const renderHomeworkCard = (hw: (typeof allModuleRecs)[0], showDate = false) => {
    const isSpecific = hw.payload.scope === 'specific';
    const targetIds = (hw.payload.targetStudentIds as string[]) ?? [];
    const assignedStudents = isSpecific
      ? activeStudents.filter((s) => targetIds.includes(s.id))
      : activeStudents;
    const doneCount = assignedStudents.filter(
      (s) => checkMap.get(`${hw.id}:${s.id}`) === 'done'
    ).length;
    const expanded = expandedHwId === hw.id;

    return (
      <div
        key={hw.id}
        className={`rounded-2xl border p-3.5 transition ${
          isSpecific
            ? 'border-violet-200 bg-violet-50/40 dark:border-violet-900/70 dark:bg-violet-950/20'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="rounded-md bg-blue-100 px-2 py-0.5 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {String(hw.payload.subject ?? 'عمومی')}
              </span>
              {isSpecific ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-violet-600 px-2 py-0.5 text-white">
                  <UserCheck className="h-3 w-3" />
                  اختصاصی ({String(hw.payload.category ?? 'ویژه')})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Users className="h-3 w-3" />
                  کل کلاس
                </span>
              )}
              {showDate && hw.dateJalali && (
                <span className="text-slate-400">{formatJalaliShort(hw.dateJalali)}</span>
              )}
            </div>

            <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
              {String(hw.payload.title)}
            </div>

            {isSpecific && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {assignedStudents.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-violet-700 shadow-sm dark:bg-slate-900 dark:text-violet-300"
                  >
                    {s.fullName}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isSpecific && (
              <button
                type="button"
                onClick={() => shareIndividualHw(hw)}
                className="flex items-center gap-1 rounded-xl bg-violet-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-violet-700"
                title="ارسال پیام تکلیف اختصاصی به ولی"
              >
                <Send className="h-3.5 w-3.5" />
                ارسال به ولی
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpandedHwId(expanded ? null : hw.id)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
            >
              بررسی تحویل ({toPersianDigits(doneCount)}/{toPersianDigits(assignedStudents.length)})
            </button>
            <button
              type="button"
              onClick={() => editHomeworkTitle(hw)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
              title="ویرایش شرح تکلیف"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => softDeleteModuleRecord(hw.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              title="حذف تکلیف"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* چک‌لیست تحویل همین تکلیف */}
        {expanded && assignedStudents.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-1.5 border-t border-slate-200/70 pt-3 dark:border-slate-800 sm:grid-cols-2">
            {assignedStudents.map((stu) => {
              const st = checkMap.get(`${hw.id}:${stu.id}`);
              return (
                <div
                  key={stu.id}
                  className="flex items-center justify-between rounded-xl bg-white/90 px-3 py-2 dark:bg-slate-900/80"
                >
                  <span className="truncate text-xs font-bold">{stu.fullName}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setStudentHwStatus(hw.id, stu.id, 'done')}
                      className={`rounded-lg p-1.5 ${
                        st === 'done'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                      title="کامل انجام داد"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentHwStatus(hw.id, stu.id, 'partial')}
                      className={`rounded-lg p-1.5 ${
                        st === 'partial'
                          ? 'bg-amber-500 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                      title="ناقص"
                    >
                      <AlertCircle className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentHwStatus(hw.id, stu.id, 'missing')}
                      className={`rounded-lg p-1.5 ${
                        st === 'missing'
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                      title="انجام نداد"
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <ClipboardList className="h-5 w-5 text-indigo-600" />
            طرح درس چندزنگه و تکالیف اختصاصی
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ثبت چند زنگ در یک روز (مناسب ابتدایی و متوسطه) + تکلیف برای کل کلاس یا دانش‌آموزان خاص
          </p>
        </div>
        <JalaliDateBar />
      </div>

      {/* سوییچر بین نمای روزانه و مدیریت کل تکالیف اختصاصی */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
              viewMode === 'daily'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            زنگ‌ها و تکالیف امروز
          </button>
          <button
            type="button"
            onClick={() => setViewMode('targeted')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              viewMode === 'targeted'
                ? 'bg-violet-600 text-white'
                : 'border border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            تکالیف اختصاصی ({toPersianDigits(allTargetedAssignments.length)})
          </button>
        </div>

        <button
          type="button"
          onClick={() => openAddHwModal('specific')}
          className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-700"
        >
          <Plus className="h-4 w-4" />
          تکلیف اختصاصی برای دانش‌آموز خاص
        </button>
      </div>

      {viewMode === 'targeted' ? (
        <div className="space-y-3">
          {allTargetedAssignments.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">
              هنوز تکلیف اختصاصی برای دانش‌آموز خاصی ثبت نکرده‌اید. روی دکمه بنفش بالا بزنید تا برای یک یا چند دانش‌آموز تکلیف تقویتی، جبرانی یا پیشرفته تعریف کنید.
            </Card>
          ) : (
            allTargetedAssignments.map((hw) => renderHomeworkCard(hw, true))
          )}
        </div>
      ) : (
        <>
          {/* نوار زنگ‌های امروز (چند زنگ در یک روز) */}
          <Card className="space-y-3 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                <BookOpen className="h-4 w-4 text-indigo-600" />
                زنگ‌های ثبت‌شده در {formatJalaliShort(selectedDateJalali)}:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {dayPeriods.length === 0 && (
                  <button
                    type="button"
                    onClick={handleQuickCreate3Periods}
                    className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300"
                  >
                    ساخت سریع ۳ زنگ ابتدایی (ریاضی، فارسی، علوم)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAddPeriodOpen(true)}
                  className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  افزودن زنگ جدید
                </button>
              </div>
            </div>

            {dayPeriods.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {dayPeriods.map((p, idx) => {
                  const active = p.id === currentPeriod?.id;
                  const pHwCount = dayAssignments.filter((h) => h.payload.periodId === p.id).length;
                  return (
                    <div
                      key={p.id}
                      className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <button type="button" onClick={() => setActivePeriodId(p.id)}>
                        زنگ {toPersianDigits(Number(p.payload.periodNumber ?? idx + 1))} —{' '}
                        {String(p.payload.subject)}
                        {pHwCount > 0 && (
                          <span className="mr-1.5 rounded-md bg-white/20 px-1.5 py-0.5 text-[10px]">
                            {toPersianDigits(pHwCount)} تکلیف
                          </span>
                        )}
                      </button>
                      {active && (
                        <button
                          type="button"
                          onClick={() => handleDeletePeriod(p.id)}
                          className="rounded p-0.5 hover:bg-white/20"
                          title="حذف این زنگ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* ستون راست: فرم زنگ + تکالیف همین زنگ */}
            <div className="space-y-4 lg:col-span-7">
              <Card className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold">نام درس این زنگ</label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="مثلاً: ریاضی، فارسی، علوم..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">صفحات کتاب / جزوه</label>
                    <input
                      type="text"
                      value={bookPages}
                      onChange={(e) => setBookPages(e.target.value)}
                      placeholder="مثلاً: صفحه ۲۴ تا ۲۸"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">مبحث تدریس‌شده در این زنگ</label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="مثلاً: جمع و تفریق کسرهای هم‌مخرج و حل تمرین"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">یادآور آزمون یا پرسش (اختیاری)</label>
                  <input
                    type="text"
                    value={nextExam}
                    onChange={(e) => setNextExam(e.target.value)}
                    placeholder="مثلاً: دوشنبه املای تقریری از درس چهارم"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSavePeriod}
                    className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    <Save className="h-4 w-4" />
                    ذخیره این زنگ
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddHwModal('all', currentPeriod?.id)}
                    className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    <Plus className="h-4 w-4" />
                    تکلیف برای کل کلاس
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddHwModal('specific', currentPeriod?.id)}
                    className="flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700 hover:bg-violet-100 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300"
                  >
                    <UserCheck className="h-4 w-4" />
                    تکلیف اختصاصی
                  </button>
                </div>
              </Card>

              {/* لیست تکالیف این زنگ */}
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold text-slate-500">
                  تکالیف ثبت‌شده ({toPersianDigits(periodAssignments.length)} مورد):
                </div>
                {periodAssignments.length === 0 ? (
                  <Card className="py-6 text-center text-xs text-slate-500">
                    برای این زنگ هنوز تکلیفی ثبت نشده است. می‌توانید تکلیف عمومی (برای کل کلاس) یا تکلیف اختصاصی (فقط برای ۱ یا چند دانش‌آموز) اضافه کنید.
                  </Card>
                ) : (
                  periodAssignments.map((hw) => renderHomeworkCard(hw, false))
                )}
              </div>
            </div>

            {/* ستون چپ: پوستر تجمیعی کل زنگ‌های امروز */}
            <div className="space-y-3 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500">
                  پوستر تجمیعی کل زنگ‌های امروز (آماده گروه اولیا):
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleShareDailyText}
                    className="flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300"
                  >
                    <Share2 className="h-3.5 w-3.5" /> متن
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPoster}
                    className="flex items-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                  >
                    <ImageDown className="h-3.5 w-3.5" /> پوستر PNG
                  </button>
                </div>
              </div>

              <div
                ref={posterRef}
                className="rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-teal-600 p-5 text-white shadow-lg"
              >
                <div className="mb-4 flex items-center justify-between border-b border-white/20 pb-3">
                  <div>
                    <div className="text-[11px] opacity-85">گزارش و تکالیف روزانه</div>
                    <div className="text-base font-black">{activeClass.name}</div>
                  </div>
                  <div className="rounded-xl bg-white/15 px-2.5 py-1 text-[11px] font-bold">
                    {formatJalaliFull(selectedDateJalali)}
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  {dayPeriods.length === 0 ? (
                    <div className="rounded-2xl bg-white/10 p-3 text-center opacity-85">
                      با ذخیره هر زنگ، خلاصه تمام زنگ‌های امروز به‌صورت خودکار اینجا چیده می‌شود.
                    </div>
                  ) : (
                    dayPeriods.map((p, idx) => {
                      const pPublicHws = dayAssignments.filter(
                        (h) => h.payload.periodId === p.id && h.payload.scope !== 'specific'
                      );
                      return (
                        <div key={p.id} className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
                          <div className="mb-1 flex items-center justify-between">
                            <span className="font-black text-amber-200">
                              زنگ {toPersianDigits(Number(p.payload.periodNumber ?? idx + 1))} •{' '}
                              {String(p.payload.subject)}
                            </span>
                            {Boolean(p.payload.bookPages) && (
                              <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px]">
                                {String(p.payload.bookPages)}
                              </span>
                            )}
                          </div>
                          {Boolean(p.payload.topic) && (
                            <div className="font-semibold">{String(p.payload.topic)}</div>
                          )}
                          {pPublicHws.length > 0 && (
                            <ul className="mt-1.5 space-y-1 border-t border-white/15 pt-1.5 text-emerald-100">
                              {pPublicHws.map((h) => (
                                <li key={h.id}>✍️ {String(h.payload.title)}</li>
                              ))}
                            </ul>
                          )}
                          {Boolean(p.payload.nextExam) && (
                            <div className="mt-1.5 rounded-lg bg-amber-400/20 px-2 py-1 font-bold text-amber-100">
                              📌 {String(p.payload.nextExam)}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between text-[10px] opacity-70">
                  <span>تکالیف اختصاصی افراد در پوستر عمومی نمایش داده نمی‌شوند</span>
                  <span className="font-bold">معلم‌یار</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* مودال افزودن زنگ جدید */}
      <Modal
        open={addPeriodOpen}
        onClose={() => setAddPeriodOpen(false)}
        title={`افزودن زنگ ${toPersianDigits(dayPeriods.length + 1)} برای امروز`}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-bold">انتخاب سریع درس:</label>
            <div className="flex flex-wrap gap-1.5">
              {SUBJECT_PRESETS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNewPeriodSubject(s)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                    newPeriodSubject === s
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">یا عنوان دلخواه درس:</label>
            <input
              type="text"
              value={newPeriodSubject}
              onChange={(e) => setNewPeriodSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddPeriodOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => handleCreatePeriod(newPeriodSubject)}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              ایجاد زنگ
            </button>
          </div>
        </div>
      </Modal>

      {/* مودال تعریف تکلیف (عمومی یا اختصاصی) */}
      <Modal
        open={addHwOpen}
        onClose={() => setAddHwOpen(false)}
        title={hwScope === 'specific' ? 'ثبت تکلیف اختصاصی برای دانش‌آموزان خاص' : 'ثبت تکلیف کلاسی'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateHomework} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setHwScope('all')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold ${
                hwScope === 'all'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Users className="h-4 w-4" /> برای کل کلاس
            </button>
            <button
              type="button"
              onClick={() => setHwScope('specific')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold ${
                hwScope === 'specific'
                  ? 'border-violet-600 bg-violet-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <UserCheck className="h-4 w-4" /> دانش‌آموزان خاص (اختصاصی)
            </button>
          </div>

          {dayPeriods.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-bold">مربوط به کدام زنگ امروز؟</label>
              <select
                value={hwPeriodIdForModal}
                onChange={(e) => setHwPeriodIdForModal(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">کلی (بدون زنگ مشخص)</option>
                {dayPeriods.map((p, idx) => (
                  <option key={p.id} value={p.id}>
                    زنگ {toPersianDigits(Number(p.payload.periodNumber ?? idx + 1))} —{' '}
                    {String(p.payload.subject)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold">شرح تکلیف</label>
            <textarea
              rows={3}
              required
              autoFocus
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder="مثلاً: رونویسی از پاراگراف دوم درس ۳ با خط خوانا، یا حل ۵ تمرین جبرانی ضرب..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {hwScope === 'specific' && (
            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-bold">نوع تکلیف اختصاصی:</label>
                <div className="flex flex-wrap gap-1.5">
                  {HW_CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setHwCategory(c)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        hwCategory === c
                          ? 'bg-violet-600 text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold">
                  انتخاب دانش‌آموز(ان) ({toPersianDigits(hwTargetIds.length)} نفر انتخاب شده):
                </label>
                <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5 dark:border-slate-700">
                  {activeStudents.map((stu) => {
                    const picked = hwTargetIds.includes(stu.id);
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => toggleTargetStudent(stu.id)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          picked
                            ? 'bg-violet-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {picked ? '✓ ' : ''}
                        {stu.fullName}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAddHwOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600"
            >
              انصراف
            </button>
            <button
              type="submit"
              className={`rounded-xl px-5 py-2 text-xs font-bold text-white ${
                hwScope === 'specific'
                  ? 'bg-violet-600 hover:bg-violet-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              ثبت تکلیف
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default LessonPlannerPage;
