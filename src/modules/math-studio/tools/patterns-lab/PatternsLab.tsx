import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Check, Eye, EyeOff, ImageDown, Lightbulb, MonitorPlay,
  Bookmark, Puzzle, RefreshCw, Shapes, Sparkles, Target, Save, Trash2
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { Card } from '../../../../sdk/ui/Primitives';
import { toPersianDigits } from '../../../../sdk/jalali';
import { exportElementToPng } from '../../../../sdk/export';
import { broadcastToPresenter, openPresenterWindow } from '../../../../core/presenter/presenterChannel';
import { useApp } from '../../../../core/context/AppContext';

type Category = 'همه' | 'عددی' | 'هندسی' | 'تصویری' | 'ترکیبی';
type Kind = 'number' | 'shapes' | 'dots' | 'polygon' | 'symmetry' | 'colors';
interface SavedPattern { id: string; title: string; items: string[]; savedAt: number; }
interface Pattern {
  id: string;
  title: string;
  category: Exclude<Category, 'همه'>;
  kind: Kind;
  level: 'آسان' | 'متوسط' | 'پیشرفته';
  description: string;
  rule: string;
  explanation: string;
  sequence?: (count: number) => number[];
}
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

  { id:'step-three', title:'افزایش سه‌تایی', category:'عددی', kind:'number', level:'آسان', description:'افزایش با گام سه‌واحدی', rule:'در هر مرحله ۳ واحد اضافه می‌شود.', explanation:'اختلاف هر دو جمله پیاپی را بررسی کن؛ اینجا فاصله همیشه ۳ است.', sequence:n=>Array.from({length:n},(_,i)=>4+i*3) },
  { id:'halving', title:'نصف‌شدن پیاپی', category:'عددی', kind:'number', level:'پیشرفته', description:'تقسیم هر جمله بر ۲', rule:'هر جمله نصف جمله قبلی است.', explanation:'در این دنباله به‌جای جمع یا تفریق، هر بار عدد قبلی را بر ۲ تقسیم می‌کنیم.', sequence:n=>Array.from({length:n},(_,i)=>64/2**i) },
  { id:'add-then-add', title:'گام‌های افزایشی', category:'عددی', kind:'number', level:'پیشرفته', description:'افزایش فاصله بین جمله‌ها', rule:'به‌ترتیب ۱، سپس ۲، سپس ۳ و ... اضافه می‌شود.', explanation:'فقط خود عددها را مقایسه نکن؛ مقدار افزایش در هر مرحله را هم بررسی کن.', sequence:n=>Array.from({length:n},(_,i)=>i*(i+1)/2+1) },
  { id:'rotating-shapes', title:'چرخش شکل‌ها', category:'هندسی', kind:'shapes', level:'متوسط', description:'تغییر جهت و تکرار شکل', rule:'شکل‌ها با ترتیب مشخص تکرار می‌شوند.', explanation:'به ترتیب شکل‌ها و جهت قرارگیری آن‌ها توجه کن.' },
  { id:'sides-growth', title:'رشد ضلع‌ها', category:'هندسی', kind:'polygon', level:'پیشرفته', description:'تغییر تعداد ضلع‌ها با گام دو', rule:'در هر مرحله دو ضلع اضافه می‌شود.', explanation:'تعداد ضلع‌ها را بشمار و اختلاف مرحله‌ها را پیدا کن.' },
  { id:'two-color', title:'تناوب دو رنگ', category:'تصویری', kind:'colors', level:'آسان', description:'یکی در میان دو رنگ', rule:'دو رنگ به‌صورت یکی‌درمیان تکرار می‌شوند.', explanation:'چرخه تکرار را پیدا کن؛ پس از رنگ دوم دوباره رنگ اول می‌آید.' },
  { id:'dot-rows', title:'ردیف‌های نقطه‌ای', category:'تصویری', kind:'dots', level:'متوسط', description:'افزودن یک نقطه در هر ردیف', rule:'هر ردیف یک نقطه بیشتر از ردیف قبل دارد.', explanation:'تعداد نقطه‌های هر ردیف را جداگانه بشمار.' },
  { id:'mixed-count', title:'تناوب جمع و تفریق', category:'ترکیبی', kind:'number', level:'متوسط', description:'ترکیب دو تغییر متوالی', rule:'یک بار ۴ واحد اضافه و بار بعد ۲ واحد کم می‌شود.', explanation:'تغییرات را به دو دسته تقسیم کن و تناوب آن‌ها را بررسی کن.', sequence:n=>{const a=[3];for(let i=1;i<n;i++)a.push(a[i-1]+(i%2===1?4:-2));return a;} },
  { id:'mixed-shapes', title:'ترکیب شکل و عدد', category:'ترکیبی', kind:'shapes', level:'پیشرفته', description:'پیوند تعداد و ترتیب شکل‌ها', rule:'چرخه شکل‌ها تکرار می‌شود و تعداد آن‌ها افزایش می‌یابد.', explanation:'هم‌زمان به نوع شکل و تعداد تکرار آن توجه کن.' },
];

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
function polygonPoints(sides:number,radius=27){
  return Array.from({length:sides},(_,i)=>{
    const a=Math.PI*2*i/sides-Math.PI/2;
    return (50+Math.cos(a)*radius)+','+(42+Math.sin(a)*radius);
  }).join(' ');
}

const PatternVisual:React.FC<{index:number;kind:Kind;compact?:boolean}> = ({index,kind,compact=false}) => {
  const color=COLORS[index%COLORS.length];
  const size=compact?'h-10 w-12':'h-16 w-20';
  if(kind==='shapes'){
    const s=index%4;
    return <svg viewBox="0 0 100 84" className={size}>
      {s===0&&<circle cx="50" cy="42" r="26" fill={color}/>}
      {s===1&&<polygon points="50,12 80,68 20,68" fill={color}/>}
      {s===2&&<rect x="24" y="16" width="52" height="52" rx="5" fill={color}/>}
      {s===3&&<polygon points="50,10 83,42 50,74 17,42" fill={color}/>}
    </svg>;
  }
  if(kind==='colors')return <div className={(compact?'h-8 w-8':'h-11 w-11')+' rounded-full shadow-inner ring-4 ring-white/70'} style={{backgroundColor:color}}/>;
  if(kind==='polygon')return <svg viewBox="0 0 100 84" className={size}><polygon points={polygonPoints(Math.min(9,index+3))} fill={color+'25'} stroke={color} strokeWidth="4"/><text x="50" y="46" textAnchor="middle" fontSize="12" fontWeight="bold" fill="currentColor">{toPersianDigits(index+3)}</text></svg>;
  if(kind==='dots')return <svg viewBox="0 0 100 84" className={size}>{Array.from({length:index+1},(_,r)=>Array.from({length:r+1},(_,c)=><circle key={r+'-'+c} cx={50-r*8+c*16} cy={12+r*17} r="5.5" fill={color}/>))}</svg>;
  if(kind==='symmetry')return <svg viewBox="0 0 100 84" className={size}><path d="M50 8 V76" stroke="currentColor" strokeOpacity=".35" strokeDasharray="4 4" strokeWidth="2"/>{Array.from({length:index+2},(_,i)=><g key={i}><circle cx={50-(i+1)*9} cy={18+i*12} r="4.5" fill={color}/><circle cx={50+(i+1)*9} cy={18+i*12} r="4.5" fill={color}/></g>)}</svg>;
  return <div className="flex items-center justify-center rounded-xl bg-indigo-50 px-3 py-2 text-lg font-black text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200">{toPersianDigits([2,4,6,8,10][index%5])}</div>;
};

export const PatternsLab:React.FC = () => {
  const {activeClass,notify}=useApp();
  const stageRef=useRef<HTMLDivElement|null>(null);
  const [category,setCategory]=useState<Category>('همه');
  const [activeId,setActiveId]=useState('counting');
  const [mode,setMode]=useState<'learn'|'practice'>('learn');
  const [showAnswer,setShowAnswer]=useState(false);
  const [showRule,setShowRule]=useState(true);
  const [customMode,setCustomMode]=useState(false);
  const [customTitle,setCustomTitle]=useState('الگوی ساخته‌شده من');
  const [customItems,setCustomItems]=useState('۱، ۳، ۵، ۷، ۹، ۱۱');
  const [savedPatterns,setSavedPatterns]=useState<SavedPattern[]>(()=>{
    try {
      const raw=localStorage.getItem('moallemyar-patterns-saved-v1');
      return raw?JSON.parse(raw) as SavedPattern[]:[];
    } catch { return []; }
  });
  useEffect(()=>{
    try { localStorage.setItem('moallemyar-patterns-saved-v1',JSON.stringify(savedPatterns)); }
    catch { notify('ذخیره الگوها در این مرورگر ممکن نیست.','error'); }
  },[savedPatterns,notify]);
  const customValues=useMemo(()=>customItems.split(/[،,؛;\n]+/).map(v=>v.trim()).filter(Boolean).slice(0,6),[customItems]);
  const visible=useMemo(()=>PATTERNS.filter(p=>category==='همه'||p.category===category),[category]);
  const active=PATTERNS.find(p=>p.id===activeId)??PATTERNS[0];
  const sequence=active.sequence?.(6)??[];
  const nextNumber=sequence[5];
  const nextLabel=active.kind==='shapes'?SHAPE_NAMES[5%4]:active.kind==='colors'?COLOR_NAMES[5%3]:active.kind==='polygon'?'هشت‌ضلعی':active.kind==='dots'?'۲۱ نقطه':active.kind==='symmetry'?'۷ جفت نقطه':String(nextNumber??'');

  const saveCustomPattern=()=>{
    const title=customTitle.trim();
    const items=customValues;
    if(!title){notify('برای الگو یک عنوان بنویسید.','warn');return;}
    if(items.length<2){notify('برای ذخیره الگو دست‌کم دو مرحله وارد کنید.','warn');return;}
    const saved:SavedPattern={id:`custom-${Date.now()}`,title,items:[...items],savedAt:Date.now()};
    setSavedPatterns(current=>[saved,...current]);
    notify('الگوی دلخواه ذخیره شد.','success');
  };
  const loadCustomPattern=(pattern:SavedPattern)=>{
    setCustomTitle(pattern.title);
    setCustomItems(pattern.items.join('، '));
    setCustomMode(true);
    setMode('learn');
    setShowAnswer(false);
    notify('الگوی ذخیره‌شده بارگذاری شد.','success');
  };
  const deleteCustomPattern=(id:string)=>{
    setSavedPatterns(current=>current.filter(item=>item.id!==id));
    notify('الگوی ذخیره‌شده حذف شد.','success');
  };
  const choose=(id:string)=>{setActiveId(id);setShowAnswer(false);setShowRule(true);};
  const selectCategory=(value:Category)=>{
    setCategory(value);
    if(value!=='همه'&&!PATTERNS.some(p=>p.id===activeId&&p.category===value)){
      const first=PATTERNS.find(p=>p.category===value);
      if(first)choose(first.id);
    }
  };
  const sendPresenter=async()=>{
    if(!stageRef.current)return;
    try{
      const imageDataUrl=await toPng(stageRef.current,{pixelRatio:2,backgroundColor:'#ffffff'});
      broadcastToPresenter({kind:'whiteboard',className:activeClass?.name,title:'الگوشناسی هوشمند — '+(customMode?customTitle:active.title),data:{imageDataUrl}});
      notify('الگو برای نمایش روی پرده ارسال شد.','success');
    }catch{notify('ساخت تصویر برای ارائه با خطا روبه‌رو شد.','error');}
  };
  const present=()=>{openPresenterWindow();void sendPresenter();};
  const saveImage=async()=>{
    if(!stageRef.current)return;
    const result=await exportElementToPng(stageRef.current,'الگوشناسی-معلم-یار.png',false);
    notify(result==='shared'?'تصویر آماده اشتراک‌گذاری است.':'تصویر الگو ذخیره شد.','success');
  };
  const tile=(i:number)=>{
    const value=sequence[i];
    const customValue=customValues[i]??'';
    const isMissing=mode==='practice'&&i===5;
    return <div key={i} className={'relative flex min-h-[112px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-3 sm:min-h-[132px] sm:gap-2 sm:py-4 '+(isMissing?'border-2 border-dashed border-indigo-400 bg-indigo-50/80 dark:border-indigo-600 dark:bg-indigo-950/40':'border-slate-200/90 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900')}>
      <span className="absolute right-2 top-2 text-[9px] font-bold text-slate-400">{toPersianDigits(i+1)}</span>
      <div className="flex h-12 w-full items-center justify-center sm:h-16">
        {isMissing
          ? <span className="text-3xl font-black text-indigo-600 dark:text-indigo-300">؟</span>
          : customMode
            ? <span className="max-w-full break-words text-center text-lg font-black text-slate-800 dark:text-white sm:text-2xl">{customValue||'—'}</span>
            : active.kind==='number'
              ? <span className="text-xl font-black tabular-nums text-slate-800 dark:text-white sm:text-2xl">{toPersianDigits(value??0)}</span>
              : <PatternVisual index={i} kind={active.kind}/>}
      </div>
      <span className="text-[9px] font-bold text-slate-400 sm:text-[10px]">{isMissing?'گام بعد':'گام '+toPersianDigits(i+1)}</span>
      {active.kind==='polygon'&&!isMissing&&<span className="text-[9px] text-slate-500">{toPersianDigits(i+3)} ضلع</span>}
      {active.kind==='dots'&&!isMissing&&<span className="text-[9px] text-slate-500">{toPersianDigits(((i+1)*(i+2))/2)} نقطه</span>}
      {isMissing&&showAnswer&&<span className="text-[10px] font-black text-emerald-600">{toPersianDigits(nextLabel)}</span>}
    </div>;
  };

  return <div className="space-y-5">
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-l from-slate-950 via-indigo-950 to-violet-900 p-5 text-white shadow-lg sm:p-7">
      <div className="pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-fuchsia-500/15 blur-3xl"/>
      <div className="relative flex items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold text-indigo-100"><Sparkles className="h-3.5 w-3.5"/>کارگاه تعاملی ریاضی</div>
          <h2 className="text-xl font-black tracking-tight sm:text-2xl">الگوشناسی هوشمند</h2>
          <p className="mt-2 max-w-xl text-xs leading-6 text-indigo-100/80 sm:text-sm">الگوها را مرحله‌به‌مرحله ببینید، رابطه پنهان را کشف کنید و یادگیری را به یک فعالیت کلاسی تبدیل کنید.</p>
        </div>
        <div className="hidden h-20 w-20 shrink-0 items-center justify-center rounded-3xl border border-white/15 bg-white/10 sm:flex"><Shapes className="h-10 w-10 text-indigo-100"/></div>
      </div>
      <div className="relative mt-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={()=>{setMode('learn');setShowAnswer(false);}} className={'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition '+(mode==='learn'?'bg-white text-indigo-800 shadow':'bg-white/10 text-white hover:bg-white/15')}><Lightbulb className="h-4 w-4"/>آموزش و کشف</button>
        <button type="button" onClick={()=>{setMode('practice');setShowAnswer(false);}} className={'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition '+(mode==='practice'?'bg-white text-indigo-800 shadow':'bg-white/10 text-white hover:bg-white/15')}><Target className="h-4 w-4"/>تمرین و حدس</button>
        <span className="mr-auto hidden text-[10px] text-indigo-100/60 sm:block">مناسب آموزش حضوری و نمایش کلاسی</span>
      </div>
    </section>

    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div><h3 className="text-sm font-black text-slate-800 dark:text-white">۳. فضای یادگیری</h3><p className="mt-1 text-[10px] text-slate-500">نمایش مرحله‌ها، بررسی قانون و آماده‌سازی برای ارائه.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={()=>setShowRule(v=>!v)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">{showRule?<EyeOff className="h-3.5 w-3.5"/>:<Eye className="h-3.5 w-3.5"/>}{showRule?'پنهان‌کردن قانون':'نمایش قانون'}</button>
          <button type="button" onClick={saveImage} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"><ImageDown className="h-3.5 w-3.5"/>خروجی تصویر</button>
          <button type="button" onClick={present} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-[10px] font-extrabold text-white shadow-sm transition hover:bg-indigo-700"><MonitorPlay className="h-3.5 w-3.5"/>نمایش روی پرده</button>
        </div>
      </div>

      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900/70 dark:bg-indigo-950/20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-xs font-black text-slate-800 dark:text-white">سازنده الگوی دلخواه</h4><p className="mt-1 text-[10px] text-slate-500">عنوان و عبارت‌های الگو را وارد کنید؛ پیش‌نمایش در فضای یادگیری به‌روز می‌شود.</p></div><button type="button" onClick={()=>setCustomMode(v=>!v)} className="rounded-xl bg-indigo-600 px-3 py-2 text-[10px] font-extrabold text-white">{customMode?'بازگشت به الگوهای آماده':'ساخت الگوی دلخواه'}</button></div>
        {customMode&&<div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300">عنوان الگو<input value={customTitle} onChange={e=>setCustomTitle(e.target.value)} maxLength={60} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" placeholder="مثلاً شمارش پنج‌تا پنج‌تا"/></label>
            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300">عبارت‌های الگو (با ویرگول جدا کنید)<textarea value={customItems} onChange={e=>setCustomItems(e.target.value)} rows={2} className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs leading-6 text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" placeholder="۱، ۳، ۵، ۷، ۹، ۱۱"/></label>
            <p className="text-[10px] leading-5 text-slate-500 sm:col-span-2">مرحله‌ها را با ویرگول یا رفتن به خط بعد جدا کنید. عدد، واژه، نماد و ایموجی قابل استفاده است.</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500">{savedPatterns.length?toPersianDigits(savedPatterns.length)+' الگوی ذخیره‌شده':'هنوز الگویی ذخیره نکرده‌اید.'}</span>
            <button type="button" onClick={saveCustomPattern} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-[10px] font-extrabold text-white hover:bg-emerald-700"><Save className="h-3.5 w-3.5"/>ذخیره این الگو</button>
          </div>
          {savedPatterns.length>0&&<div className="space-y-2 border-t border-indigo-100 pt-3 dark:border-indigo-900/60">
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-700 dark:text-slate-200"><Bookmark className="h-3.5 w-3.5"/>الگوهای ذخیره‌شده</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {savedPatterns.map(pattern=><div key={pattern.id} className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <button type="button" onClick={()=>loadCustomPattern(pattern)} className="min-w-0 flex-1 text-right"><span className="block truncate text-[11px] font-extrabold text-slate-800 dark:text-white">{pattern.title}</span><span className="mt-1 block truncate text-[9px] text-slate-500">{pattern.items.join('، ')}</span></button>
                <button type="button" onClick={()=>deleteCustomPattern(pattern.id)} aria-label={'حذف '+pattern.title} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"><Trash2 className="h-3.5 w-3.5"/></button>
              </div>)}
            </div>
          </div>}
        </div>}
      </div>
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
          <div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><Puzzle className="h-5 w-5"/></span><div className="min-w-0"><div className="truncate text-sm font-black text-slate-800 dark:text-white">{customMode?customTitle:active.title}</div><p className="mt-1 text-[10px] text-slate-500">{customMode?'الگوی دلخواه ساخته‌شده توسط معلم':active.description}</p></div></div>
          <div className="flex shrink-0 items-center gap-2"><span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[9px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{active.category}</span><span className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[9px] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">{mode==='learn'?'حالت آموزش':'حالت تمرین'}</span></div>
        </div>

        <div ref={stageRef} className="space-y-4 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 p-3 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/30 sm:space-y-5 sm:p-6">
          <div className="flex items-center justify-between gap-2"><div className="text-[10px] font-extrabold text-slate-600 dark:text-slate-300">{customMode?'پیش‌نمایش الگوی شما':'مسیر تغییر الگو'}</div><div className="text-[9px] text-slate-400">از راست به چپ دنبال کنید</div></div>
          <div dir="rtl" className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">{Array.from({length:6},(_,i)=>tile(i))}</div>
          {mode==='learn'&&showRule&&<div className="rounded-2xl border border-indigo-100 bg-white/90 p-4 dark:border-indigo-900/70 dark:bg-slate-900/90"><div className="flex items-center gap-2 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300"><Lightbulb className="h-4 w-4"/>قانون این الگو</div><p className="mt-2 text-sm font-black leading-7 text-slate-800 dark:text-slate-100">{active.rule}</p></div>}
          {mode==='learn'&&<div className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"><div className="text-[10px] font-extrabold text-slate-700 dark:text-slate-200">چطور الگو را کشف کنیم؟</div><p className="mt-1.5 text-xs leading-6 text-slate-600 dark:text-slate-300">{active.explanation}</p></div>}
          {mode==='practice'&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-white/90 p-4 dark:border-indigo-900/70 dark:bg-slate-900/90"><div><div className="text-xs font-extrabold text-slate-800 dark:text-white">گام بعدی چه خواهد بود؟</div><p className="mt-1 text-[10px] text-slate-500">با توجه به مرحله‌های قبلی، ادامه الگو را حدس بزنید.</p></div><button type="button" onClick={()=>setShowAnswer(v=>!v)} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-[11px] font-extrabold text-white transition hover:bg-indigo-700">{showAnswer?'پنهان‌کردن پاسخ':'بررسی پاسخ'}</button></div>}
          {mode==='practice'&&showRule&&<div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100"><span className="font-black">راهنمای معلم: </span>{active.rule}</div>}
        </div>
      </Card>
    </section>


    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3 px-1">
        <div><h3 className="text-sm font-black text-slate-800 dark:text-white">۱. انتخاب دسته‌بندی</h3><p className="mt-1 text-[10px] text-slate-500">برای شروع، نوع الگویی را که می‌خواهید بررسی کنید انتخاب کنید.</p></div>
        <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-500 dark:bg-slate-800">{toPersianDigits(visible.length)} الگو</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {CATEGORIES.map(c=>{
          const selected=category===c.name;
          const count=c.name==='همه'?PATTERNS.length:PATTERNS.filter(p=>p.category===c.name).length;
          return <button key={c.name} type="button" onClick={()=>selectCategory(c.name)} className={'group flex min-h-[82px] items-center gap-3 rounded-2xl border p-3 text-right transition sm:min-h-[92px] sm:flex-col sm:items-start sm:justify-between '+(selected?'border-indigo-500 bg-indigo-50 shadow-sm ring-2 ring-indigo-500/10 dark:bg-indigo-950/35':'border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900')}>
            <span className={'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-black '+(selected?'bg-indigo-600 text-white':'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{c.icon}</span>
            <span className="min-w-0 flex-1 sm:w-full"><span className="flex items-center justify-between gap-1"><span className="text-xs font-extrabold text-slate-800 dark:text-white">{c.name}</span><span className="text-[10px] font-bold text-slate-400">{toPersianDigits(count)}</span></span><span className="mt-1 hidden text-[9px] text-slate-500 sm:block">{c.hint}</span></span>
          </button>;
        })}
      </div>
    </section>

    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3 px-1">
        <div><h3 className="text-sm font-black text-slate-800 dark:text-white">۲. انتخاب الگو</h3><p className="mt-1 text-[10px] text-slate-500">یک کارت را انتخاب کنید تا وارد فضای آموزش یا تمرین شوید.</p></div>
        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300">انتخاب‌شده: {active.title}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {visible.map(p=>{
          const selected=activeId===p.id;
          return <button key={p.id} type="button" onClick={()=>choose(p.id)} aria-pressed={selected} className={'group relative flex min-h-[112px] min-w-0 items-center gap-3 rounded-2xl border p-3 text-right transition sm:min-h-[122px] sm:p-4 '+(selected?'border-indigo-500 bg-indigo-50/80 shadow-sm ring-2 ring-indigo-500/10 dark:bg-indigo-950/35':'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900')}>
            <div className={'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl '+(selected?'bg-white dark:bg-slate-900':'bg-slate-50 dark:bg-slate-800')}><PatternVisual index={PATTERNS.findIndex(x=>x.id===p.id)} kind={p.kind} compact/></div>
            <div className="min-w-0 flex-1"><div className="line-clamp-1 text-[11px] font-extrabold text-slate-800 dark:text-white sm:text-xs">{p.title}</div><p className="mt-1 line-clamp-2 text-[9px] leading-4 text-slate-500 sm:text-[10px]">{p.description}</p><span className={'mt-2 inline-flex rounded-md px-2 py-0.5 text-[9px] font-bold '+(p.level==='آسان'?'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300':p.level==='متوسط'?'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300':'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300')}>{p.level}</span></div>
            {selected&&<span className="absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white"><Check className="h-3 w-3"/></span>}
          </button>;
        })}
      </div>
    </section>

    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2 text-[10px] text-slate-500"><Sparkles className="h-4 w-4 text-indigo-500"/>برای آموزش دیداری، گفت‌وگوی کلاسی و تمرین گروهی</div>
      <button type="button" onClick={()=>{choose('counting');setCategory('همه');setMode('learn');setShowAnswer(false);}} className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300"><RefreshCw className="h-3.5 w-3.5"/>بازنشانی کارگاه<ArrowLeft className="h-3 w-3"/></button>
    </div>
  </div>;
};

export default PatternsLab;
