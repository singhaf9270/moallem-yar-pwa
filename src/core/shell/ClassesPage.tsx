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
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { db, generateId, incrementChangeCounter, seedDemoClass } from '../db/database';
import type { GradingMode, Student } from '../types/core';
import { MODULES } from '../../registry';
import { Card, Modal, PrivacyValue } from '../../sdk/ui/Primitives';
import { toPersianDigits } from '../../sdk/jalali';
import { eventBus } from '../event-bus/eventBus';

const CLASS_COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#e11d48', '#d97706', '#059669'];

const normalizeDigits = (value: string) => value
  .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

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
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const resetClassForm = () => {
    setEditingClassId(null);
    setClsName(''); setClsGrade(''); setClsSubject(''); setClsMode('numeric');
    setClsSchedule(''); setClsVirtualUrl(''); setClsColor(CLASS_COLORS[0]);
  };

  const openEditClass = (cls: (typeof classes)[number]) => {
    setEditingClassId(cls.id); setClsName(cls.name); setClsGrade(cls.gradeLevel);
    setClsSubject(cls.subject); setClsMode(cls.gradingMode); setClsSchedule(cls.scheduleText ?? '');
    setClsVirtualUrl(cls.virtualRoomUrl ?? ''); setClsColor(cls.color); setClassModalOpen(true);
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) return;
    const now = Date.now();
    if (editingClassId) {
      const existing = await db.classes.get(editingClassId);
      if (!existing) return;
      await db.classes.put({ ...existing, name: clsName.trim(), gradeLevel: clsGrade.trim() || 'عمومی',
        subject: clsSubject.trim() || 'درس', gradingMode: clsMode, color: clsColor,
        scheduleText: clsSchedule.trim(), virtualRoomUrl: clsVirtualUrl.trim(), updatedAt: now });
      notify('اطلاعات کلاس به‌روزرسانی شد.', 'success');
    } else {
      const id = generateId('cls');
      await db.classes.add({ id, name: clsName.trim(), gradeLevel: clsGrade.trim() || 'عمومی',
        subject: clsSubject.trim() || 'درس', gradingMode: clsMode, color: clsColor,
        scheduleText: clsSchedule.trim(), virtualRoomUrl: clsVirtualUrl.trim(), archived: false,
        createdAt: now, updatedAt: now, deletedAt: null });
      setActiveClassId(id);
      notify('کلاس جدید با موفقیت ساخته شد.', 'success');
    }
    await incrementChangeCounter(); resetClassForm(); setClassModalOpen(false);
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
        await db.students.bulkPut(students.map((student) => ({ ...student, deletedAt: now, updatedAt: now })));
      }
      if (records.length) {
        await db.moduleRecords.bulkPut(records.map((record) => ({ ...record, deletedAt: now, updatedAt: now })));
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

  const openStudentProfile = (stu: Student) => {
    setSelectedStudent(stu);
    setEditStudentName(stu.fullName);
    setEditSeatCode(stu.seatCode ?? '');
    setEditPhone(stu.parentPhone ?? '');
    setEditFatherName(stu.fatherName ?? '');
    setEditNationalId(stu.nationalId ?? '');
    setEditBirthDate(stu.birthDate ?? '');
    setEditNotes(stu.notes ?? '');
    setProfileTab('info');
  };

  const handleSaveStudentInfo = async () => {
    if (!selectedStudent) return;
    const normalizedNationalId = normalizeDigits(editNationalId).trim();
    const normalizedBirthDate = normalizeDigits(editBirthDate).replace(/-/g, '/').trim();
    if (normalizedNationalId && !/^\\d{10}$/.test(normalizedNationalId)) {
      notify('کد ملی باید دقیقاً ۱۰ رقم باشد.', 'warn');
      return;
    }
    if (normalizedBirthDate && !/^\\d{4}\\/(0[1-9]|1[0-2])\\/(0[1-9]|[12]\\d|3[01])$/.test(normalizedBirthDate)) {
      notify('تاریخ تولد را به شکل سال/ماه/روز شمسی وارد کنید؛ مانند ۱۳۹۰/۰۵/۲۱.', 'warn');
      return;
    }
    const updated: Student = {
      ...selectedStudent,
      fullName: editStudentName.trim() || selectedStudent.fullName,
      seatCode: editSeatCode.trim(),
      parentPhone: editPhone.trim(),
      fatherName: editFatherName.trim(),
      nationalId: normalizedNationalId,
      birthDate: normalizedBirthDate,
      notes: editNotes.trim(),
      updatedAt: Date.now(),
    };
    await db.students.put(updated);
    await incrementChangeCounter();
    setSelectedStudent(updated);
    notify('اطلاعات دانش‌آموز ذخیره شد.', 'success');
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
            onClick={() => { resetClassForm(); setClassModalOpen(true); }}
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
                  <button type="button" onClick={(e) => { e.stopPropagation(); openEditClass(cls); }}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50"
                    title="ویرایش مشخصات کلاس" aria-label={`ویرایش کلاس ${cls.name}`}>
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteClass(cls.id); }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="حذف کلاس" aria-label={`حذف کلاس ${cls.name}`}>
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
                  <div className="flex items-center gap-2.5 min-w-0">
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

      {/* مودال ساخت کلاس */}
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
            <input type="text" value={clsSubject} onChange={(e) => setClsSubject(e.target.value)}
              placeholder="مثلاً: ریاضی، علوم یا عمومی"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800" />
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

      {/* مودال پرونده تجمیعی دانش‌آموز (با تب‌های پویای ماژول‌ها) */}
      <Modal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={`پرونده دانش‌آموز: ${selectedStudent?.fullName ?? ''}`}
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
                مشخصات و یادداشت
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
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">نام و نام خانوادگی دانش‌آموز</label>
                  <input type="text" value={editStudentName} onChange={(e) => setEditStudentName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">نام پدر</label>
                  <input type="text" value={editFatherName} onChange={(e) => setEditFatherName(e.target.value)}
                    autoComplete="off" placeholder="نام و نام خانوادگی پدر"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">کد ملی</label>
                  <input type="password" inputMode="numeric" dir="ltr" maxLength={10} value={editNationalId}
                    onChange={(e) => setEditNationalId(e.target.value.replace(/[^0-9۰-۹٠-٩]/g, '').slice(0, 10))}
                    autoComplete="off" placeholder="••••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tracking-widest outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800" />
                  <p className="mt-1 text-[10px] text-slate-500">کد ملی به‌صورت مخفی نمایش داده می‌شود. فایل پشتیبان فعلی رمزنگاری نشده است؛ آن را در فضای امن نگهداری کنید.</p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">تاریخ تولد (شمسی)</label>
                  <input type="text" inputMode="numeric" dir="ltr" value={editBirthDate}
                    onChange={(e) => setEditBirthDate(e.target.value.replace(/[^0-9۰-۹٠-٩/\-]/g, '').slice(0, 10))}
                    placeholder="۱۳۹۰/۰۵/۲۱"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">شماره صندلی / کد دانش‌آموز</label>
                  <input type="text" value={editSeatCode} onChange={(e) => setEditSeatCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-bold">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    شماره تماس ولی
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="0912..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-bold">
                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                    یادداشت آموزشی و رفتاری
                  </label>
                  <textarea
                    rows={4}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="نقاط قوت، نیاز به تمرین بیشتر، نکات مشاوره‌ای..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteStudent(selectedStudent)}
                    className="flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                    حذف از کلاس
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
    </div>
  );
};
