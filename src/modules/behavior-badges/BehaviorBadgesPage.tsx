import React, { useMemo, useState } from 'react';
import {
  HeartHandshake,
  MessageSquare,
  PhoneCall,
  Send,
  Sparkles,
  Trash2,
  AlertCircle,
  Pencil,
} from 'lucide-react';
import { useApp } from '../../core/context/AppContext';
import {
  saveModuleRecord,
  softDeleteModuleRecord,
  useModuleRecords,
} from '../../sdk/useModuleStore';
import { Card, NoClassEmptyState, PrivacyValue } from '../../sdk/ui/Primitives';
import { formatJalaliShort, toPersianDigits, todayJalali } from '../../sdk/jalali';
import { shareOrCopyText } from '../../sdk/export';

const POSITIVE_BADGES = [
  { id: 'participate', emoji: '🌟', label: 'مشارکت فعال' },
  { id: 'helper', emoji: '🤝', label: 'کمک به هم‌کلاسی' },
  { id: 'neat', emoji: '✨', label: 'نظم و خوش‌خطی' },
  { id: 'creative', emoji: '💡', label: 'خلاقیت و ایده نو' },
  { id: 'curious', emoji: '🔍', label: 'پرسشگری عالی' },
  { id: 'effort', emoji: '🚀', label: 'پیشرفت و تلاش' },
];

const REMINDER_BADGES = [
  { id: 'focus', emoji: '🎯', label: 'نیاز به تمرکز بیشتر' },
  { id: 'tools', emoji: '🎒', label: 'نداشتن وسایل درس' },
  { id: 'talk', emoji: '💬', label: 'صحبت حین تدریس' },
  { id: 'order', emoji: '⚠️', label: 'تذکر انضباطی' },
];

const CONTACT_CHANNELS = ['پیام در شاد/ایتا/بله', 'تماس تلفنی', 'جلسه حضوری اولیا'] as const;

export const BehaviorBadgesPage: React.FC = () => {
  const { activeClass, activeClassId, activeStudents, selectedDateJalali, notify } = useApp();
  const [subTab, setSubTab] = useState<'badges' | 'parents'>('badges');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [badgeNote, setBadgeNote] = useState('');

  // فرم ثبت ارتباط با اولیا
  const [contactChannel, setContactChannel] =
    useState<(typeof CONTACT_CHANNELS)[number]>('پیام در شاد/ایتا/بله');
  const [contactSummary, setContactSummary] = useState('');

  const allRecords = useModuleRecords('behavior-badges', activeClassId);
  const badgeRecs = useMemo(
    () => allRecords.filter((r) => r.type === 'badge').sort((a, b) => b.createdAt - a.createdAt),
    [allRecords]
  );
  const contactRecs = useMemo(
    () =>
      allRecords.filter((r) => r.type === 'parent-log').sort((a, b) => b.createdAt - a.createdAt),
    [allRecords]
  );

  const studentById = useMemo(() => {
    const m = new Map<string, (typeof activeStudents)[0]>();
    activeStudents.forEach((s) => m.set(s.id, s));
    return m;
  }, [activeStudents]);

  const currentStudent =
    activeStudents.find((s) => s.id === selectedStudentId) ?? activeStudents[0] ?? null;

  if (!activeClass) return <NoClassEmptyState />;

  const awardBadge = async (
    badge: { id: string; emoji: string; label: string },
    kind: 'positive' | 'reminder'
  ) => {
    if (!currentStudent) return;
    await saveModuleRecord({
      moduleId: 'behavior-badges',
      classId: activeClassId,
      studentId: currentStudent.id,
      dateJalali: selectedDateJalali,
      type: 'badge',
      payload: {
        badgeId: badge.id,
        emoji: badge.emoji,
        label: badge.label,
        kind,
        note: badgeNote.trim(),
      },
    });
    setBadgeNote('');
    notify(
      `${badge.emoji} «${badge.label}» برای ${currentStudent.fullName} ثبت شد.`,
      kind === 'positive' ? 'success' : 'info'
    );
  };

  const handleAddParentContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent || !contactSummary.trim()) return;
    await saveModuleRecord({
      moduleId: 'behavior-badges',
      classId: activeClassId,
      studentId: currentStudent.id,
      dateJalali: todayJalali(),
      type: 'parent-log',
      payload: {
        channel: contactChannel,
        summary: contactSummary.trim(),
      },
    });
    setContactSummary('');
    notify('سابقه ارتباط با اولیا ذخیره شد.', 'success');
  };

  const sendParentTemplate = async (kind: 'praise' | 'followup' | 'meeting') => {
    if (!currentStudent) return;
    const templates: Record<typeof kind, string> = {
      praise: `🌟 سلام و عرض ادب خدمت اولیای گرامی ${currentStudent.fullName}\n\nخواستم بابت تلاش، اخلاق خوب و مشارکت عالی فرزند عزیزتان در کلاس «${activeClass.name}» از شما و ایشان تشکر کنم. این روند بسیار ارزشمند است. 💐`,
      followup: `🌿 سلام و احترام خدمت اولیای گرامی ${currentStudent.fullName}\n\nدر کلاس «${activeClass.name}» برای پیشرفت بهتر فرزند عزیزتان، نیاز به کمی مرور منظم‌تر و همراهی در انجام تکالیف در منزل داریم. ممنون از همیاری شما 🙏`,
      meeting: `📌 سلام و احترام خدمت اولیای گرامی ${currentStudent.fullName}\n\nبرای بررسی وضعیت تحصیلی و برنامه‌ریزی بهتر در کلاس «${activeClass.name}»، در صورت امکان جهت یک گفتگوی کوتاه تلفنی یا حضوری هماهنگ بفرمایید. با سپاس 🙏`,
    };
    const res = await shareOrCopyText(templates[kind], 'پیام برای اولیا');
    notify(
      res === 'shared' ? 'پیام آماده ارسال شد.' : 'متن پیام محترمانه برای ولی کپی شد!',
      'success'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <HeartHandshake className="h-5 w-5 text-pink-600" />
            نشان‌های تشویقی، رفتار و دفتر ارتباط با اولیا
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ثبت نشان‌های انگیزشی (سبک ClassDojo)، تذکرات ملایم و ثبت تاریخچه تماس و پیام با والدین
          </p>
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('badges')}
            className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${
              subTab === 'badges'
                ? 'bg-pink-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Sparkles className="h-4 w-4" /> نشان‌ها و رفتار
          </button>
          <button
            type="button"
            onClick={() => setSubTab('parents')}
            className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${
              subTab === 'parents'
                ? 'bg-pink-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <PhoneCall className="h-4 w-4" /> دفتر ارتباط با اولیا
          </button>
        </div>
      </div>

      {activeStudents.length === 0 ? (
        <Card className="py-8 text-center text-sm text-slate-500">
          ابتدا دانش‌آموزان کلاس را اضافه کنید.
        </Card>
      ) : (
        <>
          {/* انتخاب دانش‌آموز */}
          <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-bold text-slate-500">
                انتخاب دانش‌آموز:
              </label>
              <select
                value={currentStudent?.id ?? ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              >
                {activeStudents.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    {toPersianDigits(idx + 1)}. {s.fullName}
                  </option>
                ))}
              </select>
            </div>
            {currentStudent?.parentPhone && (
              <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800">
                <div className="text-[10px] text-slate-500">شماره ولی:</div>
                <PrivacyValue className="font-mono font-bold">
                  <span dir="ltr">{currentStudent.parentPhone}</span>
                </PrivacyValue>
              </div>
            )}
          </Card>

          {subTab === 'badges' ? (
            <div className="space-y-4">
              <Card className="space-y-4">
                <input
                  type="text"
                  value={badgeNote}
                  onChange={(e) => setBadgeNote(e.target.value)}
                  placeholder="توضیح کوتاه اختیاری قبل از زدن روی نشان (مثلاً: کمک به دوستش در حل تمرین ریاضی)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-pink-500 dark:border-slate-700 dark:bg-slate-800"
                />

                <div>
                  <div className="mb-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                    نشان‌های تشویقی و مهارت‌های مثبت:
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {POSITIVE_BADGES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => awardBadge(b, 'positive')}
                        className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-right text-xs font-extrabold text-emerald-900 transition hover:-translate-y-0.5 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                      >
                        <span className="text-xl">{b.emoji}</span>
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1 text-xs font-extrabold text-amber-700 dark:text-amber-400">
                    <AlertCircle className="h-3.5 w-3.5" />
                    نکات نیازمند پیگیری (ملایم):
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {REMINDER_BADGES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => awardBadge(b, 'reminder')}
                        className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/60 p-2.5 text-right text-xs font-bold text-amber-900 transition hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
                      >
                        <span className="text-lg">{b.emoji}</span>
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </Card>

              {/* تاریخچه اخیر نشان‌ها */}
              <Card className="space-y-2.5">
                <div className="text-xs font-extrabold text-slate-500">
                  آخرین مشاهدات و نشان‌های ثبت‌شده در کلاس ({toPersianDigits(badgeRecs.length)})
                </div>
                {badgeRecs.length === 0 ? (
                  <p className="py-5 text-center text-xs text-slate-400">هنوز موردی ثبت نشده است.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {badgeRecs.slice(0, 15).map((r) => {
                      const stu = r.studentId ? studentById.get(r.studentId) : null;
                      const isPos = r.payload.kind === 'positive';
                      return (
                        <div key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-lg">{String(r.payload.emoji ?? '⭐')}</span>
                            <div className="min-w-0">
                              <div className="font-extrabold">
                                {stu?.fullName ?? 'دانش‌آموز'}{' '}
                                <span
                                  className={`mr-1 rounded-md px-1.5 py-0.5 text-[10px] ${
                                    isPos
                                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                  }`}
                                >
                                  {String(r.payload.label)}
                                </span>
                              </div>
                              {Boolean(r.payload.note) && (
                                <PrivacyValue className="text-[11px] text-slate-500">
                                  {String(r.payload.note)}
                                </PrivacyValue>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {r.dateJalali && (
                              <span className="text-[10px] text-slate-400">
                                {formatJalaliShort(r.dateJalali)}
                              </span>
                            )}
                            <button type="button" onClick={async () => { const note = window.prompt('ویرایش توضیح این نشان', String(r.payload.note ?? '')); if (note !== null) { await saveModuleRecord({ ...r, payload: { ...r.payload, note } }); notify('توضیح نشان اصلاح شد.', 'success'); } }} className="rounded p-1 text-slate-400 hover:text-blue-600" title="ویرایش توضیح">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => softDeleteModuleRecord(r.id)}
                              className="rounded p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          ) : (
            /* تب دفتر ارتباط با اولیا */
            <div className="space-y-4">
              <Card className="space-y-3">
                <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  ارسال پیام سریع و محترمانه به اولیای «{currentStudent?.fullName}»:
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => sendParentTemplate('praise')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Send className="h-3.5 w-3.5" /> پیام تشویقی 🌟
                  </button>
                  <button
                    type="button"
                    onClick={() => sendParentTemplate('followup')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-white hover:bg-amber-600"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> پیگیری درس و تکلیف
                  </button>
                  <button
                    type="button"
                    onClick={() => sendParentTemplate('meeting')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <PhoneCall className="h-3.5 w-3.5" /> درخواست گفتگو
                  </button>
                </div>
              </Card>

              <Card>
                <form onSubmit={handleAddParentContact} className="space-y-3">
                  <div className="text-xs font-extrabold">ثبت سابقه ارتباط جدید با اولیا:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {CONTACT_CHANNELS.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setContactChannel(ch)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                          contactChannel === ch
                            ? 'bg-pink-600 text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={contactSummary}
                    onChange={(e) => setContactSummary(e.target.value)}
                    placeholder="خلاصه گفتگو یا تصمیم مشترک با ولی..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-pink-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="rounded-xl bg-pink-600 px-5 py-2 text-xs font-bold text-white hover:bg-pink-700"
                    >
                      ذخیره در دفتر ارتباط
                    </button>
                  </div>
                </form>
              </Card>

              <Card className="space-y-2">
                <div className="text-xs font-extrabold text-slate-500">
                  سوابق ارتباط با اولیا ({toPersianDigits(contactRecs.length)})
                </div>
                {contactRecs.length === 0 ? (
                  <p className="py-5 text-center text-xs text-slate-400">
                    هنوز تماس یا جلسه‌ای ثبت نشده است.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {contactRecs.map((c) => {
                      const stu = c.studentId ? studentById.get(c.studentId) : null;
                      return (
                        <div key={c.id} className="flex items-start justify-between gap-2 py-2.5 text-xs">
                          <div>
                            <div className="font-extrabold">
                              {stu?.fullName ?? 'دانش‌آموز'}{' '}
                              <span className="mr-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {String(c.payload.channel)}
                              </span>
                            </div>
                            <PrivacyValue className="mt-1 block leading-5 text-slate-600 dark:text-slate-300">
                              {String(c.payload.summary)}
                            </PrivacyValue>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {c.dateJalali && (
                              <span className="text-[10px] text-slate-400">
                                {formatJalaliShort(c.dateJalali)}
                              </span>
                            )}
                            <button type="button" onClick={async () => { const summary = window.prompt('ویرایش شرح ارتباط با اولیا', String(c.payload.summary ?? '')); if (summary !== null && summary.trim()) { await saveModuleRecord({ ...c, payload: { ...c.payload, summary: summary.trim() } }); notify('شرح ارتباط اصلاح شد.', 'success'); } }} className="rounded p-1 text-slate-400 hover:text-blue-600" title="ویرایش شرح">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => softDeleteModuleRecord(c.id)}
                              className="rounded p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default BehaviorBadgesPage;
