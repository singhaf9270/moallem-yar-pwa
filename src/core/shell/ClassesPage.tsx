import React, { Suspense, useState } from 'react';
import {
  Plus,
  Trash2,
  UserPlus,
  Users,
  Sparkles,
  Phone,
  FileText,
  Edit3,
  User,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { db, generateId, incrementChangeCounter, seedDemoClass } from '../db/database';
import type { GradingMode, Student } from '../types/core';
import { MODULES } from '../../registry';
import { Card, Modal, PrivacyValue } from '../../sdk/ui/Primitives';
import { JALALI_MONTHS, jalaliToGregorian, todayJalali, toPersianDigits } from '../../sdk/jalali';
import { eventBus } from '../event-bus/eventBus';
import {
  decryptNationalId,
  encryptNationalId,
  isVaultConfigured,
  isVaultUnlocked,
  lockVault,
  resetVaultAndClearNationalIds,
  setupVaultPassword,
  unlockVault,
} from '../security/cryptoService';

const CLASS_COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#e11d48', '#d97706', '#059669'];

const normalizeDigits = (value: string) =>
  value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

const getJalaliMonthDayCount = (year: number, month: number): number => {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  const [startYear, startMonth, startDay] = jalaliToGregorian(year, 1, 1);
  const [nextYear, nextMonth, nextDay] = jalaliToGregorian(year + 1, 1, 1);
  const yearLength =
    (Date.UTC(nextYear, nextMonth - 1, nextDay) - Date.UTC(startYear, startMonth - 1, startDay)) /
    86400000;
  return yearLength === 366 ? 30 : 29;
};

const parseBirthDate = (value?: string) => {
  const parts = normalizeDigits(value ?? '').split(/[/-]/);
  return {
    year: /^\d{4}$/.test(parts[0] ?? '') ? parts[0] : '',
    month: /^\d{1,2}$/.test(parts[1] ?? '') ? String(Number(parts[1])) : '',
    day: /^\\d{1,2}$/.test(parts[2] ?? '') ? String(Number(parts[2])) : '',
  };
};

const padBirthDatePart = (value: string) => value.padStart(2, '0');

export const ClassesPage: React.FC = () => {
  const {
    classes,
    activeClass,
    activeClassId,
    activeStudents,
    setActiveClassId,
    enabledModuleIds,
    notify,
  } = useApp();

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [clsName, setClsName] = useState('');
  const [clsGrade, setClsGrade] = useState('');
  const [clsSubject, setClsSubject] = useState('');
  const [clsMode, setClsMode] = useState<GradingMode>('numeric');
  const [clsSchedule, setClsSchedule] = useState('');
  const [clsVirtualUrl, setClsVirtualUrl] = useState('');
  const [clsColor, setClsColor] = useState(CLASS_COLORS[0]);

  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [profileTab, setProfileTab] = useState<string>('info');
  const [editStudentName, setEditStudentName] = useState('');
  const [editSeatCode, setEditSeatCode] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editFatherName, setEditFatherName] = useState('');
  const [editNationalId, setEditNationalId] = useState('');
  const [showNationalId, setShowNationalId] = useState(false);
  const [birthYear, setBirthYear] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // وضعیت گاوصندوق رمزنگاری کد ملی
  const [vaultConfigured, setVaultConfigured] = useState(false);
  const [vaultUnlocked, setVaultUnlocked] = useState(isVaultUnlocked());
  const [vaultModalMode, setVaultModalMode] = useState<'setup' | 'unlock' | null>(null);
  const [vaultPasswordInput, setVaultPasswordInput] = useState('');

  const resetClassForm = () => {
    setEditingClassId(null);
    setClsName('');
    setClsGrade('');
    setClsSubject('');
    setClsMode('numeric');
    setClsSchedule('');
    setClsVirtualUrl('');
    setClsColor(CLASS_COLORS[0]);
  };

  const openEditClass = (cls: (typeof classes)[number]) => {
    setEditingClassId(cls.id);
    setClsName(cls.name);
    setClsGrade(cls.gradeLevel);
    setClsSubject(cls.subject);
    setClsMode(cls.gradingMode);
    setClsSchedule(cls.scheduleText ?? '');
    setClsVirtualUrl(cls.virtualRoomUrl ?? '');
    setClsColor(cls.color);
    setClassModalOpen(true);
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) return;
    const now = Date.now();
    if (editingClassId) {
      const existing = await db.classes.get(editingClassId);
      if (!existing) return;
      await db.classes.put({
        ...existing,
        name: clsName.trim(),
        gradeLevel: clsGrade.trim() || 'عمومی',
        subject: clsSubject.trim() || 'درس',
        gradingMode: clsMode,
        color: clsColor,
        scheduleText: clsSchedule.trim(),
        virtualRoomUrl: clsVirtualUrl.trim(),
        updatedAt: now,
      });
      notify('اطلاعات کلاس به‌روزرسانی شد.', 'success');
    } else {
      const id = generateId('cls');
      await db.classes.add({
        id,
        name: clsName.trim(),
        gradeLevel: clsGrade.trim() || 'عمومی',
        subject: clsSubject.trim() || 'درس',
        gradingMode: clsMode,
        color: clsColor,
        scheduleText: clsSchedule.trim(),
        virtualRoomUrl: clsVirtualUrl.trim(),
        archived: false,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
      setActiveClassId(id);
      notify('کلاس جدید با موفقیت ساخته شد.', 'success');
    }
    await incrementChangeCounter();
    resetClassForm();
    setClassModalOpen(false);
  };

  const handleDeleteClass = async (id: string) => {
    if (!confirm('این کلاس، دانش‌آموزان و سوابق آموزشی وابسته به آن حذف شوند؟')) return;
    const existing = await db.classes.get(id);
    if (!existing) return;
    const now = Date.now();
    await db.transaction('rw', db.classes, db.students, db.moduleRecords, async () => {
      const students = await db.students.where('classId').equals(id).toArray();
      const records = await db.moduleRecords.where('classId').equals(id).toArray();
      await db.classes.put({ ...existing, deletedAt: now, updatedAt: now });
      if (students.length) {
        await db.students.bulkPut(
          students.map((student) => ({ ...student, deletedAt: now, updatedAt: now }))
        );
      }
      if (records.length) {
        await db.moduleRecords.bulkPut(
          records.map((record) => ({ ...record, deletedAt: now, updatedAt: now }))
        );
      }
    });
    await incrementChangeCounter();
    eventBus.emit('class:deleted', { classId: id });
    notify('کلاس و سوابق وابسته به آن حذف شدند.', 'info');
  };

  const handleBulkAddStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassId) return;
    const names = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const now = Date.now();
    const startIdx = activeStudents.length + 1;
    const items: Student[] = names.map((fullName, idx) => ({
      id: generateId('stu'),
      classId: activeClassId,
      fullName,
      seatCode: String(startIdx + idx),
      createdAt: now + idx,
      updatedAt: now + idx,
      deletedAt: null,
    }));

    await db.students.bulkAdd(items);
    await incrementChangeCounter();
    setBulkText('');
    setBulkModalOpen(false);
    notify(`${toPersianDigits(items.length)} دانش‌آموز به کلاس اضافه شدند.`, 'success');
  };

  const loadStudentNationalId = async (stu: Student) => {
    if (stu.nationalIdEncrypted) {
      if (isVaultUnlocked()) {
        try {
          const plain = await decryptNationalId(stu.nationalIdEncrypted);
          setEditNationalId(plain);
        } catch {
          setEditNationalId('');
        }
      } else {
        setEditNationalId('');
      }
    } else {
      setEditNationalId(stu.nationalId ?? '');
    }
  };

  const openStudentProfile = async (stu: Student) => {
    setSelectedStudent(stu);
    setEditStudentName(stu.fullName);
    setEditSeatCode(stu.seatCode ?? '');
    setEditPhone(stu.parentPhone ?? '');
    setEditFatherName(stu.fatherName ?? '');
    const birthParts = parseBirthDate(stu.birthDate);
    setBirthYear(birthParts.year);
    setBirthMonth(birthParts.month);
    setBirthDay(birthParts.day);
    setEditNotes(stu.notes ?? '');
    setShowNationalId(false);
    setProfileTab('info');

    const configured = await isVaultConfigured();
    setVaultConfigured(configured);
    setVaultUnlocked(isVaultUnlocked());
    await loadStudentNationalId(stu);
  };

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwd = vaultPasswordInput.trim();
    if (!pwd) return;

    try {
      if (vaultModalMode === 'setup') {
        const { migratedCount } = await setupVaultPassword(pwd);
        setVaultConfigured(true);
        setVaultUnlocked(true);
        setVaultModalMode(null);
        setVaultPasswordInput('');
        notify(
          migratedCount > 0
            ? `رمزنگاری فعال شد و ${toPersianDigits(migratedCount)} کد ملی قبلی ایمن‌سازی شد.`
            : 'رمزنگاری کد ملی با موفقیت فعال شد.',
          'success'
        );
      } else if (vaultModalMode === 'unlock') {
        const ok = await unlockVault(pwd);
        if (!ok) {
          notify('گذرواژه اشتباه است.', 'error');
          return;
        }
        setVaultUnlocked(true);
        setVaultModalMode(null);
        setVaultPasswordInput('');
        if (selectedStudent) {
          const fresh = (await db.students.get(selectedStudent.id)) ?? selectedStudent;
          setSelectedStudent(fresh);
          await loadStudentNationalId(fresh);
        }
        notify('قفل کد ملی برای این نشست باز شد.', 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در عملیات امنیتی', 'error');
    }
  };

  const handleResetVault = async () => {
    if (
      !confirm(
        'در صورت بازنشانی گذرواژه، تمام کدهای ملی رمزنگاری‌شده پاک می‌شوند (سایر اطلاعات دانش‌آموزان حفظ می‌شود). ادامه می‌دهید؟'
      )
    ) {
      return;
    }
    await resetVaultAndClearNationalIds();
    setVaultConfigured(false);
    setVaultUnlocked(false);
    setVaultModalMode(null);
    setEditNationalId('');
    if (selectedStudent) {
      const fresh = await db.students.get(selectedStudent.id);
      if (fresh) setSelectedStudent(fresh);
    }
    notify('گذرواژه بازنشانی و کدهای ملی قبلی پاک شدند.', 'warn');
  };

  const handleSaveStudentInfo = async () => {
    if (!selectedStudent) return;
    const normalizedNationalId = normalizeDigits(editNationalId).trim();
    const hasBirthDatePart = Boolean(birthYear || birthMonth || birthDay);
    if (hasBirthDatePart && !(birthYear && birthMonth && birthDay)) {
      notify('برای ثبت تاریخ تولد، سال و ماه و روز را انتخاب کنید.', 'warn');
      return;
    }
    const normalizedBirthDate =
      birthYear && birthMonth && birthDay
        ? `${birthYear}/${padBirthDatePart(birthMonth)}/${padBirthDatePart(birthDay)}`
        : '';

    if (
      normalizedBirthDate &&
      Number(birthDay) > getJalaliMonthDayCount(Number(birthYear), Number(birthMonth))
    ) {
      notify('روز انتخاب‌شده برای این ماه معتبر نیست.', 'warn');
      return;
    }

    if (normalizedNationalId && !/^\d{10}$/.test(normalizedNationalId)) {
      notify('کد ملی باید دقیقاً ۱۰ رقم باشد.', 'warn');
      return;
    }
    if (
      normalizedBirthDate &&
      !/^\d{4}\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])$/.test(normalizedBirthDate)
    ) {
      notify('تاریخ تولد را به شکل سال/ماه/روز شمسی وارد کنید؛ مانند ۱۳۹۰/۰۵/۲۱.', 'warn');
      return;
    }

    const updated: Student = {
      ...selectedStudent,
      fullName: editStudentName.trim() || selectedStudent.fullName,
      seatCode: editSeatCode.trim(),
      parentPhone: editPhone.trim(),
      fatherName: editFatherName.trim(),
      birthDate: normalizedBirthDate,
      notes: editNotes.trim(),
      updatedAt: Date.now(),
    };

    // مدیریت ذخیره امن کد ملی
    if (normalizedNationalId) {
      if (!isVaultUnlocked()) {
        const configured = await isVaultConfigured();
        setVaultConfigured(configured);
        setVaultModalMode(configured ? 'unlock' : 'setup');
        notify('برای ذخیره رمزنگاری‌شده کد ملی، ابتدا گذرواژه امنیتی را وارد کنید.', 'info');
        return;
      }
      updated.nationalIdEncrypted = await encryptNationalId(normalizedNationalId);
      delete updated.nationalId;
    } else if (isVaultUnlocked() || !selectedStudent.nationalIdEncrypted) {
      delete updated.nationalId;
      delete updated.nationalIdEncrypted;
    }

    await db.students.put(updated);
    await incrementChangeCounter();
    setSelectedStudent(updated);
    notify('اطلاعات دانش‌آموز با موفقیت ذخیره شد.', 'success');
  };

  const handleDeleteStudent = async (stu: Student) => {
    if (!confirm(`دانش‌آموز «${stu.fullName}» حذف شود؟`)) return;
    await db.students.put({ ...stu, deletedAt: Date.now(), updatedAt: Date.now() });
    await incrementChangeCounter();
    eventBus.emit('student:deleted', { studentId: stu.id, classId: stu.classId });
    setSelectedStudent(null);
    notify('دانش‌آموز حذف شد.', 'info');
  };

  const profileModuleTabs = MODULES.filter(
    (m) => enabledModuleIds.includes(m.id) && m.studentProfileTab
  );

  const hasLockedNationalId = Boolean(selectedStudent?.nationalIdEncrypted && !vaultUnlocked);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Users className="h-5 w-5 text-blue-600" />
            مدیریت کلاس‌ها و دانش‌آموزان
          </h1>
          <p className="text-xs text-slate-500">
            می‌توانید لیست اسامی را مستقیم از اکسل یا متن کپی-پیست کنید.
          </p>
        </div>

        <div className="flex gap-2">
          {classes.length === 0 && (
            <button
              type="button"
              onClick={async () => {
                const id = await seedDemoClass();
                setActiveClassId(id);
                notify('کلاس نمونه اضافه شد.', 'success');
              }}
              className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
            >
              <Sparkles className="h-4 w-4" />
              کلاس نمونه
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              resetClassForm();
              setClassModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            کلاس جدید
          </button>
        </div>
      </div>

      {/* لیست کلاس‌ها */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((cls) => {
          const active = cls.id === activeClassId;
          return (
            <div
              key={cls.id}
              onClick={() => setActiveClassId(cls.id)}
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                active
                  ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20 dark:border-blue-500 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cls.color }}
                  />
                  <div>
                    <div className="text-sm font-extrabold">{cls.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {cls.gradeLevel} • {cls.gradingMode === 'descriptive' ? 'توصیفی' : 'عددی'}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditClass(cls);
                    }}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50"
                    title="ویرایش مشخصات کلاس"
                    aria-label={`ویرایش کلاس ${cls.name}`}
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClass(cls.id);
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="حذف کلاس"
                    aria-label={`حذف کلاس ${cls.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* لیست دانش‌آموزان کلاس فعال */}
      {activeClass && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-extrabold">
                دانش‌آموزان «{activeClass.name}» ({toPersianDigits(activeStudents.length)} نفر)
              </h2>
              <p className="text-[11px] text-slate-500">
                روی نام هر دانش‌آموز کلیک کنید تا پرونده کامل (حضور، نمره و یادداشت‌ها) باز شود.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBulkModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <UserPlus className="h-4 w-4" />
              افزودن / ایمپورت دانش‌آموز
            </button>
          </div>

          {activeStudents.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              هنوز دانش‌آموزی در این کلاس ثبت نشده است. دکمه سبز بالا را بزنید.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activeStudents.map((stu, idx) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => openStudentProfile(stu)}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-right transition hover:border-blue-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-blue-800"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-600 shadow-sm dark:bg-slate-900 dark:text-slate-300">
                      {toPersianDigits(stu.seatCode || idx + 1)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{stu.fullName}</div>
                      {stu.notes && (
                        <PrivacyValue className="block truncate text-[11px] text-slate-500">
                          {stu.notes}
                        </PrivacyValue>
                      )}
                    </div>
                  </div>
                  <Edit3 className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* مودال ساخت / ویرایش کلاس */}
      <Modal
        open={classModalOpen}
        onClose={() => setClassModalOpen(false)}
        title={editingClassId ? 'ویرایش کلاس' : 'ساخت کلاس جدید'}
      >
        <form onSubmit={handleCreateClass} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold">نام کلاس</label>
            <input
              type="text"
              required
              autoFocus
              value={clsName}
              onChange={(e) => setClsName(e.target.value)}
              placeholder="مثلاً: فیزیک دهم — کلاس ۱۰۲"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold">پایه / مقطع</label>
              <input
                type="text"
                value={clsGrade}
                onChange={(e) => setClsGrade(e.target.value)}
                placeholder="مثلاً: پنجم ابتدایی یا دهم"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">سیستم ارزشیابی</label>
              <select
                value={clsMode}
                onChange={(e) => setClsMode(e.target.value as GradingMode)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="numeric">عددی (۰ تا ۲۰)</option>
                <option value="descriptive">توصیفی (خیلی خوب، خوب...)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">درس / موضوع اصلی</label>
            <input
              type="text"
              value={clsSubject}
              onChange={(e) => setClsSubject(e.target.value)}
              placeholder="مثلاً: ریاضی، علوم یا عمومی"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">برنامه هفتگی (اختیاری)</label>
            <input
              type="text"
              value={clsSchedule}
              onChange={(e) => setClsSchedule(e.target.value)}
              placeholder="مثلاً: شنبه و دوشنبه زنگ اول"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">لینک اتاق کلاس مجازی (اختیاری)</label>
            <input
              type="url"
              dir="ltr"
              value={clsVirtualUrl}
              onChange={(e) => setClsVirtualUrl(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold">رنگ نشانگر کلاس</label>
            <div className="flex gap-2">
              {CLASS_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setClsColor(c)}
                  className={`h-7 w-7 rounded-full transition ${
                    clsColor === c ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setClassModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              {editingClassId ? 'ذخیره تغییرات' : 'ایجاد کلاس'}
            </button>
          </div>
        </form>
      </Modal>

      {/* مودال ایمپورت گروهی دانش‌آموز */}
      <Modal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title="افزودن گروهی دانش‌آموزان"
      >
        <form onSubmit={handleBulkAddStudents} className="space-y-3">
          <p className="text-xs leading-5 text-slate-500">
            نام هر دانش‌آموز را در یک خط بنویسید یا ستون اسامی را مستقیم از اکسل/سیدا کپی و اینجا جای‌گذاری کنید:
          </p>
          <textarea
            rows={8}
            autoFocus
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={'علی رضایی\nمریم احمدی\nحسین کریمی'}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              ثبت اسامی
            </button>
          </div>
        </form>
      </Modal>

      {/* مودال پرونده تجمیعی دانش‌آموز (بازطراحی‌شده با تفکیک هویتی، والدین و آموزشی) */}
      <Modal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={selectedStudent?.fullName ?? 'پرونده دانش‌آموز'}
        maxWidth="max-w-xl"
      >
        {selectedStudent && (
          <div className="space-y-4">
            <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 pb-2 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setProfileTab('info')}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                  profileTab === 'info'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                مشخصات و پرونده
              </button>
              {profileModuleTabs.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setProfileTab(mod.id)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    profileTab === mod.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {mod.studentProfileTab!.label}
                </button>
              ))}
            </div>

            {profileTab === 'info' ? (
              <div className="space-y-4">
                {/* بخش ۱: اطلاعات هویتی */}
                <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      <User className="h-4 w-4 text-blue-600" />
                      اطلاعات هویتی
                    </h3>
                    {vaultUnlocked && (
                      <button
                        type="button"
                        onClick={() => {
                          lockVault();
                          setVaultUnlocked(false);
                          setEditNationalId('');
                          notify('قفل کد ملی بسته شد.', 'info');
                        }}
                        className="flex items-center gap-1 rounded-lg bg-slate-200/70 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <Lock className="h-3 w-3" />
                        قفل کردن
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        نام و نام خانوادگی
                      </label>
                      <input
                        type="text"
                        value={editStudentName}
                        onChange={(e) => setEditStudentName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        شماره صندلی / کد دانش‌آموز
                      </label>
                      <input
                        type="text"
                        value={editSeatCode}
                        onChange={(e) => setEditSeatCode(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        تاریخ تولد (شمسی)
                      </label>
                      <div className="grid grid-cols-3 gap-1.5" dir="rtl">
                        <select
                          aria-label="سال تولد"
                          value={birthYear}
                          onChange={(e) => {
                            setBirthYear(e.target.value);
                            if (!e.target.value || (birthMonth && birthDay && Number(birthDay) > getJalaliMonthDayCount(Number(e.target.value), Number(birthMonth)))) {
                              setBirthDay('');
                            }
                          }}
                          className="min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="">سال</option>
                          {Array.from({ length: Math.max(1, Number(todayJalali().slice(0, 4)) - 1249) }, (_, index) => Number(todayJalali().slice(0, 4)) - index).map((year) => (
                            <option key={year} value={String(year)}>{toPersianDigits(year)}</option>
                          ))}
                        </select>
                        <select
                          aria-label="ماه تولد"
                          value={birthMonth}
                          onChange={(e) => {
                            const nextMonth = e.target.value;
                            setBirthMonth(nextMonth);
                            if (birthYear && nextMonth && birthDay && Number(birthDay) > getJalaliMonthDayCount(Number(birthYear), Number(nextMonth))) {
                              setBirthDay('');
                            }
                          }}
                          className="min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="">ماه</option>
                          {JALALI_MONTHS.map((month, index) => (
                            <option key={month} value={String(index + 1)}>{month}</option>
                          ))}
                        </select>
                        <select
                          aria-label="روز تولد"
                          value={birthDay}
                          onChange={(e) => setBirthDay(e.target.value)}
                          disabled={!birthYear || !birthMonth}
                          className="min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm outline-none focus:border-blue-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="">روز</option>
                          {Array.from(
                            { length: birthYear && birthMonth ? getJalaliMonthDayCount(Number(birthYear), Number(birthMonth)) : 31 },
                            (_, index) => index + 1
                          ).map((day) => (
                            <option key={day} value={String(day)}>{toPersianDigits(day)}</option>
                          ))}
                        </select>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-400">سال، ماه و روز را از فهرست انتخاب کنید.</p>
                    </div>

                    <div>
                      <label className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          کد ملی (رمزنگاری‌شده)
                        </span>
                      </label>
                      {hasLockedNationalId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setVaultPasswordInput('');
                            setVaultModalMode('unlock');
                          }}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          بازگشایی قفل برای مشاهده/ویرایش
                        </button>
                      ) : (
                        <div className="relative">
                          <input
                            type={showNationalId ? 'text' : 'password'}
                            inputMode="numeric"
                            dir="ltr"
                            maxLength={10}
                            value={editNationalId}
                            onChange={(e) =>
                              setEditNationalId(
                                e.target.value.replace(/[^0-9۰-۹٠-٩]/g, '').slice(0, 10)
                              )
                            }
                            autoComplete="off"
                            placeholder="••••••••••"
                            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm tracking-widest outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNationalId((v) => !v)}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            aria-label="نمایش یا مخفی‌سازی کد ملی"
                          >
                            {showNationalId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="rounded-xl bg-emerald-50/80 px-3 py-2 text-[10px] leading-5 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                    کد ملی با الگوریتم AES-GCM رمزنگاری و ذخیره می‌شود. کلید امنیتی فقط در حافظه موقت همین نشست نگهداری می‌شود.
                  </p>
                </section>

                {/* بخش ۲: اطلاعات والدین و تماس */}
                <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    <Phone className="h-4 w-4 text-emerald-600" />
                    اطلاعات والدین و تماس
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        نام پدر
                      </label>
                      <input
                        type="text"
                        value={editFatherName}
                        onChange={(e) => setEditFatherName(e.target.value)}
                        autoComplete="off"
                        placeholder="نام و نام خانوادگی پدر"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        شماره تماس ولی
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="0912..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  </div>
                </section>

                {/* بخش ۳: اطلاعات آموزشی و رفتاری */}
                <section className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    <FileText className="h-4 w-4 text-amber-600" />
                    یادداشت آموزشی و رفتاری
                  </h3>
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="نقاط قوت، نیاز به تمرین بیشتر، نکات مشاوره‌ای و آموزشی..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </section>

                {/* دکمه‌های اقدام */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleDeleteStudent(selectedStudent)}
                    className="flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" /> حذف از کلاس
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveStudentInfo}
                    className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    ذخیره تغییرات
                  </button>
                </div>
              </div>
            ) : (
              <Suspense fallback={<div className="py-6 text-center text-xs">در حال بارگذاری...</div>}>
                {(() => {
                  const mod = profileModuleTabs.find((m) => m.id === profileTab);
                  if (!mod?.studentProfileTab) return null;
                  const TabComp = mod.studentProfileTab.component;
                  return <TabComp studentId={selectedStudent.id} classId={selectedStudent.classId} />;
                })()}
              </Suspense>
            )}
          </div>
        )}
      </Modal>

      {/* مودال تنظیم یا بازگشایی گذرواژه کد ملی */}
      <Modal
        open={Boolean(vaultModalMode)}
        onClose={() => setVaultModalMode(null)}
        title={
          vaultModalMode === 'setup'
            ? 'تنظیم گذرواژه رمزنگاری کد ملی'
            : 'بازگشایی قفل کد ملی'
        }
      >
        <form onSubmit={handleVaultSubmit} className="space-y-3 text-xs">
          <p className="leading-5 text-slate-600 dark:text-slate-300">
            {vaultModalMode === 'setup'
              ? 'یک گذرواژه برای رمزنگاری کدهای ملی انتخاب کنید. از آنجا که برنامه کاملاً آفلاین است، در صورت فراموشی این گذرواژه امکان بازیابی کدهای ملی وجود ندارد.'
              : 'برای مشاهده یا ویرایش کد ملی، گذرواژه امنیتی خود را وارد کنید.'}
          </p>
          <input
            type="password"
            required
            minLength={4}
            autoFocus
            dir="ltr"
            value={vaultPasswordInput}
            onChange={(e) => setVaultPasswordInput(e.target.value)}
            placeholder="گذرواژه امنیتی..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex items-center justify-between pt-1">
            {vaultModalMode === 'unlock' && vaultConfigured ? (
              <button
                type="button"
                onClick={handleResetVault}
                className="text-[11px] font-bold text-rose-600 hover:underline"
              >
                فراموشی گذرواژه؟
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setVaultModalMode(null)}
                className="rounded-xl px-4 py-2 font-semibold text-slate-600"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-5 py-2 font-bold text-white hover:bg-indigo-700"
              >
                {vaultModalMode === 'setup' ? 'فعال‌سازی و ذخیره' : 'بازگشایی'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
