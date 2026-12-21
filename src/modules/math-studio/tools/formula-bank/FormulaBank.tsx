import React, { useMemo, useState } from 'react';
import { MonitorPlay, Search, Share2 } from 'lucide-react';
import { Card } from '../../../../sdk/ui/Primitives';
import { shareOrCopyText } from '../../../../sdk/export';
import { broadcastToPresenter } from '../../../../core/presenter/presenterChannel';
import { useApp } from '../../../../core/context/AppContext';
import { toPersianDigits } from '../../../../sdk/jalali';

type GradeBand = 'همه' | 'ابتدایی' | 'متوسطه اول' | 'متوسطه دوم';
type TopicBand =
  | 'همه'
  | 'هندسه و مساحت'
  | 'احجام'
  | 'جبر و اتحادها'
  | 'معادله و تابع'
  | 'مثلثات'
  | 'توان و رادیکال'
  | 'آمار و احتمال';

interface FormulaItem {
  id: string;
  title: string;
  grade: Exclude<GradeBand, 'همه'>;
  topic: Exclude<TopicBand, 'همه'>;
  formula: string;
  note: string;
  example: string;
  color: string;
}

const FORMULAS: FormulaItem[] = [
  // ابتدایی — هندسه و مساحت
  {
    id: 'area-rect',
    title: 'مساحت و محیط مستطیل',
    grade: 'ابتدایی',
    topic: 'هندسه و مساحت',
    formula: 'S = طول × عرض   |   P = ۲ × (طول + عرض)',
    note: 'مساحت مقدار سطح داخل شکل و محیط مجموع دور شکل است.',
    example: 'مستطیل ۶ در ۴ ← مساحت ۲۴ و محیط ۲۰',
    color: '#2563eb',
  },
  {
    id: 'area-tri',
    title: 'مساحت مثلث',
    grade: 'ابتدایی',
    topic: 'هندسه و مساحت',
    formula: 'S = (قاعده × ارتفاع) ÷ ۲',
    note: 'ارتفاع همیشه بر قاعده (یا امتداد قاعده) عمود است.',
    example: 'قاعده ۱۰ و ارتفاع ۶ ← مساحت = (۱۰×۶)÷۲ = ۳۰',
    color: '#4f46e5',
  },
  {
    id: 'area-trap',
    title: 'مساحت ذوزنقه',
    grade: 'ابتدایی',
    topic: 'هندسه و مساحت',
    formula: 'S = ((قاعده بالا + قاعده پایین) × ارتفاع) ÷ ۲',
    note: 'ذوزنقه فقط یک جفت ضلع موازی دارد که قاعده‌ها هستند.',
    example: 'قاعده‌ها ۴ و ۸، ارتفاع ۵ ← مساحت = (۱۲×۵)÷۲ = ۳۰',
    color: '#7c3aed',
  },
  {
    id: 'area-para',
    title: 'مساحت متوازی‌الاضلاع',
    grade: 'ابتدایی',
    topic: 'هندسه و مساحت',
    formula: 'S = قاعده × ارتفاع',
    note: 'ضلع‌های روبه‌رو در متوازی‌الاضلاع مساوی و موازی هستند.',
    example: 'قاعده ۷ و ارتفاع ۵ ← مساحت = ۳۵',
    color: '#0f766e',
  },
  {
    id: 'area-rhombus',
    title: 'مساحت لوزی',
    grade: 'ابتدایی',
    topic: 'هندسه و مساحت',
    formula: 'S = (قطر بزرگ × قطر کوچک) ÷ ۲',
    note: 'قطرهای لوزی بر هم عمودند و یکدیگر را نصف می‌کنند.',
    example: 'قطرها ۸ و ۶ ← مساحت = (۸×۶)÷۲ = ۲۴',
    color: '#0d9488',
  },
  {
    id: 'circle-all',
    title: 'محیط و مساحت دایره',
    grade: 'ابتدایی',
    topic: 'هندسه و مساحت',
    formula: 'P = ۲πr = قطر × ۳٫۱۴   |   S = πr² = شعاع × شعاع × ۳٫۱۴',
    note: 'عدد پی (π) تقریباً برابر ۳٫۱۴ است.',
    example: 'شعاع ۵ ← محیط ≈ ۳۱٫۴ و مساحت ≈ ۷۸٫۵',
    color: '#0284c7',
  },
  {
    id: 'percent-basic',
    title: 'محاسبه درصد و تخفیف',
    grade: 'ابتدایی',
    topic: 'آمار و احتمال',
    formula: 'مقدار درصد = (درصد × عدد کل) ÷ ۱۰۰',
    note: 'برای تخفیف، مقدار به‌دست‌آمده را از قیمت اولیه کم می‌کنیم.',
    example: '۲۰٪ از ۵۰۰ هزار تومان = ۱۰۰ هزار تومان',
    color: '#059669',
  },
  {
    id: 'speed-dist',
    title: 'رابطه مسافت، سرعت و زمان',
    grade: 'ابتدایی',
    topic: 'معادله و تابع',
    formula: 'مسافت = سرعت × زمان   |   سرعت = مسافت ÷ زمان',
    note: 'واحدها باید هماهنگ باشند (کیلومتر و ساعت، یا متر و ثانیه).',
    example: 'سرعت ۸۰ کیلومتر در ساعت به مدت ۳ ساعت ← ۲۴۰ کیلومتر',
    color: '#d97706',
  },
  // احجام
  {
    id: 'vol-prism',
    title: 'حجم منشور و مکعب‌مستطیل',
    grade: 'ابتدایی',
    topic: 'احجام',
    formula: 'V = مساحت قاعده × ارتفاع   |   V = a × b × c',
    note: 'برای مکعب با ضلع a داریم: V = a³ و مساحت کل = ۶a².',
    example: 'مکعب‌مستطیل ۵×۴×۳ ← حجم = ۶۰',
    color: '#1d4ed8',
  },
  {
    id: 'vol-cyl',
    title: 'حجم و مساحت استوانه',
    grade: 'متوسطه اول',
    topic: 'احجام',
    formula: 'V = πr²h   |   مساحت جانبی = ۲πrh',
    note: 'استوانه منشوری با قاعده دایره‌ای است.',
    example: 'شعاع ۳ و ارتفاع ۱۰ ← حجم = ۹۰π ≈ ۲۸۲٫۶',
    color: '#047857',
  },
  {
    id: 'vol-cone',
    title: 'حجم مخروط و هرم',
    grade: 'متوسطه اول',
    topic: 'احجام',
    formula: 'V = ⅓ × مساحت قاعده × ارتفاع   |   مخروط: V = ⅓πr²h',
    note: 'حجم مخروط دقیقاً یک‌سوم حجم استوانه هم‌قاعده و هم‌ارتفاع است.',
    example: 'شعاع ۳ و ارتفاع ۱۰ ← حجم مخروط = ۳۰π',
    color: '#c2410c',
  },
  {
    id: 'vol-sphere',
    title: 'حجم و مساحت رویه کره',
    grade: 'متوسطه اول',
    topic: 'احجام',
    formula: 'V = ⁴⁄₃πr³   |   S = ۴πr²',
    note: 'مساحت رویه کره دقیقاً برابر ۴ دایره بزرگ آن است.',
    example: 'شعاع ۳ ← حجم = ۳۶π و مساحت رویه = ۳۶π',
    color: '#2563eb',
  },
  // متوسطه اول — هندسه و جبر
  {
    id: 'pythagoras',
    title: 'قضیه فیثاغورس',
    grade: 'متوسطه اول',
    topic: 'هندسه و مساحت',
    formula: 'a² + b² = c²',
    note: 'در هر مثلث قائم‌الزاویه، مجموع مربعات دو ضلع قائمه برابر مربع وتر است.',
    example: 'اضلاع قائم ۳ و ۴ ← c² = ۹ + ۱۶ = ۲۵ ← c = ۵',
    color: '#d97706',
  },
  {
    id: 'poly-angles',
    title: 'مجموع زاویه‌های داخلی n ضلعی',
    grade: 'متوسطه اول',
    topic: 'هندسه و مساحت',
    formula: 'مجموع = (n − ۲) × ۱۸۰°   |   هر زاویه منتظم = ((n − ۲) × ۱۸۰°) ÷ n',
    note: 'مجموع زاویه‌های خارجی هر چندضلعی محدب همیشه ۳۶۰ درجه است.',
    example: 'شش‌ضلعی منتظم ← مجموع ۷۲۰° و هر زاویه ۱۲۰°',
    color: '#4338ca',
  },
  {
    id: 'id-square-sum',
    title: 'اتحاد مربع دوجمله‌ای',
    grade: 'متوسطه اول',
    topic: 'جبر و اتحادها',
    formula: '(a ± b)² = a² ± ۲ab + b²',
    note: 'مربع اولی +/− دو برابر اولی در دومی + مربع دومی.',
    example: '(x + ۳)² = x² + ۶x + ۹',
    color: '#7e22ce',
  },
  {
    id: 'id-diff-sq',
    title: 'اتحاد مزدوج (تفاضل مربعات)',
    grade: 'متوسطه اول',
    topic: 'جبر و اتحادها',
    formula: '(a − b)(a + b) = a² − b²',
    note: 'پرکاربردترین اتحاد برای تجزیه عبارت‌های جبری و گویا کردن مخرج.',
    example: 'x² − ۱۶ = (x − ۴)(x + ۴)',
    color: '#9333ea',
  },
  {
    id: 'id-common',
    title: 'اتحاد جمله مشترک',
    grade: 'متوسطه اول',
    topic: 'جبر و اتحادها',
    formula: '(x + a)(x + b) = x² + (a + b)x + ab',
    note: 'ضریب x جمع دو عدد و جمله ثابت ضرب دو عدد است.',
    example: '(x + ۲)(x + ۵) = x² + ۷x + ۱۰',
    color: '#6d28d9',
  },
  {
    id: 'line-slope',
    title: 'معادله و شیب خط راست',
    grade: 'متوسطه اول',
    topic: 'معادله و تابع',
    formula: 'y = ax + b   |   a = (y₂ − y₁) ÷ (x₂ − x₁)',
    note: 'a شیب خط و b عرض از مبدأ (محل برخورد با محور y) است.',
    example: 'خط گذرنده از (۱,۳) و (۳,۷) ← شیب a = ۴÷۲ = ۲',
    color: '#0369a1',
  },
  {
    id: 'dist-mid',
    title: 'فاصله دو نقطه و نقطه میانی',
    grade: 'متوسطه اول',
    topic: 'هندسه و مساحت',
    formula: 'd = √((x₂ − x₁)² + (y₂ − y₁)²)   |   M = ((x₁+x₂)/۲ , (y₁+y₂)/۲)',
    note: 'برگرفته مستقیم از قضیه فیثاغورس در صفحه مختصات.',
    example: 'بین (۰,۰) و (۳,۴) ← فاصله ۵ و وسط (۱٫۵ , ۲)',
    color: '#0f766e',
  },
  {
    id: 'powers-rules',
    title: 'قوانین اصلی توان',
    grade: 'متوسطه اول',
    topic: 'توان و رادیکال',
    formula: 'aᵐ × aⁿ = aᵐ⁺ⁿ  |  aᵐ ÷ aⁿ = aᵐ⁻ⁿ  |  (aᵐ)ⁿ = aᵐⁿ  |  a⁻ⁿ = ۱/aⁿ',
    note: 'هر عدد غیرصفر به توان صفر برابر ۱ است (a⁰ = ۱).',
    example: '۲³ × ۲⁴ = ۲⁷ = ۱۲۸',
    color: '#be123c',
  },
  // متوسطه دوم
  {
    id: 'quad-formula',
    title: 'فرمول دلتا و معادله درجه دوم',
    grade: 'متوسطه دوم',
    topic: 'معادله و تابع',
    formula: 'Δ = b² − ۴ac   |   x = (−b ± √Δ) ÷ ۲a',
    note: 'جمع ریشه‌ها S = −b/a و ضرب ریشه‌ها P = c/a و رأس سهمی x = −b/۲a.',
    example: 'x² − ۵x + ۶ = ۰ ← Δ = ۱ ← ریشه‌ها ۲ و ۳',
    color: '#4f46e5',
  },
  {
    id: 'id-cube',
    title: 'اتحاد چاق و لاغر (جمع و تفاضل مکعبات)',
    grade: 'متوسطه دوم',
    topic: 'جبر و اتحادها',
    formula: 'a³ ± b³ = (a ± b)(a² ∓ ab + b²)',
    note: 'علامت پرانتز کوچک هم‌علامت عبارت، و علامت وسط پرانتز بزرگ برعکس آن است.',
    example: 'x³ − ۸ = (x − ۲)(x² + ۲x + ۴)',
    color: '#7c3aed',
  },
  {
    id: 'trig-pyth',
    title: 'رابطه اصلی مثلثات و نسبت‌ها',
    grade: 'متوسطه دوم',
    topic: 'مثلثات',
    formula: 'sin²θ + cos²θ = ۱   |   tanθ = sinθ / cosθ   |   cotθ = cosθ / sinθ',
    note: 'در مثلث قائم‌الزاویه: سینوس = مقابل/وتر و کسینوس = مجاور/وتر.',
    example: 'اگر sinθ = ۳/۵ در ربع اول ← cosθ = ۴/۵',
    color: '#0284c7',
  },
  {
    id: 'trig-double',
    title: 'فرمول‌های دو برابر کمان',
    grade: 'متوسطه دوم',
    topic: 'مثلثات',
    formula: 'sin(۲α) = ۲sinα·cosα   |   cos(۲α) = cos²α − sin²α = ۱ − ۲sin²α',
    note: 'بسیار پرکاربرد در ساده‌سازی و حل معادلات مثلثاتی.',
    example: 'sin(۶۰°) = ۲·sin(۳۰°)·cos(۳۰°) = √۳ / ۲',
    color: '#0369a1',
  },
  {
    id: 'log-rules',
    title: 'قوانین لگاریتم',
    grade: 'متوسطه دوم',
    topic: 'توان و رادیکال',
    formula: 'log(ab) = log a + log b  |  log(a/b) = log a − log b  |  log(aⁿ) = n·log a',
    note: 'تبدیل پایه: logₐ(b) = log(b) / log(a) و همواره a > ۰, a ≠ ۱, b > ۰.',
    example: 'log₂(۸) = log₂(۲³) = ۳',
    color: '#be185d',
  },
  {
    id: 'seq-arith',
    title: 'دنباله حسابی و مجموع آن',
    grade: 'متوسطه دوم',
    topic: 'معادله و تابع',
    formula: 'aₙ = a₁ + (n − ۱)d   |   Sₙ = (n ÷ ۲) × (a₁ + aₙ)',
    note: 'd قدر نسبت (اختلاف ثابت دو جمله متوالی) است.',
    example: '۲, ۵, ۸, ۱۱ ← a₁=۲ و d=۳ ← جمله دهم = ۲۹',
    color: '#0f766e',
  },
  {
    id: 'seq-geom',
    title: 'دنباله هندسی و مجموع آن',
    grade: 'متوسطه دوم',
    topic: 'معادله و تابع',
    formula: 'aₙ = a₁ · rⁿ⁻¹   |   Sₙ = a₁ · (rⁿ − ۱) ÷ (r − ۱)',
    note: 'r قدر نسبت (نسبت هر جمله به جمله قبلی) است.',
    example: '۳, ۶, ۱۲, ۲۴ ← a₁=۳ و r=۲ ← جمله پنجم = ۴۸',
    color: '#047857',
  },
  {
    id: 'prob-basic',
    title: 'احتمال و پیشامدهای مستقل/اجتماع',
    grade: 'متوسطه دوم',
    topic: 'آمار و احتمال',
    formula: 'P(A ∪ B) = P(A) + P(B) − P(A ∩ B)   |   P(A′) = ۱ − P(A)',
    note: 'مقدار احتمال همیشه بین ۰ و ۱ است.',
    example: 'پرتاب تاس: احتمال عدد زوج یا بزرگ‌تر از ۴ = ۳/۶ + ۲/۶ − ۱/۶ = ۴/۶',
    color: '#059669',
  },
  {
    id: 'comb-perm',
    title: 'ترکیب و جایگشت',
    grade: 'متوسطه دوم',
    topic: 'آمار و احتمال',
    formula: 'C(n, k) = n! ÷ (k! · (n − k)!)   |   P(n, k) = n! ÷ (n − k)!',
    note: 'در ترکیب ترتیب مهم نیست، اما در جایگشت ترتیب انتخاب مهم است.',
    example: 'انتخاب ۲ نفر از ۵ نفر برای تیم = C(۵,۲) = ۱۰ حالت',
    color: '#b45309',
  },
  {
    id: 'deriv-basic',
    title: 'قوانین پایه مشتق',
    grade: 'متوسطه دوم',
    topic: 'معادله و تابع',
    formula: '(xⁿ)′ = n·xⁿ⁻¹  |  (u·v)′ = u′v + uv′  |  (u/v)′ = (u′v − uv′) / v²',
    note: 'مشتق تابع در هر نقطه برابر شیب خط مماس بر نمودار در آن نقطه است.',
    example: 'مشتق ۳x² − ۵x + ۲ برابر ۶x − ۵ است.',
    color: '#1d4ed8',
  },
];

const GRADES: GradeBand[] = ['همه', 'ابتدایی', 'متوسطه اول', 'متوسطه دوم'];
const TOPICS: TopicBand[] = [
  'همه',
  'هندسه و مساحت',
  'احجام',
  'جبر و اتحادها',
  'معادله و تابع',
  'مثلثات',
  'توان و رادیکال',
  'آمار و احتمال',
];

export const FormulaBank: React.FC = () => {
  const { activeClass, notify } = useApp();
  const [grade, setGrade] = useState<GradeBand>('همه');
  const [topic, setTopic] = useState<TopicBand>('همه');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FORMULAS.filter((f) => {
      if (grade !== 'همه' && f.grade !== grade) return false;
      if (topic !== 'همه' && f.topic !== topic) return false;
      if (
        q &&
        !`${f.title} ${f.formula} ${f.note} ${f.topic} ${f.grade}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [grade, topic, query]);

  const projectFormula = (item: FormulaItem) => {
    broadcastToPresenter({
      kind: 'status',
      className: activeClass?.name,
      title: item.formula,
      subtitle: `${item.title} — مثال: ${item.example}`,
      data: { emoji: '📐', color: item.color },
    });
    notify(`فرمول «${item.title}» با فونت بزرگ روی پنجره ارائه پخش شد!`, 'success');
  };

  const copyFormula = async (item: FormulaItem) => {
    const txt = `📐 ${item.title} (${item.grade})\n🔹 فرمول: ${item.formula}\n💡 نکته: ${item.note}\n✅ مثال: ${item.example}`;
    const res = await shareOrCopyText(txt, item.title);
    notify(res === 'shared' ? 'فرمول ارسال شد.' : 'متن فرمول و مثال کپی شد.', 'success');
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی فرمول (مثلاً: فیثاغورس، ذوزنقه، دلتا، اتحاد، حجم کره، مشتق)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-3 pr-9 text-xs font-bold outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrade(g)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                grade === g
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                topic === t
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </Card>

      <div className="text-xs font-bold text-slate-500">
        نمایش {toPersianDigits(filtered.length)} فرمول — روی «پخش روی تخته» بزنید تا با اندازه بزرگ روی پروژکتور یا کلاس مجازی نمایش داده شود:
      </div>

      {filtered.length === 0 ? (
        <Card className="py-10 text-center text-xs text-slate-500">
          فرمولی با این فیلتر پیدا نشد.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-extrabold">{item.title}</h3>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {item.grade}
                  </span>
                </div>

                <div
                  dir="ltr"
                  className="rounded-2xl border border-blue-100 bg-blue-50/70 px-3 py-3 text-center font-mono text-sm font-black text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200"
                >
                  {item.formula}
                </div>

                <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">{item.note}</p>
                <div className="rounded-xl bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 dark:bg-slate-800/70 dark:text-emerald-300">
                  مثال: {item.example}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => copyFormula(item)}
                  className="flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold hover:bg-slate-50 dark:border-slate-700"
                >
                  <Share2 className="h-3.5 w-3.5" /> کپی
                </button>
                <button
                  type="button"
                  onClick={() => projectFormula(item)}
                  className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700"
                >
                  <MonitorPlay className="h-3.5 w-3.5" /> پخش روی تخته
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default FormulaBank;
