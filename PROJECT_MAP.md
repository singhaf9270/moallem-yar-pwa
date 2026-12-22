# نقشه فنی پروژه معلم‌یار

> این مستند بر اساس ساختار شاخه `main` در زمان تهیه بررسی شده است. پیش از هر تغییر، فایل‌های واقعی شاخه هدف را دوباره بررسی کنید؛ مسیرها و مسئولیت‌ها ممکن است در نسخه‌های بعدی تغییر کنند.

## ۱. نمای کلی

- نام بسته: `moallem-yar`
- نسخه ثبت‌شده در `package.json`: `3.0.0`
- فناوری رابط کاربری: React 18 و TypeScript
- ابزار ساخت و توسعه: Vite 5
- نوع برنامه: PWA
- سبک معماری: ماژولار؛ ابزارهای آموزشی در پوشه‌های مستقل قرار دارند.
- ذخیره‌سازی اصلی داده‌های آموزشی: IndexedDB با کتابخانه Dexie
- مدیریت واکنشی داده‌های IndexedDB در React: `dexie-react-hooks`

## ۲. نقشه پوشه‌ها و فایل‌های مرکزی

| مسیر | مسئولیت |
| --- | --- |
| `src/App.tsx` | نقطه ورود رابط برنامه؛ انتخاب صفحه بر اساس مسیر و بارگذاری پوسته |
| `src/registry.ts` | ثبت ماژول‌ها و فراهم‌کردن امکان پیدا کردن ماژول با شناسه |
| `src/core/` | هسته مشترک برنامه |
| `src/core/db/database.ts` | تعریف دیتابیس Dexie، جدول‌ها، شناسه‌سازی و درخواست ماندگاری فضای ذخیره‌سازی |
| `src/core/context/AppContext.tsx` | وضعیت سراسری مانند کلاس فعال، تاریخ انتخابی، پوسته، ماژول‌های فعال و اعلان‌ها |
| `src/core/types/core.ts` | نوع‌های اصلی داده‌های برنامه |
| `src/core/types/module.ts` | قرارداد نوعی ماژول‌ها |
| `src/core/shell/` | صفحات و پوسته اصلی برنامه |
| `src/core/backup/backupService.ts` | منطق پشتیبان‌گیری |
| `src/core/event-bus/eventBus.ts` | ارتباط رویدادمحور بین بخش‌ها |
| `src/core/presenter/` | ارتباط و قابلیت‌های حالت ارائه |
| `src/sdk/` | توابع و اجزای مشترک قابل استفاده مجدد |
| `src/sdk/useModuleStore.ts` | هوک‌ها و عملیات مشترک خواندن/ذخیره/حذف نرم رکوردهای ماژول |
| `src/sdk/jalali.ts` | توابع تاریخ شمسی و ارقام فارسی |
| `src/sdk/export.ts` | ابزارهای خروجی و اشتراک‌گذاری |
| `src/sdk/ui/Primitives.tsx` | اجزای پایه رابط کاربری |
| `src/sdk/ui/IconMap.tsx` | نگاشت آیکون‌ها |
| `public/` | فایل‌های عمومی قابل ارائه به مرورگر (در صورت وجود) |

## ۳. ماژول‌های ثبت‌شده

فهرست زیر از `src/registry.ts` و درخت فایل‌های مخزن استخراج شده است. مسیر صفحه اصلی هر ماژول در کنار آن آمده است.

| شناسه ماژول | پوشه | صفحه اصلی |
| --- | --- | --- |
| `attendance` | `src/modules/attendance/` | `AttendancePage.tsx` |
| `lesson-planner` | `src/modules/lesson-planner/` | `LessonPlannerPage.tsx` |
| `schedule-pacing` | `src/modules/schedule-pacing/` | `SchedulePacingPage.tsx` |
| `gradebook` | `src/modules/gradebook/` | `GradebookPage.tsx` |
| `analytics` | `src/modules/analytics/` | `AnalyticsPage.tsx` |
| `rubric-eval` | `src/modules/rubric-eval/` | `RubricEvalPage.tsx` |
| `seating-chart` | `src/modules/seating-chart/` | `SeatingChartPage.tsx` |
| `behavior-badges` | `src/modules/behavior-badges/` | `BehaviorBadgesPage.tsx` |
| `teacher-notes` | `src/modules/teacher-notes/` | `TeacherNotesPage.tsx` |
| `random-picker` | `src/modules/random-picker/` | `RandomPickerPage.tsx` |
| `timer-board` | `src/modules/timer-board/` | `TimerBoardPage.tsx` |
| `whiteboard` | `src/modules/whiteboard/` | `WhiteboardPage.tsx` |
| `group-maker` | `src/modules/group-maker/` | `GroupMakerPage.tsx` |
| `report-card` | `src/modules/report-card/` | `ReportCardPage.tsx` |
| `monthly-report` | `src/modules/monthly-report/` | `MonthlyReportPage.tsx` |
| `math-studio` | `src/modules/math-studio/` | `MathStudioPage.tsx` |

هر ماژول معمولاً یک فایل `index.ts` دارد که فراداده ماژول و کامپوننت lazy آن را معرفی می‌کند. جزئیات داخلی هر ماژول ممکن است شامل فایل‌های کمکی، تب دانش‌آموز، موتور محاسباتی یا ابزارهای فرعی باشد؛ پیش از ویرایش، کل پوشه همان ماژول را بررسی کنید.

## ۴. مسیر نمایش یک ماژول

1. `App.tsx` مسیر فعلی را از وضعیت برنامه دریافت می‌کند.
2. برای مسیرهای `/tools/<module-id>` شناسه ماژول استخراج می‌شود.
3. `getModuleById` در `registry.ts` ماژول را پیدا می‌کند.
4. کامپوننت ماژول با `React.lazy` بارگذاری می‌شود.
5. ماژول در پوسته اصلی برنامه نمایش داده می‌شود.

بنابراین افزودن ماژول کاملاً جدید معمولاً نیازمند ساخت پوشه و فایل معرفی ماژول و ثبت آن در `src/registry.ts` است. این کار با افزودن قابلیت به یک ماژول موجود تفاوت دارد.

## ۵. ذخیره‌سازی و داده‌ها

### IndexedDB / Dexie

در `src/core/db/database.ts` دیتابیس با نام `MoallemYarDB_v1` تعریف شده و جدول‌های اصلی آن عبارت‌اند از:

- `classes`: کلاس‌ها
- `students`: دانش‌آموزان
- `moduleRecords`: رکوردهای ماژول‌ها
- `moduleSettings`: تنظیمات اختصاصی ماژول‌ها
- `appSettings`: تنظیمات و وضعیت‌های عمومی برنامه

رکوردهای ماژول با فیلدهایی مانند `moduleId`، `classId`، `studentId`، `dateJalali`، `type` و `payload` تفکیک می‌شوند. ساختار دقیق هر `payload` را باید در کد همان ماژول پیدا کرد.

### ابزار مشترک رکوردها

`src/sdk/useModuleStore.ts` شامل ابزارهای مشترکی مانند این موارد است:

- `useModuleRecords`
- `useStudentModuleRecords`
- `saveModuleRecord`
- `softDeleteModuleRecord`
- `useModuleSetting`
- `saveModuleSetting`

پیش از نوشتن عملیات موازی برای ذخیره یا حذف رکورد، بررسی کنید آیا ابزار مشترک موجود پاسخ‌گو است یا نه.

### localStorage

در `AppContext.tsx` و بخش‌های دیگر، برخی ترجیحات رابط کاربری مانند کلاس فعال، حالت نمایش، زمینه کاری و ماژول‌های سنجاق‌شده یا فعال در `localStorage` نگهداری می‌شوند. همه داده‌ها در IndexedDB نیستند؛ محل واقعی هر داده را از کد دنبال کنید.

## ۶. صفحات هسته

| مسیر | کاربرد |
| --- | --- |
| `src/core/shell/AppShell.tsx` | پوسته مشترک برنامه |
| `src/core/shell/DashboardPage.tsx` | داشبورد |
| `src/core/shell/ClassesPage.tsx` | مدیریت کلاس‌ها و دانش‌آموزان |
| `src/core/shell/ToolsHubPage.tsx` | جعبه‌ابزار و فهرست ماژول‌ها |
| `src/core/shell/SettingsPage.tsx` | تنظیمات |
| `src/core/shell/PresenterPage.tsx` | صفحه حالت ارائه |
| `src/core/shell/CommandPalette.tsx` | پالت فرمان |

## ۷. دستورات پروژه

بر اساس `package.json`:

- `npm run dev`: اجرای سرور توسعه
- `npm run typecheck`: بررسی TypeScript
- `npm run build`: اجرای بررسی TypeScript و ساخت نسخه تولید
- `npm run preview`: پیش‌نمایش نسخه ساخته‌شده

در زمان تهیه این مستند، اسکریپت اختصاصی `test` در `package.json` دیده نشد. بنابراین نباید ادعا کرد تست خودکار واحد یا یکپارچه وجود دارد، مگر اینکه بعداً به پروژه اضافه شود.

## ۸. نکات حساس برای توسعه

1. تغییر در `database.ts` می‌تواند روی تمام ماژول‌ها و داده‌های کاربران اثر بگذارد.
2. تغییر در نوع‌های `core/types` ممکن است نیازمند اصلاح چندین ماژول باشد.
3. تغییر در `AppContext.tsx` می‌تواند رفتار سراسری برنامه را عوض کند.
4. تغییر در `registry.ts` ممکن است نمایش یا دسترسی به ابزارها را تحت تأثیر قرار دهد.
5. تغییر در `useModuleStore.ts` می‌تواند ذخیره‌سازی و خواندن داده چندین ماژول را تحت تأثیر قرار دهد.
6. تغییر ساختار رکوردها یا کلیدهای دیتابیس باید با برنامه مهاجرت نسخه Dexie و سازگاری داده‌های موجود همراه باشد.
7. حذف داده یا تغییر شناسه ماژول‌ها بدون بررسی پشتیبان‌گیری و داده‌های قبلی ممنوع است.
8. برای تغییرات ظاهری، اجزای مشترک و کلاس‌های responsive و حالت تاریک را هم بررسی کنید.

## ۹. محدودیت این نقشه

این فایل نقشه سطح بالای معماری و نقاط ورود است، نه شرح خط‌به‌خط تمام توابع. برای هر درخواست جدید باید کد فعلی فایل‌های مرتبط و وابستگی‌های مستقیم آن‌ها دوباره خوانده شود. این مستند جایگزین بررسی کد واقعی نیست.
