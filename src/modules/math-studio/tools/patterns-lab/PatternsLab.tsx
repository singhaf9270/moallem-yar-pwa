import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Check, Eye, EyeOff, ImageDown, Lightbulb, MonitorPlay,
  Puzzle, RefreshCw, Shapes, Sparkles, Target, X, Loader2, AlertCircle
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { Card } from '../../../../sdk/ui/Primitives';
import { toPersianDigits } from '../../../../sdk/jalali';
import { exportElementToPng } from '../../../../sdk/export';
import { broadcastToPresenter, openPresenterWindow } from '../../../../core/presenter/presenterChannel';
import { useApp } from '../../../../core/context/AppContext';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
type Category = 'همه' | 'عددی' | 'هندسی' | 'تصویری' | 'ترکیبی';
type Kind = 'number' | 'shapes' | 'dots' | 'polygon' | 'symmetry' | 'colors';
type Level = 'آسان' | 'متوسط' | 'پیشرفته';
type AnswerMode = 'numeric' | 'text' | 'choice';

interface Pattern {
  id: string;
  title: string;
  category: Exclude<Category, 'همه'>;
  kind: Kind;
  level: Level;
  description: string;
  rule: string;
  explanation: string;
  /** تولید جمله‌های الگو؛ count = تعداد جمله‌های قابل نمایش */
  sequence?: (count: number) => number[];
}

/** یک نمونه تعاملی: با کلیک، در فضای یادگیری بارگذاری می‌شود */
interface Example {
  id: string;
  title: string;
  kind: Kind;
  items: string[];          // نمایش متنی
  numeric?: number[];       // اگر عددی باشد
  rule: string;
  explanation: string;
}

/* ------------------------------------------------------------------ */
/* Pattern catalog                                                     */
/* ------------------------------------------------------------------ */
const PATTERNS: Pattern[] = [
  { id:'counting', title:'شمارش منظم', category:'عددی', kind:'number', level:'آسان', description:'افزایش با فاصله ثابت', rule:'هر بار ۲ واحد اضافه می‌شود.', explanation:'اختلاف دو عدد پیاپی را پیدا کن؛ اگر اختلاف ثابت باشد، الگو افزایشی است.', sequence:n=>Array.from({length:n},(_,i)=>2+i*2) },
  { id:'odd', title:'عددهای فرد', category:'عددی', kind:'number', level:'آسان', description:'دنباله عددهای فرد', rule:'هر بار ۲ واحد اضافه می‌شود؛ همه عددها فردند.', explanation:'عددهای فرد با فاصله ۲ واحد از هم قرار می‌گیرند: ۱، ۳، ۵، ۷ و ...', sequence:n=>Array.from({length:n},(_,i)=>1+i*2) },
  { id:'squares', title:'مربع‌های کامل', category:'عددی', kind:'number', level:'متوسط', description:'ضرب هر عدد در خودش', rule:'جمله nام برابر n × n است.', explanation:'۱، ۴، ۹، ۱۶ و ... مربع عددهای ۱، ۲، ۳، ۴ و ... هستند.', sequence:n=>Array.from({length:n},(_,i)=>(i+1)**2) },
  { id:'triangular', title:'عددهای مثلثی', category:'عددی', kind:'number', level:'متوسط', description:'جمع پله‌ای عددهای طبیعی', rule:'هر بار عدد طبیعی بعدی اضافه می‌شود.', explanation:'هر جمله از جمع عددهای ۱ تا شماره همان جمله ساخته می‌شود.', sequence:n=>Array.from({length:n},(_,i)=>((i+1)*(i+2))/2) },
  { id:'fibonacci', title:'دنباله فیبوناچی', category:'عددی', kind:'number', level:'پیشرفته', description:'جمع دو جمله قبلی', rule:'هر عدد برابر مجموع دو عدد پیش از خودش است.', explanation:'با شروع ۱ و ۱، عددهای بعدی از جمع دو عدد قبلی به‌دست می‌آیند.', sequence:n=>{const a=[1,1];while(a.length<n)a.push(a[a.length-1]+a[a.length-2]);return a.slice(0,n);} },
  { id:'doubling', title:'دو برابر شدن', category:'عددی', kind:'number', level:'متوسط', description:'ضرب هر جمله در ۲', rule:'هر بار در ۲ ضرب می‌کنیم.', explanation:'هر عدد را در ۲ ضرب کن تا جمله بعدی ساخته شود.', sequence:n=>Array.from({length:n},(_,i)=>2**i) },
  { id:'descending', title:'الگوی کاهشی', category:'عددی', kind:'number', level:'آسان', description:'کم‌شدن منظم عددها', rule:'هر بار ۳ واحد کم می‌شود.', explanation:'در الگوهای کاهشی، اختلاف جمله‌های پیاپی منفی و ثابت است.', sequence:n=>Array.from({length:n},(_,i)=>20-i*3) },
  { id:'multiples', title:'مضرب‌های پنج', category:'عددی', kind:'number', level:'آسان', description:'شمارش پنج‌تا پنج‌تا', rule:'هر بار ۵ واحد اضافه می‌شود.', explanation:'همه جمله‌ها بر ۵ بخش‌پذیرند و رقم یکان آن‌ها ۰ یا ۵ است.', sequence:n=>Array.from({length:n},(_,i)=>(i+1)*5) },
  { id:'primes', title:'عددهای اول', category:'عددی', kind:'number', level:'پیشرفته', description:'عددهای دارای دو مقسوم‌علیه', rule:'هر جمله عدد اول بعدی است.', explanation:'عدد اول فقط بر ۱ و خودش بخش‌پذیر است؛ عددهای مرکب را کنار بگذار.', sequence:n=>{const a:number[]=[];let x=2;while(a.length<n){let prime=true;for(let d=2;d*d<=x;d++){if(x%d===0){prime=false;break;}}if(prime)a.push(x);x++;}return a;} },
  { id:'alternating', title:'الگوی یکی‌درمیان', category:'ترکیبی', kind:'number', level:'متوسط', description:'تناوب دو قانون متفاوت', rule:'یک بار ۲ واحد اضافه و بار بعد ۱ واحد کم می‌شود.', explanation:'چند گام را با هم مقایسه کن تا تناوب قانون‌ها مشخص شود.', sequence:n=>{const a=[2];for(let i=1;i<n;i++)a.push(a[i-1]+(i%2===1?2:-1));return a;} },
  { id:'shapes', title:'تکرار شکل‌ها', category:'هندسی', kind:'shapes', level:'آسان', description:'تکرار یک چرخه هندسی', rule:'دایره، مثلث، مربع و لوزی دوباره تکرار می‌شوند.', explanation:'پس از کامل شدن چرخه، همان ترتیب شکل‌ها از ابتدا تکرار می‌شود.' },
  { id:'colors', title:'توالی رنگی', category:'تصویری', kind:'colors', level:'آسان', description:'تکرار منظم رنگ‌ها', rule:'آبی، بنفش، سبز؛ سپس تکرار از ابتدا.', explanation:'رنگ‌ها هم می‌توانند یک ترتیب منظم و تکرارشونده داشته باشند.' },
  { id:'growing-dots', title:'الگوی رشد نقطه‌ای', category:'تصویری', kind:'dots', level:'متوسط', description:'افزودن یک ردیف در هر گام', rule:'تعداد نقطه‌ها ۱، ۳، ۶، ۱۰ و ... است.', explanation:'در هر گام یک نقطه بیشتر از گام قبل اضافه می‌شود؛ تعداد کل نقطه‌ها عدد مثلثی است.' },
  { id:'polygons', title:'رشد چندضلعی‌ها', category:'هندسی', kind:'polygon', level:'متوسط', description:'افزایش تعداد ضلع‌ها', rule:'از مثلث شروع می‌کنیم و هر بار یک ضلع می‌افزاییم.', explanation:'مثلث ۳ ضلع، چهارضلعی ۴ ضلع، پنج‌ضلعی ۵ ضلع و ... دارد.' },
  { id:'symmetry', title:'تقارن آینه‌ای', category:'هندسی', kind:'symmetry', level:'پیشرفته', description:'قرینه‌سازی دو سوی محور', rule:'نقطه‌های سمت راست، قرینه نقطه‌های سمت چپ‌اند.', explanation:'فاصله هر نقطه از محور با فاصله قرینه آن برابر است.' },
];

/* ------------------------------------------------------------------ */
/* نمونه‌های تعاملی — هر آیتم با کلیک بارگذاری می‌شود                  */
/* ------------------------------------------------------------------ */
const EXAMPLES: Record<string, Example[]> = {
  counting: [
    { id:'counting-2', title:'دو تا دو تا', kind:'number', numeric:[5,7,9,11,13], items:['۵','۷','۹','۱۱','۱۳'], rule:'هر بار ۲ واحد اضافه می‌شود.', explanation:'اختلاف جمله‌ها ۲ است؛ پس جمله بعدی ۱۵ می‌شود.' },
    { id:'counting-5', title:'پنج‌تا پنج‌تا', kind:'number', numeric:[10,15,20,25,30], items:['۱۰','۱۵','۲۰','۲۵','۳۰'], rule:'هر بار ۵ واحد اضافه می‌شود.', explanation:'اختلاف جمله‌ها ۵ است؛ پس جمله بعدی ۳۵ می‌شود.' },
    { id:'counting-3', title:'سه‌تا سه‌تا', kind:'number', numeric:[3,6,9,12,15], items:['۳','۶','۹','۱۲','۱۵'], rule:'هر بار ۳ واحد اضافه می‌شود.', explanation:'اختلاف جمله‌ها ۳ است؛ پس جمله بعدی ۱۸ می‌شود.' },
  ],
  odd: [
    { id:'odd-1', title:'فردهای کوچک', kind:'number', numeric:[1,3,5,7,9], items:['۱','۳','۵','۷','۹'], rule:'هر بار ۲ واحد اضافه می‌شود.', explanation:'همه اعداد فردند و فاصله ۲ دارند.' },
    { id:'odd-2', title:'فردهای دورقمی', kind:'number', numeric:[11,13,15,17,19], items:['۱۱','۱۳','۱۵','۱۷','۱۹'], rule:'هر بار ۲ واحد اضافه می‌شود.', explanation:'ادامه‌اش ۲۱ و ۲۳ است.' },
    { id:'odd-3', title:'فردهای بیست‌و...', kind:'number', numeric:[21,23,25,27,29], items:['۲۱','۲۳','۲۵','۲۷','۲۹'], rule:'هر بار ۲ واحد اضافه می‌شود.', explanation:'عدد بعدی ۳۱ است.' },
  ],
  squares: [
    { id:'sq-1', title:'مربع‌های ۱ تا ۵', kind:'number', numeric:[1,4,9,16,25], items:['۱','۴','۹','۱۶','۲۵'], rule:'جمله nام = n×n.', explanation:'۱=۱×۱، ۴=۲×۲، ۹=۳×۳ و ...' },
    { id:'sq-2', title:'مربع‌های ۶ تا ۱۰', kind:'number', numeric:[36,49,64,81,100], items:['۳۶','۴۹','۶۴','۸۱','۱۰۰'], rule:'جمله nام = n×n.', explanation:'۳۶=۶×۶، ۴۹=۷×۷ و ...' },
    { id:'sq-3', title:'مربع‌های عددهای فرد', kind:'number', numeric:[1,9,25,49,81], items:['۱','۹','۲۵','۴۹','۸۱'], rule:'مربع عددهای فرد.', explanation:'۱=۱²، ۹=۳²، ۲۵=۵² و ...' },
  ],
  triangular: [
    { id:'tri-1', title:'مثلثی‌های کوچک', kind:'number', numeric:[1,3,6,10,15], items:['۱','۳','۶','۱۰','۱۵'], rule:'هر بار عدد طبیعی بعدی اضافه می‌شود.', explanation:'۱، ۱+۲، ۱+۲+۳ و ...' },
    { id:'tri-2', title:'مثلثی‌های بزرگ‌تر', kind:'number', numeric:[21,28,36,45,55], items:['۲۱','۲۸','۳۶','۴۵','۵۵'], rule:'هر بار عدد طبیعی بعدی اضافه می‌شود.', explanation:'ادامه‌اش ۶۶ است.' },
  ],
  fibonacci: [
    { id:'fib-1', title:'فیبوناچی کلاسیک', kind:'number', numeric:[1,1,2,3,5], items:['۱','۱','۲','۳','۵'], rule:'جمع دو جمله قبلی.', explanation:'۱+۱=۲، ۱+۲=۳، ۲+۳=۵ و ...' },
    { id:'fib-2', title:'فیبوناچی با شروع ۲', kind:'number', numeric:[2,2,4,6,10], items:['۲','۲','۴','۶','۱۰'], rule:'جمع دو جمله قبلی.', explanation:'۲+۲=۴، ۲+۴=۶ و ...' },
    { id:'fib-3', title:'فیبوناچی با شروع ۳، ۴', kind:'number', numeric:[3,4,7,11,18], items:['۳','۴','۷','۱۱','۱۸'], rule:'جمع دو جمله قبلی.', explanation:'۳+۴=۷، ۴+۷=۱۱ و ...' },
  ],
  doubling: [
    { id:'dbl-1', title:'توان‌های ۲', kind:'number', numeric:[1,2,4,8,16], items:['۱','۲','۴','۸','۱۶'], rule:'هر بار ×۲.', explanation:'هر عدد دو برابر قبلی است.' },
    { id:'dbl-2', title:'شروع از ۳', kind:'number', numeric:[3,6,12,24,48], items:['۳','۶','۱۲','۲۴','۴۸'], rule:'هر بار ×۲.', explanation:'۳×۲=۶، ۶×۲=۱۲ و ...' },
    { id:'dbl-3', title:'شروع از ۵', kind:'number', numeric:[5,10,20,40,80], items:['۵','۱۰','۲۰','۴۰','۸۰'], rule:'هر بار ×۲.', explanation:'۵×۲=۱۰ و ...' },
  ],
  descending: [
    { id:'desc-1', title:'کاهش ۳تایی', kind:'number', numeric:[30,27,24,21,18], items:['۳۰','۲۷','۲۴','۲۱','۱۸'], rule:'هر بار ۳ واحد کم می‌شود.', explanation:'۳۰−۳=۲۷، ۲۷−۳=۲۴ و ...' },
    { id:'desc-2', title:'کاهش ۵تایی', kind:'number', numeric:[50,45,40,35,30], items:['۵۰','۴۵','۴۰','۳۵','۳۰'], rule:'هر بار ۵ واحد کم می‌شود.', explanation:'اختلاف ثابت منفی است.' },
    { id:'desc-3', title:'کاهش ۱۰تایی', kind:'number', numeric:[100,90,80,70,60], items:['۱۰۰','۹۰','۸۰','۷۰','۶۰'], rule:'هر بار ۱۰ واحد کم می‌شود.', explanation:'ادامه‌اش ۵۰ است.' },
  ],
  multiples: [
    { id:'mul-5', title:'مضرب‌های ۵', kind:'number', numeric:[5,10,15,20,25], items:['۵','۱۰','۱۵','۲۰','۲۵'], rule:'هر بار ۵ واحد اضافه می‌شود.', explanation:'رقم یکان ۰ یا ۵ است.' },
    { id:'mul-7', title:'مضرب‌های ۷', kind:'number', numeric:[7,14,21,28,35], items:['۷','۱۴','۲۱','۲۸','۳۵'], rule:'هر بار ۷ واحد اضافه می‌شود.', explanation:'۷×۱ تا ۷×۵.' },
    { id:'mul-9', title:'مضرب‌های ۹', kind:'number', numeric:[9,18,27,36,45], items:['۹','۱۸','۲۷','۳۶','۴۵'], rule:'هر بار ۹ واحد اضافه می‌شود.', explanation:'۹×۱ تا ۹×۵.' },
  ],
  primes: [
    { id:'pr-1', title:'اول‌های کوچک', kind:'number', numeric:[2,3,5,7,11], items:['۲','۳','۵','۷','۱۱'], rule:'هر جمله عدد اول بعدی است.', explanation:'۲، ۳، ۵، ۷، ۱۱، ۱۳، ...' },
    { id:'pr-2', title:'اول‌های میانی', kind:'number', numeric:[17,19,23,29,31], items:['۱۷','۱۹','۲۳','۲۹','۳۱'], rule:'هر جمله عدد اول بعدی است.', explanation:'بین ۱۷ و ۳۱ هیچ عدد اول دیگری نیست.' },
  ],
  alternating: [
    { id:'alt-1', title:'+۲ و −۱', kind:'number', numeric:[2,4,3,5,4], items:['۲','۴','۳','۵','۴'], rule:'یک بار +۲، بار بعد −۱.', explanation:'۲→۴ (+۲)، ۴→۳ (−۱)، ۳→۵ (+۲) و ...' },
    { id:'alt-2', title:'+۱۰ و −۵', kind:'number', numeric:[10,20,15,25,20], items:['۱۰','۲۰','۱۵','۲۵','۲۰'], rule:'یک بار +۱۰، بار بعد −۵.', explanation:'تناوب دو قانون.' },
    { id:'alt-3', title:'+۲ و −۱ از ۱', kind:'number', numeric:[1,3,2,4,3], items:['۱','۳','۲','۴','۳'], rule:'یک بار +۲، بار بعد −۱.', explanation:'ادامه‌اش ۵ است.' },
  ],
  shapes: [
    { id:'sh-1', title:'چرخه چهارشکلی', kind:'shapes', items:['دایره','مثلث','مربع','لوزی','دایره'], rule:'چهار شکل به‌ترتیب تکرار می‌شوند.', explanation:'پس از لوزی، دوباره دایره می‌آید.' },
    { id:'sh-2', title:'دو مثلث، یک مربع', kind:'shapes', items:['مثلث','مثلث','مربع','مثلث','مثلث'], rule:'الگوی «مثلث، مثلث، مربع» تکرار می‌شود.', explanation:'پس از دو مثلث، یک مربع می‌آید.' },
    { id:'sh-3', title:'یکی‌درمیان دایره و مربع', kind:'shapes', items:['دایره','مربع','دایره','مربع','دایره'], rule:'دایره و مربع یکی‌درمیان.', explanation:'الگوی تناوبی ساده.' },
  ],
  colors: [
    { id:'col-1', title:'آبی، بنفش، سبز', kind:'colors', items:['آبی','بنفش','سبز','آبی','بنفش'], rule:'سه رنگ به‌ترتیب تکرار می‌شوند.', explanation:'پس از سبز، دوباره آبی می‌آید.' },
    { id:'col-2', title:'دو سبز، یک بنفش', kind:'colors', items:['سبز','سبز','بنفش','سبز','سبز'], rule:'الگوی «سبز، سبز، بنفش» تکرار می‌شود.', explanation:'پس از دو سبز، یک بنفش.' },
    { id:'col-3', title:'یکی‌درمیان آبی و سبز', kind:'colors', items:['آبی','سبز','آبی','سبز','آبی'], rule:'آبی و سبز یکی‌درمیان.', explanation:'تناوب دو رنگ.' },
  ],
  'growing-dots': [
    { id:'dot-1', title:'مثلثی‌ها', kind:'dots', numeric:[1,3,6,10,15], items:['۱','۳','۶','۱۰','۱۵'], rule:'هر گام یک ردیف اضافه می‌شود.', explanation:'تعداد کل نقطه‌ها عدد مثلثی است.' },
    { id:'dot-2', title:'زوج‌ها', kind:'dots', numeric:[2,4,6,8,10], items:['۲','۴','۶','۸','۱۰'], rule:'هر گام ۲ نقطه اضافه می‌شود.', explanation:'آرایش مستطیلی.' },
    { id:'dot-3', title:'مربعی‌ها', kind:'dots', numeric:[1,4,9,16,25], items:['۱','۴','۹','۱۶','۲۵'], rule:'آرایش مربعی.', explanation:'n×n نقطه.' },
  ],
  polygons: [
    { id:'poly-1', title:'رشد پله‌ای ضلع', kind:'polygon', items:['مثلث','چهارضلعی','پنج‌ضلعی','شش‌ضلعی','هفت‌ضلعی'], rule:'هر بار یک ضلع اضافه می‌شود.', explanation:'۳، ۴، ۵، ۶، ۷ ضلع.' },
    { id:'poly-2', title:'پنج تا هفت ضلعی', kind:'polygon', items:['پنج‌ضلعی','شش‌ضلعی','هفت‌ضلعی'], rule:'هر بار یک ضلع اضافه می‌شود.', explanation:'۵، ۶، ۷ ضلع.' },
    { id:'poly-3', title:'فردهای ضلع‌دار', kind:'polygon', items:['مثلث','پنج‌ضلعی','هفت‌ضلعی'], rule:'هر بار دو ضلع اضافه می‌شود.', explanation:'۳، ۵، ۷ ضلع.' },
  ],
  symmetry: [
    { id:'sym-1', title:'جفت‌های متقارن', kind:'symmetry', items:['۱ جفت','۲ جفت','۳ جفت','۴ جفت','۵ جفت'], rule:'هر گام یک جفت نقطه اضافه می‌شود.', explanation:'فاصله هر نقطه از محور برابر قرینه‌اش است.' },
    { id:'sym-2', title:'پروانه', kind:'symmetry', items:['بال چپ','بال راست','بال چپ','بال راست'], rule:'قرینه‌سازی دو سوی محور.', explanation:'شکل سمت راست قرینه سمت چپ است.' },
  ],
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const CATEGORIES: { name: Category; hint: string; icon: string }[] = [
  { name:'همه', hint:'نمایش تمام الگوها', icon:'✦' },
  { name:'عددی', hint:'دنباله و رابطه عددها', icon:'۱۲۳' },
  { name:'هندسی', hint:'شکل، ضلع و تقارن', icon:'◇' },
  { name:'تصویری', hint:'رنگ و آرایش نقطه‌ها', icon:'▦' },
  { name:'ترکیبی', hint:'چند قانون در یک الگو', icon:'⇄' },
];
const COLORS = ['#2563eb','#8b5cf6','#0d9488','#f59e0b'];
const SHAPE_NAMES = ['دایره','مثلث','مربع','لوزی'];
const COLOR_NAMES = ['آبی','بنفش','سبز'];

const toEnDigits = (s: string) =>
  s.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
   .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

const isNumericItem = (s: string) => {
  const t = toEnDigits(s.trim());
  return t !== '' && !Number.isNaN(Number(t));
};

const polygonPoints = (sides: number, radius = 27) =>
  Array.from({ length: sides }, (_, i) => {
    const a = (Math.PI * 2 * i) / sides - Math.PI / 2;
    return (50 + Math.cos(a) * radius) + ',' + (42 + Math.sin(a) * radius);
  }).join(' ');

/* ------------------------------------------------------------------ */
/* Visual renderer                                                     */
/* ------------------------------------------------------------------ */
const PatternVisual: React.FC<{ index: number; kind: Kind; compact?: boolean; shapeIndex?: number }> =
  ({ index, kind, compact = false, shapeIndex }) => {
    const color = COLORS[index % COLORS.length];
    const size = compact ? 'h-10 w-12' : 'h-16 w-20';

    if (kind === 'shapes') {
      const s = (shapeIndex ?? index) % 4;
      return (
        <svg viewBox="0 0 100 84" className={size} aria-hidden="true">
          {s === 0 && <circle cx="50" cy="42" r="26" fill={color} />}
          {s === 1 && <polygon points="50,12 80,68 20,68" fill={color} />}
          {s === 2 && <rect x="24" y="16" width="52" height="52" rx="5" fill={color} />}
          {s === 3 && <polygon points="50,10 83,42 50,74 17,42" fill={color} />}
        </svg>
      );
    }
    if (kind === 'colors') {
      return (
        <div
          className={(compact ? 'h-8 w-8' : 'h-11 w-11') + ' rounded-full shadow-inner ring-4 ring-white/70'}
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
      );
    }
    if (kind === 'polygon') {
      const sides = Math.min(9, index + 3);
      return (
        <svg viewBox="0 0 100 84" className={size} aria-hidden="true">
          <polygon points={polygonPoints(sides)} fill={color + '25'} stroke={color} strokeWidth="4" />
          <text x="50" y="46" textAnchor="middle" fontSize="12" fontWeight="bold" fill="currentColor">
            {toPersianDigits(sides)}
          </text>
        </svg>
      );
    }
    if (kind === 'dots') {
      return (
        <svg viewBox="0 0 100 84" className={size} aria-hidden="true">
          {Array.from({ length: index + 1 }, (_, r) =>
            Array.from({ length: r + 1 }, (_, c) => (
              <circle key={r + '-' + c} cx={50 - r * 8 + c * 16} cy={12 + r * 17} r="5.5" fill={color} />
            ))
          )}
        </svg>
      );
    }
    if (kind === 'symmetry') {
      return (
        <svg viewBox="0 0 100 84" className={size} aria-hidden="true">
          <path d="M50 8 V76" stroke="currentColor" strokeOpacity=".35" strokeDasharray="4 4" strokeWidth="2" />
          {Array.from({ length: Math.min(4, index + 1) }, (_, i) => (
            <g key={i}>
              <circle cx={50 - (i + 1) * 9} cy={18 + i * 12} r="4.5" fill={color} />
              <circle cx={50 + (i + 1) * 9} cy={18 + i * 12} r="4.5" fill={color} />
            </g>
          ))}
        </svg>
      );
    }
    // number
    return (
      <div className="flex items-center justify-center rounded-xl bg-indigo-50 px-3 py-2 text-lg font-black text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200">
        {toPersianDigits([2, 4, 6, 8, 10][index % 5])}
      </div>
    );
  };

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */
export const PatternsLab: React.FC = () => {
  const { activeClass, notify } = useApp();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [category, setCategory] = useState<Category>('همه');
  const [activeId, setActiveId] = useState('counting');
  const [mode, setMode] = useState<'learn' | 'practice'>('learn');
  const [showAnswer, setShowAnswer] = useState(false);
  const [showRule, setShowRule] = useState(true);

  // تنظیمات تمرین
  const [level, setLevel] = useState<Level>('آسان');
  const [steps, setSteps] = useState(6);            // ۴..۸
  const [answerMode, setAnswerMode] = useState<AnswerMode>('numeric');
  const [studentAnswer, setStudentAnswer] = useState('');
  const [feedback, setFeedback] = useState<null | 'correct' | 'wrong'>(null);

  // سازنده الگو
  const [customMode, setCustomMode] = useState(false);
  const [customTitle, setCustomTitle] = useState('الگوی ساخته‌شده من');
  const [customItems, setCustomItems] = useState('۱، ۳، ۵، ۷، ۹، ۱۱');

  // وضعیت خروجی
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // بارگذاری یک نمونه تعاملی
  const [loadedExample, setLoadedExample] = useState<Example | null>(null);

  /* ---------- Derived state ---------- */
  const visible = useMemo(
    () => PATTERNS.filter(p => category === 'همه' || p.category === category),
    [category]
  );
  const active = useMemo(
    () => PATTERNS.find(p => p.id === activeId) ?? PATTERNS[0],
    [activeId]
  );

  const customValues = useMemo(
    () => customItems.split(/[،,؛;\n]+/).map(v => v.trim()).filter(Boolean).slice(0, 8),
    [customItems]
  );

  const customAllNumeric = useMemo(
    () => customValues.length > 0 && customValues.every(isNumericItem),
    [customValues]
  );
  const customKind: Kind = customAllNumeric ? 'number' : 'shapes';

  /** تشخیص ساده قانون برای الگوی عددی دلخواه */
  const customRule = useMemo(() => {
    if (!customAllNumeric || customValues.length < 2) {
      return 'قانون این الگو از روی نمونه‌ها قابل تشخیص نیست؛ آن را در کلاس بررسی کنید.';
    }
    const nums = customValues.map(v => Number(toEnDigits(v)));
    const diffs = nums.slice(1).map((n, i) => n - nums[i]);
    const constant = diffs.every(d => d === diffs[0]);
    if (constant) {
      return diffs[0] > 0
        ? `هر بار ${toPersianDigits(diffs[0])} واحد اضافه می‌شود.`
        : diffs[0] < 0
          ? `هر بار ${toPersianDigits(Math.abs(diffs[0]))} واحد کم می‌شود.`
          : 'همه جمله‌ها برابرند.';
    }
    // افزایشی با گام رشد
    const ratio = nums[1] / nums[0];
    if (nums[0] !== 0 && diffs.every((_, i) => Math.abs(nums[i + 1] / nums[i] - ratio) < 1e-9)) {
      return `هر بار در ${toPersianDigits(ratio)} ضرب می‌شود.`;
    }
    return 'قانون خطی ساده ندارد؛ ممکن است ترکیبی یا غیرخطی باشد.';
  }, [customAllNumeric, customValues]);

  /** تعداد مراحل واقعی بر اساس steps */
  const totalTiles = customMode ? Math.min(steps, Math.max(customValues.length, 2)) : steps;
  const missingIndex = totalTiles - 1;

  /** تولید دنباله الگوی فعال */
  const sequence = useMemo(() => {
    if (customMode) return [];
    if (!active.sequence) return [];
    return active.sequence(Math.max(steps, 2));
  }, [active, steps, customMode]);

  /** پاسخ درست خانه آخر */
  const correctAnswer = useMemo<string>(() => {
    if (customMode) {
      return customValues[missingIndex] ?? '';
    }
    if (active.kind === 'number') {
      const n = sequence[missingIndex];
      return n === undefined ? '' : String(n);
    }
    if (active.kind === 'shapes') return SHAPE_NAMES[missingIndex % 4];
    if (active.kind === 'colors') return COLOR_NAMES[missingIndex % 3];
    if (active.kind === 'polygon') return toPersianDigits(Math.min(9, missingIndex + 3)) + ' ضلع';
    if (active.kind === 'dots') return toPersianDigits(((missingIndex + 1) * (missingIndex + 2)) / 2) + ' نقطه';
    if (active.kind === 'symmetry') return toPersianDigits(missingIndex + 2) + ' جفت نقطه';
    return '';
  }, [active, sequence, customMode, customValues, missingIndex]);

  /** متن نمونه‌های تعاملی برای الگوی فعال */
  const examples = useMemo(() => EXAMPLES[active.id] ?? [], [active.id]);

  /* ---------- Actions ---------- */
  const choose = useCallback((id: string) => {
    setActiveId(id);
    setLoadedExample(null);
    setShowAnswer(false);
    setShowRule(true);
    setFeedback(null);
    setStudentAnswer('');
  }, []);

  const selectCategory = useCallback((value: Category) => {
    setCategory(value);
    if (value !== 'همه' && !PATTERNS.some(p => p.id === activeId && p.category === value)) {
      const first = PATTERNS.find(p => p.category === value);
      if (first) choose(first.id);
    }
  }, [activeId, choose]);

  const loadExample = useCallback((ex: Example) => {
    setLoadedExample(ex);
    setCustomMode(false);
    setShowAnswer(false);
    setFeedback(null);
    setStudentAnswer('');
    setMode('learn');
    // نمونه‌ها kind خودشان را دارند؛ برای اطمینان، active را روی الگویی با همان kind نگه می‌داریم
    // اما رندر از loadedExample استفاده می‌کند.
  }, []);

  const startPractice = useCallback(() => {
    setMode('practice');
    setShowAnswer(false);
    setFeedback(null);
    setStudentAnswer('');
  }, []);

  const checkAnswer = useCallback(() => {
    const given = studentAnswer.trim();
    if (!given) {
      setFeedback('wrong');
      return;
    }
    const normalize = (s: string) =>
      toEnDigits(s).replace(/\s+/g, '').replace(/ضلع|نقطه|جفت|پینت/g, '').trim();
    const isCorrect =
      normalize(given) === normalize(correctAnswer) ||
      normalize(given) === normalize(String(toEnDigits(correctAnswer)));
    setFeedback(isCorrect ? 'correct' : 'wrong');
    setShowAnswer(true);
  }, [studentAnswer, correctAnswer]);

  const sendPresenter = useCallback(async () => {
    if (!stageRef.current) return;
    setExporting(true);
    setExportError(null);
    try {
      const imageDataUrl = await toPng(stageRef.current, { pixelRatio: 2, backgroundColor: '#ffffff' });
      broadcastToPresenter({
        kind: 'whiteboard',
        className: activeClass?.name,
        title: 'الگوشناسی هوشمند — ' + (customMode ? customTitle : loadedExample?.title ?? active.title),
        data: { imageDataUrl },
      });
      notify('الگو برای نمایش روی پرده ارسال شد.', 'success');
    } catch {
      setExportError('ساخت تصویر برای ارائه با خطا روبه‌رو شد.');
      notify('ساخت تصویر برای ارائه با خطا روبه‌رو شد.', 'error');
    } finally {
      setExporting(false);
    }
  }, [activeClass, active.title, customMode, customTitle, loadedExample, notify]);

  const present = useCallback(() => {
    openPresenterWindow();
    void sendPresenter();
  }, [sendPresenter]);

  const saveImage = useCallback(async () => {
    if (!stageRef.current) return;
    setExporting(true);
    setExportError(null);
    try {
      const result = await exportElementToPng(stageRef.current, 'الگوشناسی-معلم-یار.png', false);
      notify(result === 'shared' ? 'تصویر آماده اشتراک‌گذاری است.' : 'تصویر الگو ذخیره شد.', 'success');
    } catch {
      setExportError('ذخیره تصویر با خطا روبه‌رو شد.');
      notify('ذخیره تصویر با خطا روبه‌رو شد.', 'error');
    } finally {
      setExporting(false);
    }
  }, [notify]);

  const resetWorkshop = useCallback(() => {
    setCategory('همه');
    setActiveId('counting');
    setMode('learn');
    setShowAnswer(false);
    setShowRule(true);
    setCustomMode(false);
    setLoadedExample(null);
    setFeedback(null);
    setStudentAnswer('');
    setLevel('آسان');
    setSteps(6);
    setAnswerMode('numeric');
    setExportError(null);
  }, []);

  /* ---------- Render helpers ---------- */
  const renderTile = (i: number) => {
    const isMissing = mode === 'practice' && i === missingIndex;
    const value = sequence[i];
    const customValue = customValues[i] ?? '';
    const exampleValue = loadedExample?.items[i] ?? '';

    let content: React.ReactNode;
    if (isMissing) {
      content = <span className="text-3xl font-black text-indigo-600 dark:text-indigo-300">؟</span>;
    } else if (loadedExample) {
      content = (
        <span className="max-w-full break-words text-center text-sm font-black text-slate-800 dark:text-white sm:text-lg">
          {exampleValue || '—'}
        </span>
      );
    } else if (customMode) {
      content = customValue ? (
        <span className="max-w-full break-words text-center text-lg font-black text-slate-800 dark:text-white sm:text-2xl">
          {customValue}
        </span>
      ) : (
        <span className="text-slate-400">—</span>
      );
    } else if (active.kind === 'number') {
      content = (
        <span className="text-xl font-black tabular-nums text-slate-800 dark:text-white sm:text-2xl">
          {toPersianDigits(value ?? 0)}
        </span>
      );
    } else {
      content = <PatternVisual index={i} kind={active.kind} />;
    }

    return (
      <div
        key={i}
        className={
          'relative flex min-h-[112px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-3 sm:min-h-[132px] sm:gap-2 sm:py-4 ' +
          (isMissing
            ? 'border-2 border-dashed border-indigo-400 bg-indigo-50/80 dark:border-indigo-600 dark:bg-indigo-950/40'
            : 'border-slate-200/90 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900')
        }
      >
        <span className="absolute right-2 top-2 text-[9px] font-bold text-slate-400">
          {toPersianDigits(i + 1)}
        </span>
        <div className="flex h-12 w-full items-center justify-center sm:h-16">{content}</div>
        <span className="text-[9px] font-bold text-slate-400 sm:text-[10px]">
          {isMissing ? 'گام بعد' : 'گام ' + toPersianDigits(i + 1)}
        </span>
        {!isMissing && active.kind === 'polygon' && !customMode && !loadedExample && (
          <span className="text-[9px] text-slate-500">{toPersianDigits(i + 3)} ضلع</span>
        )}
        {!isMissing && active.kind === 'dots' && !customMode && !loadedExample && (
          <span className="text-[9px] text-slate-500">
            {toPersianDigits(((i + 1) * (i + 2)) / 2)} نقطه
          </span>
        )}
        {isMissing && showAnswer && (
          <span className="text-[10px] font-black text-emerald-600">{toPersianDigits(correctAnswer)}</span>
        )}
      </div>
    );
  };

  const emptyState = (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40"
    >
      <AlertCircle className="h-6 w-6 text-slate-400" />
      <p className="text-xs font-bold text-slate-600 dark:text-slate-300">الگویی برای نمایش وجود ندارد.</p>
      <p className="text-[10px] text-slate-500">دسته‌بندی دیگری را انتخاب کنید یا از حالت «همه» استفاده کنید.</p>
    </div>
  );

  /* ---------- JSX ---------- */
  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-l from-slate-950 via-indigo-950 to-violet-900 p-5 text-white shadow-lg sm:p-7">
        <div className="pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-fuchsia-500/15 blur-3xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold text-indigo-100">
              <Sparkles className="h-3.5 w-3.5" />
              کارگاه تعاملی ریاضی
            </div>
            <h2 className="text-xl font-black tracking-tight sm:text-2xl">الگوشناسی هوشمند</h2>
            <p className="mt-2 max-w-xl text-xs leading-6 text-indigo-100/80 sm:text-sm">
              الگوها را مرحله‌به‌مرحله ببینید، رابطه پنهان را کشف کنید و یادگیری را به یک فعالیت کلاسی تبدیل کنید.
            </p>
          </div>
          <div className="hidden h-20 w-20 shrink-0 items-center justify-center rounded-3xl border border-white/15 bg-white/10 sm:flex">
            <Shapes className="h-10 w-10 text-indigo-100" />
          </div>
        </div>
        <div className="relative mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setMode('learn'); setShowAnswer(false); setFeedback(null); }}
            aria-pressed={mode === 'learn'}
            className={'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ' + (mode === 'learn' ? 'bg-white text-indigo-800 shadow' : 'bg-white/10 text-white hover:bg-white/15')}
          >
            <Lightbulb className="h-4 w-4" />آموزش و کشف
          </button>
          <button
            type="button"
            onClick={startPractice}
            aria-pressed={mode === 'practice'}
            className={'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ' + (mode === 'practice' ? 'bg-white text-indigo-800 shadow' : 'bg-white/10 text-white hover:bg-white/15')}
          >
            <Target className="h-4 w-4" />تمرین و حدس
          </button>
          <span className="mr-auto hidden text-[10px] text-indigo-100/60 sm:block">
            مناسب آموزش حضوری و نمایش کلاسی
          </span>
        </div>
      </section>

      {/* ۱. انتخاب دسته‌بندی */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h3 className="text-sm font-black text-slate-800 dark:text-white">۱. انتخاب دسته‌بندی</h3>
            <p className="mt-1 text-[10px] text-slate-500">برای شروع، نوع الگویی را که می‌خواهید بررسی کنید انتخاب کنید.</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-500 dark:bg-slate-800">
            {toPersianDigits(visible.length)} الگو
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {CATEGORIES.map(c => {
            const selected = category === c.name;
            const count = c.name === 'همه' ? PATTERNS.length : PATTERNS.filter(p => p.category === c.name).length;
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => selectCategory(c.name)}
                aria-pressed={selected}
                className={'group flex min-h-[82px] items-center gap-3 rounded-2xl border p-3 text-right transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:min-h-[92px] sm:flex-col sm:items-start sm:justify-between ' + (selected ? 'border-indigo-500 bg-indigo-50 shadow-sm ring-2 ring-indigo-500/10 dark:bg-indigo-950/35' : 'border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900')}
              >
                <span className={'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-black ' + (selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>
                  {c.icon}
                </span>
                <span className="min-w-0 flex-1 sm:w-full">
                  <span className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-slate-800 dark:text-white">{c.name}</span>
                    <span className="text-[10px] font-bold text-slate-400">{toPersianDigits(count)}</span>
                  </span>
                  <span className="mt-1 hidden text-[9px] text-slate-500 sm:block">{c.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ۲. انتخاب الگو */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h3 className="text-sm font-black text-slate-800 dark:text-white">۲. انتخاب الگو</h3>
            <p className="mt-1 text-[10px] text-slate-500">یک کارت را انتخاب کنید تا وارد فضای آموزش یا تمرین شوید.</p>
          </div>
          <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
            انتخاب‌شده: {customMode ? customTitle : loadedExample?.title ?? active.title}
          </span>
        </div>
        {visible.length === 0 ? emptyState : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map(p => {
              const selected = activeId === p.id && !loadedExample && !customMode;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => choose(p.id)}
                  aria-pressed={selected}
                  className={'group relative flex min-h-[112px] min-w-0 items-center gap-3 rounded-2xl border p-3 text-right transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:min-h-[122px] sm:p-4 ' + (selected ? 'border-indigo-500 bg-indigo-50/80 shadow-sm ring-2 ring-indigo-500/10 dark:bg-indigo-950/35' : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900')}
                >
                  <div className={'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ' + (selected ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800')}>
                    <PatternVisual index={PATTERNS.findIndex(x => x.id === p.id)} kind={p.kind} compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-1 text-[11px] font-extrabold text-slate-800 dark:text-white sm:text-xs">
                      {p.title}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[9px] leading-4 text-slate-500 sm:text-[10px]">
                      {p.description}
                    </p>
                    <span className={'mt-2 inline-flex rounded-md px-2 py-0.5 text-[9px] font-bold ' + (p.level === 'آسان' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : p.level === 'متوسط' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300')}>
                      {p.level}
                    </span>
                  </div>
                  {selected && (
                    <span className="absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ۳. فضای یادگیری */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h3 className="text-sm font-black text-slate-800 dark:text-white">۳. فضای یادگیری</h3>
            <p className="mt-1 text-[10px] text-slate-500">نمایش مرحله‌ها، بررسی قانون و آماده‌سازی برای ارائه.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRule(v => !v)}
              aria-label={showRule ? 'پنهان‌کردن قانون' : 'نمایش قانون'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {showRule ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showRule ? 'پنهان‌کردن قانون' : 'نمایش قانون'}
            </button>
            <button
              type="button"
              onClick={saveImage}
              disabled={exporting}
              aria-label="خروجی تصویر"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageDown className="h-3.5 w-3.5" />}
              خروجی تصویر
            </button>
            <button
              type="button"
              onClick={present}
              disabled={exporting}
              aria-label="نمایش روی پرده"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-[10px] font-extrabold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MonitorPlay className="h-3.5 w-3.5" />}
              نمایش روی پرده
            </button>
          </div>
        </div>

        {exportError && (
          <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            <AlertCircle className="h-4 w-4" />
            {exportError}
          </div>
        )}

        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
                <Puzzle className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-black text-slate-800 dark:text-white">
                  {customMode ? customTitle : loadedExample?.title ?? active.title}
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  {customMode
                    ? 'الگوی دلخواه ساخته‌شده توسط معلم'
                    : loadedExample
                      ? 'نمونه تعاملی بارگذاری‌شده'
                      : active.description}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[9px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {loadedExample ? 'نمونه' : customMode ? 'دلخواه' : active.category}
              </span>
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[9px] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                {mode === 'learn' ? 'حالت آموزش' : 'حالت تمرین'}
              </span>
            </div>
          </div>

          <div
            ref={stageRef}
            className="space-y-4 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 p-3 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/30 sm:space-y-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-extrabold text-slate-600 dark:text-slate-300">
                {loadedExample ? 'نمونه انتخاب‌شده' : customMode ? 'پیش‌نمایش الگوی شما' : 'مسیر تغییر الگو'}
              </div>
              <div className="text-[9px] text-slate-400">از راست به چپ دنبال کنید</div>
            </div>

            <div
              dir="rtl"
              className="grid gap-2 sm:gap-3"
              style={{ gridTemplateColumns: `repeat(${Math.min(totalTiles, 3)}, minmax(0,1fr))` }}
            >
              {Array.from({ length: totalTiles }, (_, i) => renderTile(i))}
            </div>

            {/* قانون */}
            {showRule && mode === 'learn' && (
              <div className="rounded-2xl border border-indigo-100 bg-white/90 p-4 dark:border-indigo-900/70 dark:bg-slate-900/90">
                <div className="flex items-center gap-2 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                  <Lightbulb className="h-4 w-4" />قانون این الگو
                </div>
                <p className="mt-2 text-sm font-black leading-7 text-slate-800 dark:text-slate-100">
                  {customMode ? customRule : loadedExample?.rule ?? active.rule}
                </p>
              </div>
            )}

            {mode === 'learn' && (
              <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="text-[10px] font-extrabold text-slate-700 dark:text-slate-200">
                  چطور الگو را کشف کنیم؟
                </div>
                <p className="mt-1.5 text-xs leading-6 text-slate-600 dark:text-slate-300">
                  {customMode
                    ? 'چند جمله اول را مقایسه کنید و اختلاف یا نسبت آن‌ها را پیدا کنید.'
                    : loadedExample?.explanation ?? active.explanation}
                </p>
              </div>
            )}

            {/* حالت تمرین: تنظیمات + پاسخ‌گویی */}
            {mode === 'practice' && (
              <div className="space-y-3 rounded-2xl border border-indigo-100 bg-white/90 p-4 dark:border-indigo-900/70 dark:bg-slate-900/90">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    سطح دشواری
                    <select
                      value={level}
                      onChange={e => setLevel(e.target.value as Level)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="آسان">آسان</option>
                      <option value="متوسط">متوسط</option>
                      <option value="پیشرفته">پیشرفته</option>
                    </select>
                  </label>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    تعداد مراحل
                    <select
                      value={steps}
                      onChange={e => setSteps(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {[4, 5, 6, 7, 8].map(n => (
                        <option key={n} value={n}>{toPersianDigits(n)} مرحله</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    نوع پاسخ
                    <select
                      value={answerMode}
                      onChange={e => setAnswerMode(e.target.value as AnswerMode)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="numeric">عددی</option>
                      <option value="text">متنی</option>
                      <option value="choice">چندگزینه‌ای</option>
                    </select>
                  </label>
                </div>

                <div>
                  <div className="text-xs font-extrabold text-slate-800 dark:text-white">
                    گام بعدی چه خواهد بود؟
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">
                    با توجه به مرحله‌های قبلی، ادامه الگو را حدس بزنید. (سطح انتخابی: {level})
                  </p>
                </div>

                {answerMode === 'choice' ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(() => {
                      const opts = new Set<string>();
                      opts.add(correctAnswer);
                      // گزینه‌های انحرافی ساده
                      const num = Number(toEnDigits(correctAnswer));
                      if (!Number.isNaN(num) && correctAnswer.trim() !== '') {
                        opts.add(String(num + 1));
                        opts.add(String(Math.max(0, num - 1)));
                        opts.add(String(num + 2));
                      } else {
                        opts.add('نامشخص');
                        opts.add('تکرار قبلی');
                        opts.add('هیچ‌کدام');
                      }
                      return Array.from(opts).slice(0, 4).map(opt => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => { setStudentAnswer(opt); setFeedback(null); }}
                          aria-pressed={studentAnswer === opt}
                          className={'rounded-xl border px-3 py-2 text-xs font-bold transition ' + (studentAnswer === opt ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200')}
                        >
                          {opt}
                        </button>
                      ));
                    })()}
                  </div>
                ) : (
                  <input
                    value={studentAnswer}
                    onChange={e => { setStudentAnswer(e.target.value); setFeedback(null); }}
                    inputMode={answerMode === 'numeric' ? 'numeric' : 'text'}
                    placeholder={answerMode === 'numeric' ? 'پاسخ را به عدد وارد کنید' : 'پاسخ را بنویسید'}
                    aria-label="پاسخ دانش‌آموز"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={checkAnswer}
                    className="rounded-xl bg-indigo-600 px-4 py-2.5 text-[11px] font-extrabold text-white transition hover:bg-indigo-700"
                  >
                    بررسی پاسخ
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowAnswer(v => !v); }}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {showAnswer ? 'پنهان‌کردن پاسخ' : 'نمایش پاسخ'}
                  </button>
                </div>

                <div aria-live="polite" role="status" className="min-h-[1.25rem]">
                  {feedback === 'correct' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-600">
                      <Check className="h-4 w-4" />آفرین! پاسخ درست است.
                    </span>
                  )}
                  {feedback === 'wrong' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-600">
                      <X className="h-4 w-4" />پاسخ درست نیست؛ دوباره تلاش کنید یا راهنما را ببینید.
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* راهنمای معلم — فقط در تمرین و در صورت نمایش قانون */}
            {mode === 'practice' && showRule && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
                <span className="font-black">راهنمای معلم: </span>
                {customMode ? customRule : loadedExample?.rule ?? active.rule}
              </div>
            )}

            {/* توضیح آموزشی پس از بررسی */}
            {feedback && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-[11px] leading-6 text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200">
                <span className="font-black">توضیح آموزشی: </span>
                {customMode
                  ? customRule
                  : loadedExample?.explanation ?? active.explanation}
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* ۴. نمونه‌های تعاملی */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h3 className="text-sm font-black text-slate-800 dark:text-white">۴. نمونه‌های تعاملی</h3>
            <p className="mt-1 text-[10px] text-slate-500">
              روی هر نمونه کلیک کنید تا در فضای یادگیری بارگذاری شود.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-violet-100 px-3 py-1 text-[10px] font-bold text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
            {toPersianDigits(examples.length)} نمونه
          </span>
        </div>

        {examples.length === 0 ? (
          <div role="status" className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-900/40">
            برای این الگو نمونه‌ای ثبت نشده است.
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {examples.map(ex => {
              const isLoaded = loadedExample?.id === ex.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => loadExample(ex)}
                  aria-pressed={isLoaded}
                  className={'group flex flex-col gap-2 rounded-2xl border p-3 text-right transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ' + (isLoaded ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-500/10 dark:bg-violet-950/30' : 'border-violet-100 bg-white hover:border-violet-300 hover:shadow-sm dark:border-violet-900/50 dark:bg-slate-900')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-slate-800 dark:text-white">
                      {ex.title}
                    </span>
                    {isLoaded && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-600 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div dir="rtl" className="flex flex-wrap items-center gap-1.5">
                    {ex.items.map((it, i) => (
                      <span
                        key={i}
                        className="inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-lg bg-violet-50 px-1.5 text-[11px] font-black text-violet-700 dark:bg-violet-950/40 dark:text-violet-200"
                      >
                        {it}
                      </span>
                    ))}
                    <span className="inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-lg border border-dashed border-violet-300 px-1.5 text-[11px] font-black text-violet-500 dark:border-violet-700">
                      ؟
                    </span>
                  </div>
                  <p className="text-[9px] leading-5 text-slate-500 dark:text-slate-400">
                    {ex.rule}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ۵. سازنده الگوی دلخواه */}
      <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900/70 dark:bg-indigo-950/20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black text-slate-800 dark:text-white">۵. سازنده الگوی دلخواه</h3>
            <p className="mt-1 text-[10px] text-slate-500">
              عنوان و عبارت‌های الگو را وارد کنید؛ پیش‌نمایش در فضای یادگیری به‌روز می‌شود.
            </p>
          </div>
          <button
            type="button"
            onClick={() => { setCustomMode(v => !v); setLoadedExample(null); setFeedback(null); setStudentAnswer(''); }}
            className="rounded-xl bg-indigo-600 px-3 py-2 text-[10px] font-extrabold text-white"
          >
            {customMode ? 'بازگشت به الگوهای آماده' : 'ساخت الگوی دلخواه'}
          </button>
        </div>

        {customMode && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300">
              عنوان الگو
              <input
                value={customTitle}
                onChange={e => setCustomTitle(e.target.value)}
                maxLength={60}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                placeholder="مثلاً شمارش پنج‌تا پنج‌تا"
              />
            </label>
            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300">
              عبارت‌های الگو (با ویرگول جدا کنید)
              <textarea
                value={customItems}
                onChange={e => setCustomItems(e.target.value)}
                rows={2}
                className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs leading-6 text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                placeholder="۱، ۳، ۵، ۷، ۹، ۱۱"
              />
            </label>
            <p className="text-[10px] leading-5 text-slate-500 sm:col-span-2">
              حداکثر ۸ مرحله پشتیبانی می‌شود. اگر همه آیتم‌ها عددی باشند، قانون افزایشی/کاهشی به‌صورت خودکار تشخیص داده می‌شود؛ در غیر این صورت به‌عنوان الگوی متنی/شکلی نمایش داده می‌شود.
            </p>
            {customValues.length > 0 && (
              <p className="text-[10px] font-bold text-indigo-700 sm:col-span-2 dark:text-indigo-300">
                تشخیص خودکار: {customAllNumeric ? 'الگوی عددی' : 'الگوی متنی/شکلی'} — {customRule}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-[10px] text-slate-500">
          <Sparkles className="h-4 w-4 text-indigo-500" />
          برای آموزش دیداری، گفت‌وگوی کلاسی و تمرین گروهی
        </div>
        <button
          type="button"
          onClick={resetWorkshop}
          className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300"
        >
          <RefreshCw className="h-3.5 w-3.5" />بازنشانی کارگاه
          <ArrowLeft className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
};

export default PatternsLab;
