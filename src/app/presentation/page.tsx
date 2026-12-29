'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, BookA, BookOpen, Bookmark, Building2,
  Check, CheckCircle2, ChevronDown, Database, Download, Eye, FileCheck2,
  FileText, FolderTree, Gauge, GraduationCap, HardDrive, Heart, Home,
  LibraryBig, LockKeyhole, Mail, MessageCircle, Network, Newspaper, Rss,
  Search, ShieldCheck, Sparkles, Users, Workflow, Wrench, Printer
} from 'lucide-react';

type Service = { group: string; title: string; description: string; who: string; icon: LucideIcon; status: string };
const services: Service[] = [
  {group:'البحث والوصول',title:'البحث العربي',description:'بحث في العناوين والمؤلفين والكلمات المفتاحية، مع معالجة اختلافات الهمزة والتشكيل والتاء المربوطة والياء.',who:'الطلاب والباحثون',icon:Search,status:'متاح'},
  {group:'البحث والوصول',title:'التصفح المؤسسي',description:'الوصول للمواد عبر الجامعة ثم الكلية ثم القسم، أو حسب المجموعات العلمية التسع.',who:'جميع الزوار',icon:FolderTree,status:'متاح'},
  {group:'البحث والوصول',title:'صفحة المادة العلمية',description:'عرض العنوان والمؤلف والسنة والملخص والكلمات المفتاحية والقسم، مع بيان نوع الإتاحة وروابط الملف المسموح بها.',who:'الطلاب والباحثون',icon:FileText,status:'متاح'},
  {group:'البحث والوصول',title:'بيانات الاستشهاد والفهرسة',description:'بيانات وصفية ووسوم استشهادية وبيانات منظمة تساعد محركات البحث والخدمات العلمية على فهم المادة.',who:'الباحثون والمكتبات',icon:BookOpen,status:'متاح'},
  {group:'الإيداع وإدارة المواد',title:'إيداع مادة علمية',description:'نموذج لإدخال البيانات الوصفية، واختيار الكلية والقسم والمجموعة، وإرفاق PDF مع إقرار حقوق الملكية.',who:'رافع المواد والباحث',icon:Download,status:'متاح'},
  {group:'الإيداع وإدارة المواد',title:'التحقق من ملف PDF',description:'التحقق من امتداد الملف وتوقيعه الفعلي وحد الحجم المسموح به في نموذج الإيداع (50 ميجابايت).',who:'رافع المواد',icon:FileCheck2,status:'متاح'},
  {group:'الإيداع وإدارة المواد',title:'المراجعة قبل النشر',description:'تنتقل المادة للمراجعة، ثم يعتمدها المراجع أو يرفضها. الاعتماد يغيّر حالة النشر فقط ولا يمنح حق تعديل بياناتها.',who:'المراجع ومدير النطاق',icon:CheckCircle2,status:'متاح'},
  {group:'الإيداع وإدارة المواد',title:'مستويات الإتاحة',description:'تمييز المواد المفتوحة، والمقيدة للمستخدمين المسجلين، والمواد التي تعرض بياناتها الوصفية فقط.',who:'الإدارة والباحثون',icon:LockKeyhole,status:'متاح'},
  {group:'المكتبة الشخصية',title:'المفضلة',description:'حفظ المواد المفضلة في حساب المستخدم للرجوع إليها لاحقًا.',who:'المستخدم المسجل',icon:Heart,status:'متاح'},
  {group:'المكتبة الشخصية',title:'قائمة القراءة',description:'إضافة المادة إلى قائمة قراءة لاحقة على الجهاز، مع متابعة ما يريد الباحث مراجعته.',who:'الزائر والباحث',icon:Bookmark,status:'متاح'},
  {group:'المكتبة الشخصية',title:'المشاهدة والتنزيل',description:'تسجيل المشاهدات والتنزيلات المتاحة للمادة، واستخدامها في الإحصاءات والترتيب.',who:'الإدارة والباحثون',icon:Eye,status:'متاح'},
  {group:'الإدارة والحوكمة',title:'إدارة الكليات والأقسام',description:'إضافة كلية أو قسم، وتعديل الاسم والترتيب، وأرشفة الجهة واستعادتها. الحذف النهائي الآمن محصور في الجهة الفارغة وبصلاحية المالك.',who:'المالك ومديرو النطاق المخولون',icon:Network,status:'متاح'},
  {group:'الإدارة والحوكمة',title:'إدارة الأعضاء والأدوار',description:'البحث عن المستخدم، وإسناد دور داخل نطاق كلية أو قسم، مع تخصيص فردي للصلاحيات وفق التفويض.',who:'المالك ومديرو الأعضاء المخولون',icon:Users,status:'متاح'},
  {group:'الإدارة والحوكمة',title:'سجل تدقيق الصلاحيات',description:'متابعة تغييرات الأدوار والتخصيصات الإدارية المسجلة، مع حماية حساب المالك والعمليات الحساسة.',who:'المالك والإدارة المخولة',icon:ShieldCheck,status:'متاح'},
  {group:'الإدارة والحوكمة',title:'لوحة الإحصائيات',description:'إجماليات المواد والمنشور والمعلّق، والمشاهدات والتنزيلات والتوزيع حسب المجموعات، وفق نطاق الإحصائيات الممنوح.',who:'المالك ومدير الإحصائيات',icon:Gauge,status:'متاح'},
  {group:'الإدارة والحوكمة',title:'تقرير جودة البيانات',description:'كشف الحقول الوصفية الناقصة مثل المؤلف والملخص والكلمات المفتاحية والسنة والناشر؛ التقرير للقراءة ولا يغير السجلات تلقائيًا.',who:'المراجع ومدير المواد',icon:CheckCircle2,status:'متاح'},
  {group:'إدارة المحتوى',title:'الأخبار',description:'صفحة للأخبار المهنية ومتابعة التطورات المتعلقة بالمكتبات والمعلومات.',who:'الزوار ومحررو المحتوى',icon:Newspaper,status:'متاح'},
  {group:'إدارة المحتوى',title:'الموارد العلمية',description:'أدلة ومعايير وروابط لقواعد بيانات وأدوات مرجعية مفتوحة.',who:'الطلاب والباحثون',icon:LibraryBig,status:'متاح'},
  {group:'إدارة المحتوى',title:'قاموس المكتبات والمعلومات',description:'مصطلحات عربية وإنجليزية في الفهرسة والرقمنة والبيانات الوصفية والمستودعات.',who:'الطلاب والباحثون',icon:BookA,status:'متاح'},
  {group:'إدارة المحتوى',title:'سير عمل المحتوى التحريري',description:'مسودة ثم مراجعة ثم نشر أو أرشفة، مع أدوار منفصلة للمحرر ومسؤول النشر ومدير المحتوى وسجل نشاط.',who:'فريق المحتوى',icon:Workflow,status:'جاهز للإدارة'},
  {group:'أدوات الباحث',title:'منشئ الاستشهادات',description:'تنسيق بيانات الكتاب أو المقال أو المصدر الإلكتروني بصيغ APA المبسطة وBibTeX وRIS.',who:'الباحثون',icon:FileText,status:'متاح'},
  {group:'أدوات الباحث',title:'منظم قائمة المراجع',description:'تجميع الاستشهادات ونسخها أو تنزيل قائمة مراجع نصية.',who:'الباحثون',icon:BookOpen,status:'متاح'},
  {group:'أدوات الباحث',title:'استخراج كلمات مفتاحية أولية',description:'تحليل النص الذي يدخله المستخدم محليًا في المتصفح، وحساب الكلمات المتكررة بعد استبعاد الكلمات الشائعة.',who:'الباحثون',icon:Search,status:'متاح محليًا'},
  {group:'أدوات الباحث',title:'هيكل إرشادي لخطة البحث',description:'توليد قالب منظم للمقدمة والمشكلة والأهداف والتساؤلات والمنهج والجدول الزمني والمراجع الأولية.',who:'الباحثون',icon:GraduationCap,status:'متاح محليًا'},
  {group:'المساعد الذكي',title:'مساعد المستودع',description:'يساعد في شرح مصطلحات وتوجيه البحث، ويستحضر مواد فعلية مطابقة من قاعدة المستودع عند توافرها.',who:'الطلاب والزوار',icon:Sparkles,status:'متاح بحدود استخدام'},
  {group:'المساعد الذكي',title:'الحماية من الاستخدام المفرط',description:'سقف يومي للزائر والشبكة والمنصة، وحد لحجم السؤال ومعدل الطلبات؛ وعند بلوغ السقف يعرض النظام روابط بحث بدل تجاوز الحصة.',who:'حماية الخدمة والجميع',icon:ShieldCheck,status:'متاح'},
  {group:'التكامل والنشر العلمي',title:'OAI-PMH 2.0',description:'واجهة حصاد تدعم Identify وListMetadataFormats وListSets وGetRecord وListIdentifiers وListRecords بصيغة Dublin Core oai_dc.',who:'المستودعات ومحركات الحصاد',icon:Network,status:'متاح'},
  {group:'التكامل والنشر العلمي',title:'RSS وخرائط الموقع',description:'تغذية RSS للمواد المنشورة، وخريطة sitemap.xml وملف robots.txt لمساعدة محركات البحث في اكتشاف المحتوى العام.',who:'الباحثون ومحركات البحث',icon:Rss,status:'متاح'},
  {group:'التكامل والنشر العلمي',title:'بيانات صفحات المواد',description:'صفحات مفهرسة ببيانات وصفية وعناوين وصفية للمواد المنشورة، مع عدم فهرسة المواد غير المعتمدة.',who:'محركات البحث والباحثون',icon:FileCheck2,status:'متاح'},
  {group:'الاستمرارية والأمان',title:'التحقق من الحساب',description:'إنشاء الحساب وتسجيل الدخول واستعادة كلمة المرور ورسائل تأكيد البريد مع اختبار تحقق أمني.',who:'كل مستخدم مسجل',icon:LockKeyhole,status:'متاح'},
  {group:'الاستمرارية والأمان',title:'سياسات صلاحيات قاعدة البيانات',description:'تطبيق التحقق على مستوى قاعدة البيانات والنطاق؛ إخفاء الأزرار في الواجهة وحده ليس أساس الحماية.',who:'كل الحسابات',icon:ShieldCheck,status:'متاح'},
  {group:'الاستمرارية والأمان',title:'سياسات الاستخدام والخصوصية والتواصل',description:'صفحات توضح سياسة الاستخدام والخصوصية وقنوات التواصل مع إدارة المستودع.',who:'جميع الزوار',icon:Mail,status:'متاح'},
  {group:'الاستمرارية والأمان',title:'تجربة الهاتف والعمل عند انقطاع الاتصال',description:'تصميم متجاوب، وصفحة Offline وقواعد تخزين مؤقت محدودة للقشرة والصفحات العامة؛ لا تحفظ لوحة الإدارة أو الطلبات الحساسة دون اتصال.',who:'زوار الهاتف',icon:Home,status:'متاح بحدود'},
];

const roleInfo = {
  member: {label:'زائر / عضو عادي',scope:'المواد العامة وما يسمح به تسجيل الدخول',desc:'الوصول الأساسي للمستودع دون صلاحيات إدارية أو تحريرية.',yes:['البحث والتصفح وفتح المواد المفتوحة','فتح المواد المقيدة إذا سمحت سياسة الإتاحة وكان الحساب مسجلًا','استخدام المفضلة وقائمة القراءة'],no:'لا يودع مواد ولا يراجعها ولا يدير أعضاء أو أقسامًا ولا ينشر محتوى.'},
  owner: {label:'مالك المنصة',scope:'كل الجامعة',desc:'الإشراف الكامل وإدارة الهيكل وتعيين المسؤولين والتخصيصات والصلاحيات الحساسة وسجل التدقيق.',yes:['إدارة جميع الكليات والأقسام','إدارة الأعضاء والأدوار والتخصيصات','إدارة المواد والمراجعة والنشر','إدارة المحتوى والإحصائيات','الاستعادة والحذف النهائي الآمن ضمن شروطه'],no:'حساب المالك محمي ولا يلغى بواسطة مدير آخر.'},
  admin: {label:'مدير كلية / قسم',scope:'النطاق المسند والأقسام التابعة وفق التفويض',desc:'قالب المدير يركز على إدارة المواد والأعضاء والهيكل والإحصاءات داخل نطاقه. الصلاحيات النهائية تتأثر بالتخصيص الفردي.',yes:['عرض وإدارة المواد داخل النطاق','الإيداع والمراجعة والاعتماد والرفض','إدارة مجموعات المواد','إضافة/تعديل جهات فرعية في حدود الصلاحية','عرض الأعضاء وإسناد أدوار مسموحة'],no:'لا يحصل تلقائيًا على إدارة صلاحيات النظام العامة أو الحذف النهائي أو الأرشفة/الاستعادة.'},
  moderator: {label:'مراجع مواد',scope:'الكلية أو القسم المسند',desc:'دور متخصص في المراجعة العلمية والإجرائية، منفصل عن رفع المواد وتعديل بياناتها.',yes:['عرض المواد في نطاقه','مراجعة الإيداعات','اعتماد المادة أو رفضها'],no:'لا يرفع مواد للآخرين، ولا يغير بيانات المادة، ولا يدير الأعضاء أو الهيكل.'},
  uploader: {label:'رافع مواد',scope:'النطاق المسموح له',desc:'يقدم المواد وبياناتها ويتابع إيداعاته الشخصية.',yes:['إيداع مادة علمية','تعديل إيداعاته وفق حالته وصلاحياته'],no:'لا يعتمد النشر ولا يراجع مواد الآخرين ولا يحذف مواد غيره.'},
  editor: {label:'محرر محتوى',scope:'قسم الأخبار أو الموارد أو القاموس',desc:'ينشئ المسودات ويعدّلها في قسم المحتوى المسند إليه.',yes:['عرض المحتوى','إنشاء مسودة','تعديل المسودات'],no:'لا يملك افتراضيًا المراجعة أو النشر النهائي أو الأرشفة والحذف.'},
  publisher: {label:'مسؤول نشر',scope:'القسم التحريري المسند',desc:'يراجع المحتوى ويعتمده وينشره، دون صلاحيات الأرشفة والحذف الافتراضية.',yes:['عرض وإنشاء وتعديل المحتوى','مراجعة المحتوى','النشر'],no:'لا يملك افتراضيًا الأرشفة أو الحذف النهائي.'},
  content: {label:'مدير محتوى',scope:'قسم المحتوى المسند',desc:'يتولى سير العمل التحريري الكامل في الأخبار والموارد والقاموس داخل نطاقه.',yes:['إنشاء وتعديل ومراجعة ونشر','أرشفة المحتوى','حذف المحتوى وفق سياسة النظام'],no:'لا يحصل على صلاحيات إدارة المواد العلمية أو الهيكل المؤسسي لمجرد كونه مدير محتوى.'}
};

const groups = ['الكل','البحث والوصول','الإيداع وإدارة المواد','المكتبة الشخصية','الإدارة والحوكمة','إدارة المحتوى','أدوات الباحث','المساعد الذكي','التكامل والنشر العلمي','الاستمرارية والأمان'];
const loadStages = {
  25:'اختبار أولي للتحقق من سلامة المسارات الأساسية: فتح الصفحة، البحث، تسجيل الدخول وقراءة المادة.',
  50:'اختبار متوسط مع مزج البحث والتصفح وفتح صفحات المواد، مع مراقبة زمن الاستجابة والأخطاء واتصالات قاعدة البيانات.',
  100:'اختبار ضغط مضبوط بعد نجاح المرحلتين، مع مراقبة حدود الخطة ومعدل الأخطاء والتخزين. لا يُرفع العدد قبل تحليل النتائج.'
};

function SectionTitle({kicker,title,description}:{kicker:string;title:string;description?:string}) {
  return <div className="mb-6"><p className="text-xs font-bold tracking-wide text-[#a48335]">{kicker}</p><h2 className="mt-1 text-2xl font-bold text-[#173f30] md:text-3xl">{title}</h2>{description&&<p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">{description}</p>}</div>;
}

function Stat({value,label,sub}:{value:string;label:string;sub?:string}) {
  return <div className="rounded-2xl border border-white/15 bg-white/10 p-4"><div className="text-2xl font-bold text-[#f0d88a] md:text-3xl">{value}</div><div className="mt-1 text-sm font-bold text-white">{label}</div>{sub&&<div className="mt-1 text-xs leading-5 text-white/65">{sub}</div>}</div>;
}

export default function PresentationPage() {
  const [filter,setFilter]=useState('الكل');
  const [role,setRole]=useState<keyof typeof roleInfo>('owner');
  const [loadStage,setLoadStage]=useState<25|50|100>(25);
  const [averageFileMb,setAverageFileMb]=useState(10);
  const visibleServices=useMemo(()=>services.filter(s=>filter==='الكل'||s.group===filter),[filter]);
  const estimatedFiles=Math.floor((10-5.01)*1000/averageFileMb);

  return <main dir="rtl" className="min-h-screen bg-[#f7f6f1] text-slate-800">
    <section className="relative overflow-hidden bg-[#123f2e] text-white">
      <div className="absolute inset-0 opacity-20" style={{backgroundImage:'linear-gradient(135deg,transparent 30%,rgba(212,175,55,.3) 30.2%,transparent 30.7%),linear-gradient(35deg,transparent 60%,rgba(255,255,255,.15) 60.2%,transparent 60.7%)'}}/>
      <div className="relative mx-auto max-w-7xl px-5 pb-12 pt-12 md:pb-16 md:pt-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-[#e6cb7a]">العرض المؤسسي • 29 ديسمبر 2026</span>
          <div className="flex gap-2">
            <button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-3 py-2 text-xs font-bold hover:bg-white/10"><Printer className="h-4 w-4"/> طباعة العرض</button>
            <Link href="/" className="inline-flex items-center gap-2 rounded-xl bg-[#d4af37] px-3 py-2 text-xs font-bold text-[#173d2d]">فتح المستودع <ArrowUpRight className="h-4 w-4"/></Link>
          </div>
        </div>
        <p className="mt-8 text-sm font-bold text-[#e6cb7a]">كلية اللغة العربية بالمنوفية • جامعة الأزهر</p>
        <h1 className="mt-3 max-w-4xl text-4xl font-bold leading-tight md:text-6xl">المستودع الرقمي الأكاديمي</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-white/80 md:text-lg">منصة موحدة لتنظيم الإنتاج العلمي وإتاحته وإدارته، مع صلاحيات مؤسسية قابلة للتوسع من الكلية إلى كليات وأقسام أخرى.</p>
        <div className="mt-9 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat value="490" label="مادة علمية منشورة" sub="وفق قاعدة البيانات في تاريخ القياس"/>
          <Stat value="13" label="جهة في الهيكل الأكاديمي" sub="جامعة + كلية + أقسام وتخصصات"/>
          <Stat value="5.01 GB" label="ملفات في R2" sub="487 ملفًا في التخزين الرئيسي"/>
          <Stat value="17.84 MB" label="حجم قاعدة البيانات" sub="PostgreSQL • قياس حالي"/>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/65">
          <span className="rounded-full bg-white/10 px-3 py-1.5">9 مجموعات علمية</span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">3 ملفات قديمة في Supabase Storage</span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">487 ملفًا في Cloudflare R2</span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">تطبيق ويب متجاوب</span>
        </div>
        <p className="mt-4 text-[11px] leading-5 text-white/55">الأرقام لقطة تشغيلية من قاعدة البيانات وCloudflare R2 بتاريخ 29 ديسمبر 2026، وقد تتغير مع الإيداع والحذف.</p>
      </div>
    </section>

    <nav className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2 text-xs font-bold text-slate-600">
        {[
          ['overview','الملخص'],['features','الخدمات'],['workflow','سير العمل'],['structure','الهيكل'],['roles','الصلاحيات'],['capacity','السعة والتخزين'],['roadmap','التطوير']
        ].map(([id,label])=><a key={id} href={'#'+id} className="shrink-0 rounded-lg px-3 py-2 hover:bg-[#edf3ee] hover:text-[#174633]">{label}</a>)}
      </div>
    </nav>

    <div className="mx-auto max-w-7xl space-y-16 px-5 py-10 md:py-14">
      <section id="overview" className="scroll-mt-24">
        <SectionTitle kicker="01 • الفكرة والقيمة" title="ما المشكلة التي يعالجها المستودع؟" description="بدل تشتت الكتب والرسائل والأبحاث والملفات، يجمع المستودع الإنتاج العلمي في مكان واحد، ببيانات وصفية قابلة للبحث والإدارة والإتاحة."/>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            [Search,'الوصول السريع','البحث والتصفح حسب الكلية والقسم ونوع المادة بدل البحث اليدوي بين الملفات.'],
            [ShieldCheck,'حوكمة الإيداع','إيداع موثق، مراجعة قبل النشر، ومستويات إتاحة وصلاحيات حسب الدور والنطاق.'],
            [Network,'التوسع المؤسسي','إضافة كليات وأقسام وإسناد مدير لكل نطاق دون إنشاء موقع منفصل لكل كلية.']
          ].map(([Icon,title,desc]:any)=><article key={title} className="rounded-2xl border border-slate-200 bg-white p-5"><span className="inline-flex rounded-xl bg-[#edf3ee] p-3 text-[#1b4d3e]"><Icon className="h-5 w-5"/></span><h3 className="mt-4 font-bold text-[#174633]">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-600">{desc}</p></article>)}
        </div>
      </section>

      <section id="features" className="scroll-mt-24">
        <SectionTitle kicker="02 • دليل الخدمات" title="كل خدمة وما فائدتها" description="اختر مجموعة الخدمة لاستعراض ما يقدمه الموقع، ومن المستفيد منها. هذه قائمة مبنية على مسارات التطبيق ومكوّناته الحالية، لا على ميزات مستقبلية مفترضة."/>
        <div className="mb-5 flex flex-wrap gap-2">
          {groups.map(g=><button key={g} onClick={()=>setFilter(g)} className={`rounded-full border px-3 py-2 text-xs font-bold transition ${filter===g?'border-[#1b4d3e] bg-[#1b4d3e] text-white':'border-slate-200 bg-white text-slate-600 hover:border-[#1b4d3e]'}`}>{g}</button>)}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleServices.map(s=><article key={s.title} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-start justify-between gap-3"><span className="rounded-xl bg-[#edf3ee] p-3 text-[#1b4d3e]"><s.icon className="h-5 w-5"/></span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">{s.status}</span></div>
            <h3 className="mt-4 font-bold text-[#174633]">{s.title}</h3>
            <p className="mt-2 text-sm leading-7 text-slate-600">{s.description}</p>
            <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] font-bold text-[#9b7b31]">المستفيد: {s.who}</p>
          </article>)}
        </div>
        <p className="mt-4 text-xs leading-6 text-slate-500">ملاحظة المحتوى التحريري: صفحات الأخبار والموارد والقاموس تحتوي على محتوى أساسي جاهز (9 أخبار مختارة، 13 موردًا، 31 مصطلحًا). جدول الإضافات التحريرية الديناميكية كان خاليًا وقت القياس؛ لذلك لا نعرض عددًا غير موجود لسجلات التحرير المضافة من لوحة الإدارة.</p>
      </section>

      <section id="workflow" className="scroll-mt-24">
        <SectionTitle kicker="03 • كيف يعمل؟" title="مساران واضحان: الباحث ورافع المادة" description="الفصل بين الاستخدام العام والإيداع الإداري يجعل رحلة المستخدم أبسط ويقلل نشر المواد قبل مراجعتها."/>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#d9e5db] bg-white p-6">
            <div className="flex items-center gap-3"><span className="rounded-xl bg-[#edf3ee] p-3 text-[#1b4d3e]"><Search/></span><div><h3 className="font-bold text-[#174633]">رحلة الباحث</h3><p className="text-xs text-slate-500">من السؤال إلى الوصول للمصدر</p></div></div>
            <div className="mt-6 space-y-3">
              {['يبحث بكلمة أو اسم مؤلف أو موضوع.','يضيّق النتائج حسب الكلية والقسم والمجموعة.','يفتح صفحة المادة ويقرأ بياناتها الوصفية.','يفتح الملف وفق مستوى الإتاحة المسموح.','يحفظ المادة في المفضلة أو قائمة القراءة.'].map((x,i)=><div key={x} className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1b4d3e] text-xs font-bold text-white">{i+1}</span><p className="pt-0.5 text-sm leading-6 text-slate-600">{x}</p></div>)}
            </div>
          </div>
          <div className="rounded-3xl border border-[#e7dfca] bg-white p-6">
            <div className="flex items-center gap-3"><span className="rounded-xl bg-[#f7f1e5] p-3 text-[#98772b]"><FileCheck2/></span><div><h3 className="font-bold text-[#174633]">رحلة إيداع المادة</h3><p className="text-xs text-slate-500">من الرفع إلى النشر</p></div></div>
            <div className="mt-6 space-y-3">
              {['يرفع صاحب الصلاحية بيانات المادة وملف PDF ويقر بالحقوق.','يتحقق النظام من الملف والحجم والحقول الأساسية.','تظهر المادة في مسار المراجعة ولا تصبح عامة تلقائيًا.','يعتمد المراجع المادة أو يرفضها؛ ولا يملك تعديل بياناتها لمجرد المراجعة.','تظهر المادة المعتمدة في البحث والتصفح وواجهات الحصاد.'].map((x,i)=><div key={x} className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#aa8737] text-xs font-bold text-white">{i+1}</span><p className="pt-0.5 text-sm leading-6 text-slate-600">{x}</p></div>)}
            </div>
          </div>
        </div>
      </section>

      <section id="structure" className="scroll-mt-24">
        <SectionTitle kicker="04 • الهيكل المؤسسي" title="خريطة الإدارة: من الجامعة إلى التخصص" description="هذا هو الهيكل المسجل حاليًا في قاعدة البيانات. يمكن إضافة كلية جديدة تحت الجامعة، ثم أقسامها، وتعيين المسؤولين على مستوى كل نطاق."/>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 md:p-8">
          <div className="mx-auto max-w-sm rounded-2xl border-2 border-[#1b4d3e] bg-[#edf3ee] p-4 text-center">
            <GraduationCap className="mx-auto h-6 w-6 text-[#1b4d3e]"/>
            <h3 className="mt-2 font-bold text-[#174633]">جامعة الأزهر</h3><p className="text-xs text-slate-500">الجذر المؤسسي</p>
          </div>
          <div className="mx-auto h-7 w-px bg-[#b9cbbd]"/>
          <div className="mx-auto max-w-md rounded-2xl border-2 border-[#b59545] bg-[#fbf7eb] p-4 text-center">
            <Building2 className="mx-auto h-6 w-6 text-[#8b6e2b]"/>
            <h3 className="mt-2 font-bold text-[#604c20]">كلية اللغة العربية بالمنوفية</h3><p className="text-xs text-slate-500">الكلية الحالية • 11 قسمًا/تخصصًا تابعًا في الشجرة</p>
          </div>
          <div className="mx-auto h-7 w-px bg-[#b9cbbd]"/>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['الأدب والنقد'],['البلاغة والنقد'],['التاريخ والحضارة'],['اللغويات'],['النحو والصرف'],['أصول اللغة'],['غير مصنّف'],
              ['الوثائق والمكتبات والمعلومات','الوثائق','المكتبات','المعلومات']
            ].map(([parent,...children])=><div key={parent} className="rounded-2xl border border-slate-200 bg-[#fbfcfb] p-4">
              <div className="flex items-center gap-2 font-bold text-[#174633]"><FolderTree className="h-4 w-4"/>{parent}</div>
              {children.length>0&&<div className="mt-3 mr-3 space-y-2 border-r-2 border-[#d9e5db] pr-3">{children.map(c=><div key={c} className="rounded-lg bg-[#edf3ee] px-3 py-2 text-xs text-slate-600">{c}</div>)}</div>}
            </div>)}
          </div>
          <div className="mt-5 grid gap-2 md:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-600"><b className="block text-lg text-[#174633]">1</b>جامعة</div>
            <div className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-600"><b className="block text-lg text-[#174633]">1</b>كلية</div>
            <div className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-600"><b className="block text-lg text-[#174633]">11</b>قسمًا وتخصصًا</div>
          </div>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border bg-white p-4"><b className="text-[#174633]">إضافة</b><p className="mt-1 text-sm leading-6 text-slate-600">إضافة كلية تحت الجامعة أو قسم تحت كلية/قسم أب، حسب مستوى الهيكل المسموح.</p></div>
          <div className="rounded-2xl border bg-white p-4"><b className="text-[#174633]">تعديل وأرشفة</b><p className="mt-1 text-sm leading-6 text-slate-600">تعديل الاسم والترتيب، وأرشفة الجهة وإخفاؤها من التصفح العام مع إمكانية الاستعادة.</p></div>
          <div className="rounded-2xl border bg-white p-4"><b className="text-[#174633]">حذف آمن</b><p className="mt-1 text-sm leading-6 text-slate-600">الحذف النهائي مقيد بالجهة الفارغة غير المرتبطة بمواد، وبعد تأكيد الاسم، وبصلاحية المالك.</p></div>
        </div>
      </section>

      <section id="roles" className="scroll-mt-24">
        <SectionTitle kicker="05 • الحوكمة والصلاحيات" title="من يدير ماذا؟" description="اختر الدور لتظهر مسؤولياته ونطاقه وما لا يمنحه افتراضيًا. الصلاحية الفعلية دائمًا تتحدد بالدور والنطاق والتخصيص الفردي معًا."/>
        <div className="grid gap-4 lg:grid-cols-[.9fr_1.1fr]">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {(Object.entries(roleInfo) as [keyof typeof roleInfo,typeof roleInfo.owner][]).map(([key,value])=><button key={key} onClick={()=>setRole(key)} className={`rounded-xl border p-3 text-right transition ${role===key?'border-[#1b4d3e] bg-[#edf3ee] shadow-sm':'border-slate-200 bg-white hover:border-[#a9c2af]'}`}>
              <span className="block text-sm font-bold text-[#174633]">{value.label}</span><span className="mt-1 block text-xs text-slate-500">النطاق: {value.scope}</span>
            </button>)}
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-[#a48335]">الدور المختار</p><h3 className="mt-1 text-2xl font-bold text-[#174633]">{roleInfo[role].label}</h3></div><ShieldCheck className="h-8 w-8 text-[#1b4d3e]"/></div>
            <p className="mt-3 text-sm leading-7 text-slate-600">{roleInfo[role].desc}</p>
            <p className="mt-5 text-xs font-bold text-emerald-800">ما يتيحه القالب افتراضيًا</p>
            <ul className="mt-2 space-y-2">{roleInfo[role].yes.map(x=><li key={x} className="flex gap-2 text-sm text-slate-600"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"/>{x}</li>)}</ul>
            <div className="mt-5 rounded-xl bg-amber-50 p-4"><p className="text-xs font-bold text-amber-900">حدود الدور</p><p className="mt-1 text-sm leading-6 text-amber-900/80">{roleInfo[role].no}</p></div>
          </div>
        </div>
        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b bg-[#f1f5f1] px-4 py-3"><h3 className="font-bold text-[#174633]">ملخص توزيع الأدوار</h3><p className="mt-1 text-xs text-slate-500">قوالب افتراضية؛ يمكن للمالك تخصيص صلاحية فردية أو نطاق مختلف عند الحاجة.</p></div>
          <div className="overflow-x-auto"><table className="min-w-[760px] w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-500"><tr>{['الدور','الإيداع','مراجعة المواد','اعتماد/رفض','تعديل كل المواد','الأعضاء/الهيكل','نشر المحتوى'].map(x=><th key={x} className="px-4 py-3 font-bold">{x}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {[
                ['الزائر / العضو العادي','لا','لا','لا','لا','لا','لا'],
                ['المالك','نعم','نعم','نعم','نعم','إدارة عامة','نعم'],
                ['مدير الكلية/القسم','نعم','نعم','نعم','نعم داخل النطاق','حسب التفويض','حسب التفويض'],
                ['المراجع','لا','نعم','نعم','لا','لا','لا'],
                ['رافع المواد','نعم','لا','لا','لا؛ إيداعاته فقط','لا','لا'],
                ['محرر المحتوى','لا','لا','لا','لا','لا','إنشاء/تعديل فقط'],
                ['مسؤول النشر','لا','محتوى فقط','محتوى فقط','لا','لا','نعم'],
                ['مدير المحتوى','لا','محتوى فقط','محتوى فقط','لا','لا','إدارة تحريرية كاملة']
              ].map(row=><tr key={row[0]} className="text-slate-600"><th className="px-4 py-3 font-bold text-[#174633]">{row[0]}</th>{row.slice(1).map((cell,i)=><td key={i} className="px-4 py-3">{cell}</td>)}</tr>)}
            </tbody>
          </table></div>
        </div>
      </section>

      <section id="capacity" className="scroll-mt-24">
        <SectionTitle kicker="06 • السعة والتخزين" title="الأرقام الفعلية وحدود الاستضافة" description="هذا القسم يفرّق بين سعة البيانات التي تم قياسها، وحدود خطط الاستضافة المنشورة، وعدد المستخدمين المتزامنين الذي لا يمكن الجزم به دون اختبار ضغط."/>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><Database className="h-6 w-6 text-[#1b4d3e]"/><p className="mt-3 text-2xl font-bold text-[#174633]">17.84 MB</p><p className="text-sm font-bold">قاعدة PostgreSQL</p><p className="mt-2 text-xs leading-6 text-slate-500">الحجم الحالي المقاس بـ pg_database_size، وليس مساحة الملفات.</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><HardDrive className="h-6 w-6 text-[#1b4d3e]"/><p className="mt-3 text-2xl font-bold text-[#174633]">5.01 GB</p><p className="text-sm font-bold">Cloudflare R2</p><p className="mt-2 text-xs leading-6 text-slate-500">487 ملفًا في Standard storage داخل bucket azhar-files.</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><FileText className="h-6 w-6 text-[#1b4d3e]"/><p className="mt-3 text-2xl font-bold text-[#174633]">720 KB</p><p className="text-sm font-bold">Supabase Storage القديم</p><p className="mt-2 text-xs leading-6 text-slate-500">3 ملفات في bucket الكتب القديم؛ التخزين الرئيس للمقتنيات الكبيرة على R2.</p></div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-3"><h3 className="font-bold text-[#174633]">مقارنة تخزين R2 مع الحصة المجانية المنشورة</h3><span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Standard</span></div>
            <div className="mt-5 flex items-end justify-between"><span className="text-3xl font-bold text-[#174633]">50.1%</span><span className="text-xs text-slate-500">5.01 من 10 GB-month</span></div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#1b4d3e]" style={{width:'50.1%'}}/></div>
            <p className="mt-3 text-sm leading-7 text-slate-600">اللقطة الحالية أقل من حد التخزين المجاني المنشور البالغ 10 GB-month بحوالي 4.99 GB. هذا هامش تخزين نظري إذا ظل متوسط الاستخدام الشهري قريبًا من اللقطة الحالية؛ الفوترة تعتمد متوسط التخزين اليومي على الشهر، وليس لحظة واحدة فقط.</p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs"><div className="rounded-xl bg-slate-50 p-3"><b className="block text-lg text-[#174633]">1M</b>عملية Class A شهريًا ضمن المجاني</div><div className="rounded-xl bg-slate-50 p-3"><b className="block text-lg text-[#174633]">10M</b>عملية Class B شهريًا ضمن المجاني</div></div>
            <p className="mt-3 text-xs leading-6 text-slate-500">نقل البيانات الخارج من R2 مجاني وفق تسعير Cloudflare الحالي؛ عدادات العمليات الشهرية لم تُستخرج في هذه المراجعة، لذلك يلزم مراقبتها من لوحة Cloudflare.</p>
            <label className="mt-5 block text-xs font-bold text-[#174633]">متوسط حجم الملف عند التخطيط للإيداعات الجديدة: {averageFileMb} MB</label>
            <input aria-label="متوسط حجم الملف بالميجابايت" type="range" min="5" max="50" step="5" value={averageFileMb} onChange={e=>setAverageFileMb(Number(e.target.value))} className="mt-3 w-full accent-[#1b4d3e]"/>
            <div className="mt-3 rounded-xl bg-[#edf3ee] p-3"><b className="text-lg text-[#174633]">≈ {estimatedFiles.toLocaleString('ar-EG')} ملف</b><p className="text-xs leading-6 text-slate-600">تقدير حسابي تقريبي للمساحة المتبقية فقط على افتراض ثبات متوسط الحجم، وليس وعدًا بسعة أو إعفاء من حدود العمليات الشهرية.</p></div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h3 className="font-bold text-[#174633]">حدود منصة الاستضافة الحالية</h3>
            <p className="mt-1 text-xs text-slate-500">فريق Vercel متصل بخطة Hobby المجانية بحسب بيانات الحساب.</p>
            <div className="mt-4 space-y-3">
              {[
                ['نقل البيانات السريع','100 GB / شهر'],
                ['طلبات CDN','1,000,000 / شهر'],
                ['استدعاءات Functions','1,000,000 / شهر'],
                ['وقت CPU النشط','4 ساعات / شهر'],
                ['ذاكرة Functions','2 GB كحد أقصى على Hobby'],
                ['مدة Function','حتى 300 ثانية']
              ].map(([label,value])=><div key={label} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 text-sm"><span className="text-slate-600">{label}</span><b className="text-[#174633]">{value}</b></div>)}
            </div>
            <p className="mt-4 text-xs leading-6 text-slate-500">هذه حصص استخدام شهرية وليست عدد مستخدمين متزامنين. وظائف Vercel تتوسع تلقائيًا حسب الطلب، لكن إجمالي الحركة والوظائف وقاعدة البيانات يظلون محكومين بحصص الخطة.</p>
            <div className="mt-4 rounded-xl bg-amber-50 p-4"><p className="text-sm font-bold text-amber-900">خطة Supabase تحتاج مراجعة الفوترة</p><p className="mt-1 text-xs leading-6 text-amber-900/80">حجم قاعدة البيانات المقاس 17.84 MB. لم تُرجع واجهة المشروع المتصلة نوع اشتراك Supabase الحالي؛ لذلك لا ننسب للمشروع حصة Free أو Pro دون مراجعة Billing. كمرجع فقط: الخطة المجانية المنشورة تتضمن 50,000 مستخدم نشط شهريًا (MAU)، و500 MB لقاعدة البيانات، و1 GB لتخزين الملفات، و5 GB لنقل البيانات (مع 5 GB مخزنة مؤقتًا). هذه أرقام حسابية شهرية/خطة وليست عدد جلسات متزامنة ولا رصيد المشروع المؤكد.</p></div>
          </div>
        </div>

        <div className="mt-5 rounded-3xl border border-amber-300 bg-amber-50 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-bold text-amber-950">كم مستخدمًا متزامنًا يتحمله الموقع؟</h3><span className="rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-900">لا يوجد حد أقصى مثبت</span></div>
          <p className="mt-2 text-sm leading-7 text-amber-950/80">لم يُنفذ حتى الآن اختبار ضغط موثق يقيس الذروة على هذا الإصدار؛ لذلك لا نعلن 100 أو 500 أو 1,000 مستخدم باعتبارها قدرة مؤكدة. العدد الفعلي يتأثر بنوع الطلب (بحث، صفحة مادة، تنزيل PDF)، وعدد الاستعلامات، وحدود قواعد البيانات والاستضافة.</p>
          <div className="mt-5 grid gap-2 sm:grid-cols-3">{([25,50,100] as const).map(n=><button key={n} onClick={()=>setLoadStage(n)} className={`rounded-xl border px-4 py-3 text-right ${loadStage===n?'border-amber-700 bg-amber-100':'border-amber-200 bg-white hover:bg-amber-100'}`}><b className="block text-xl text-amber-950">{n}</b><span className="text-xs text-amber-900">جلسة افتراضية متزامنة</span><span className="mt-1 block text-[10px] font-bold text-amber-800">{loadStage===n?'مرحلة الاختبار المختارة':'اختر المرحلة'}</span></button>)}</div>
          <div className="mt-3 rounded-xl border border-amber-200 bg-white p-4"><p className="text-sm leading-7 text-slate-700">{loadStages[loadStage]}</p><p className="mt-2 text-xs text-slate-500">يُقاس في كل مرحلة: معدل الطلبات، زمن الاستجابة P50/P95، الأخطاء، استهلاك CPU والذاكرة، اتصالات قاعدة البيانات، وسرعة الملفات.</p></div>
        </div>
      </section>

      <section id="roadmap" className="scroll-mt-24">
        <SectionTitle kicker="07 • ما بعد العرض" title="خريطة التطوير والاعتماد" description="المشروع جاهز كنموذج تشغيلي قابل للعرض والتقييم. التحول إلى مستودع رسمي يتطلب قرارات مؤسسية وموارد بشرية وتقنية، وليس تغيير اسم النطاق فقط."/>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            ['1','اعتماد الجامعة','موافقة الكلية ومجلس الجامعة وتحديد الجهة المالكة والمشرفة ومسؤوليات الكليات.'],
            ['2','البنية الرسمية','استضافة على خوادم الجامعة أو بنية معتمدة، ونطاق رسمي، وشهادات HTTPS، ومراقبة ونسخ احتياطي.'],
            ['3','رقمنة المقتنيات الورقية','حصر الكتب والرسائل، مراجعة الحقوق، المسح الضوئي، OCR، تدقيق النصوص والبيانات الوصفية.'],
            ['4','توسيع التشغيل','تدريب مسؤولي الكليات والأقسام، وتحديد قواعد الإيداع والمراجعة ومستويات الإتاحة.'],
            ['5','التكامل العلمي','توسيع OAI-PMH، وربط الفهارس والمستودعات والمنصات الأكاديمية، ودراسة DSpace وMARC 21 وRDA.'],
            ['6','اختبار السعة والأمان','اختبار حمل تدريجي، مراجعة RLS، نسخ احتياطي واستعادة تجريبية، وتقرير مخاطر قبل التعميم.']
          ].map(([n,t,d])=><article key={n} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1b4d3e] font-bold text-white">{n}</span><div><h3 className="font-bold text-[#174633]">{t}</h3><p className="mt-1 text-sm leading-7 text-slate-600">{d}</p></div></article>)}
        </div>
        <div className="mt-5 rounded-2xl border border-[#e7dfca] bg-[#fbf7eb] p-5">
          <h3 className="font-bold text-[#674f1f]">التحدي الأكبر: تحويل المكتبة الورقية</h3>
          <p className="mt-2 text-sm leading-8 text-[#655a3d]">هذه مرحلة مستقلة تحتاج خطة حصر أولويات، ومسحًا ضوئيًا، ومراجعة جودة، ومعالجة حقوق النشر، وفريقًا من العاملين والمفهرسين، ووقتًا وميزانية. يوصى بالبدء بعينة تجريبية ثم تقدير التكلفة لكل ألف صفحة قبل التوسع.</p>
        </div>
      </section>

      <section className="rounded-3xl bg-[#123f2e] p-7 text-white md:p-9">
        <p className="text-xs font-bold text-[#e6cb7a]">مسار عرض مقترح • 5 إلى 7 دقائق</p>
        <h2 className="mt-2 text-2xl font-bold">من الفكرة إلى طلب الاعتماد</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['دقيقة 1','الفكرة والأرقام الحالية'],
            ['دقيقتان','تجربة البحث وفتح مادة وإيداعها'],
            ['دقيقتان','شجرة الكليات والأدوار ومركز الإدارة'],
            ['دقيقتان','التخزين والسعة وخطة الاعتماد']
          ].map(([t,d])=><div key={t} className="rounded-xl border border-white/15 bg-white/5 p-4"><b className="text-[#e6cb7a]">{t}</b><p className="mt-2 text-sm leading-6 text-white/80">{d}</p></div>)}
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/" className="rounded-xl bg-[#d4af37] px-5 py-3 text-sm font-bold text-[#173d2d]">عرض المستودع مباشرة <ArrowUpRight className="mr-1 inline h-4 w-4"/></Link>
          <Link href="/dashboard" className="rounded-xl border border-white/25 px-5 py-3 text-sm font-bold text-white">لوحة الإدارة</Link>
          <Link href="/services" className="rounded-xl border border-white/25 px-5 py-3 text-sm font-bold text-white">مركز المعرفة</Link>
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-[11px] leading-6 text-slate-500">
        <span>المستودع الرقمي الأكاديمي • كلية اللغة العربية بالمنوفية • جامعة الأزهر</span>
        <span>لقطة البيانات: 29 ديسمبر 2026</span>
      </footer>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-bold text-[#174633]">المراجع الفنية لحدود الخطط</h3>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#1b4d3e] underline">
          <a href="https://vercel.com/docs/plans/hobby" target="_blank" rel="noreferrer">Vercel Hobby limits</a>
          <a href="https://vercel.com/docs/functions/limitations" target="_blank" rel="noreferrer">Vercel Functions limits</a>
          <a href="https://supabase.com/pricing" target="_blank" rel="noreferrer">Supabase plans</a>
          <a href="https://developers.cloudflare.com/r2/pricing/" target="_blank" rel="noreferrer">Cloudflare R2 pricing</a>
        </div>
      </section>
    </div>
  </main>;
}
