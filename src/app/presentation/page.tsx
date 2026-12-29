import Link from 'next/link';
import { Activity, Archive, ArrowUpRight, BookOpen, Building2, CheckCircle2, Database, FileCheck2, Gauge, GraduationCap, Layers3, LockKeyhole, Network, Search, ShieldCheck, Users, Workflow } from 'lucide-react';

const sections = [
  { icon: Search, title: 'البحث والاستكشاف', points: ['بحث في عناوين المواد والمؤلفين والكلمات المفتاحية.', 'تصفح المجموعات العلمية وصفحات المواد.', 'عرض بيانات المادة وروابط الإتاحة وفق حالتها وصلاحية المستخدم.'] },
  { icon: Archive, title: 'الإيداع وإدارة المواد', points: ['إيداع بيانات المادة وملفاتها وفق النماذج المتاحة.', 'مراجعة المواد قبل النشر وإدارة حالات القبول والرفض.', 'تنظيم المواد ضمن مجموعات وتصنيفات علمية.', 'متابعة جودة البيانات الوصفية واستكمال الحقول الناقصة.'] },
  { icon: Building2, title: 'البنية المؤسسية متعددة الكليات', points: ['تمثيل هرمي للجامعة ثم الكليات ثم الأقسام.', 'إمكانية إضافة كلية أو قسم جديد من لوحة الإدارة وفق الصلاحيات.', 'تخصيص الإدارة والنطاق لكل كلية أو قسم دون الحاجة إلى إنشاء موقع منفصل.'] },
  { icon: Users, title: 'إدارة المستخدمين والأدوار', points: ['إدارة العضويات وتعيين الأدوار.', 'توزيع صلاحيات المراجعة والإيداع والإدارة بحسب النطاق.', 'إسناد مسؤوليات المحتوى والأقسام التحريرية عند تفعيلها.', 'مراجعة الصلاحيات وسجل التدقيق المتاح قبل تنفيذ تغييرات إدارية.'] },
  { icon: Gauge, title: 'الإحصاءات ومتابعة الأداء', points: ['إحصاءات المواد والمشاهدات والتنزيلات بحسب البيانات المتاحة.', 'لوحات الإدارة تعرض البيانات وفق صلاحية المستخدم ونطاقه.', 'يمكن تطوير تقارير دورية ومؤشرات أداء مؤسسية في مرحلة الاعتماد.'] },
  { icon: BookOpen, title: 'الخدمات المعرفية والمساندة', points: ['مجموعات الكتب والأبحاث والرسائل والمواد العلمية.', 'صفحات الأخبار والمحتوى المؤسسي بحسب المحتوى المنشور.', 'أدوات البحث والخدمات المساندة المتاحة في الموقع.'] },
];

const roles = [
  ['مدير المنصة / المالك', 'الإشراف العام، إدارة الهيكل المؤسسي، تعيين المسؤولين، ضبط الصلاحيات ومتابعة المنصة.'],
  ['مدير الكلية', 'إدارة نطاق كليته والأقسام التابعة لها والمواد والأعضاء وفق الصلاحيات الممنوحة.'],
  ['مدير القسم', 'متابعة مواد وأعضاء القسم والمراجعة والإدارة داخل نطاقه المصرح به.'],
  ['المراجع / المحرر', 'فحص المواد أو إدارة المحتوى المسند إليه دون امتلاك صلاحيات الإدارة الشاملة.'],
  ['المودع / الباحث', 'إيداع المواد المسموح بها والبحث والتصفح وإدارة ما يتيحه حسابه.'],
];

const phases = [
  ['المرحلة الأولى', '25 جلسة افتراضية متزامنة', 'اختبار دخان أولي ومراجعة الاستجابة والأخطاء.'],
  ['المرحلة الثانية', '50 جلسة افتراضية متزامنة', 'قياس زمن الاستجابة ومعدل الأخطاء واستهلاك قاعدة البيانات.'],
  ['المرحلة الثالثة', '100 جلسة افتراضية متزامنة', 'اختبار ضغط مضبوط بعد مراجعة نتائج المرحلتين السابقتين وحدود الخطة.'],
];

export default function PresentationPage() {
  return <main dir="rtl" className="min-h-screen bg-[#f7f6f1] text-slate-800">
    <section className="relative overflow-hidden bg-gradient-to-br from-[#0b3b2b] via-[#14543d] to-[#1b654a] text-white">
      <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full border border-white/10" />
      <div className="absolute left-10 bottom-0 h-48 w-48 rounded-full border border-[#d4af37]/30" />
      <div className="relative mx-auto max-w-6xl px-5 py-16 md:py-24">
        <p className="mb-4 inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold text-[#f0d88a]">ملف العرض المؤسسي</p>
        <h1 className="max-w-4xl text-4xl font-bold leading-tight md:text-6xl">المستودع الرقمي الأكاديمي</h1>
        <p className="mt-5 max-w-3xl text-lg leading-9 text-white/85">منصة لتنظيم وحفظ وإتاحة الإنتاج العلمي، قابلة للتوسع من كلية اللغة العربية بالمنوفية إلى كليات وأقسام أخرى ضمن هيكل مؤسسي موحد.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="rounded-xl bg-[#d4af37] px-5 py-3 font-bold text-[#173d2d]">استكشف المستودع <ArrowUpRight className="mr-2 inline h-4 w-4" /></Link>
          <Link href="/dashboard" className="rounded-xl border border-white/30 px-5 py-3 font-bold text-white hover:bg-white/10">لوحة الإدارة</Link>
        </div>
        <div className="mt-12 grid gap-3 sm:grid-cols-3">
          {[['490', 'مادة منشورة وفق آخر مراجعة قاعدة البيانات'], ['13', 'جهة مؤسسية نشطة وفق آخر مراجعة'], ['9', 'مجموعات تصنيف وفق آخر مراجعة']].map(([n,l]) => <div key={l} className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur"><div className="text-3xl font-bold text-[#f0d88a]">{n}</div><div className="mt-1 text-sm text-white/80">{l}</div></div>)}
        </div>
        <p className="mt-3 text-xs text-white/60">الأعداد لقطة تشغيلية وقت إعداد العرض وليست ضمانًا لعدد ثابت؛ تتغير مع الإيداع والمراجعة.</p>
      </div>
    </section>

    <div className="mx-auto max-w-6xl px-5 py-12">
      <section className="mb-14">
        <div className="mb-6 flex items-center gap-3"><span className="rounded-xl bg-[#e8efe9] p-3 text-[#1b4d3e]"><GraduationCap /></span><div><p className="text-sm font-bold text-[#a17b24]">01 / الفكرة والهدف</p><h2 className="text-2xl font-bold text-[#174633]">لماذا نحتاج إلى مستودع رقمي؟</h2></div></div>
        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="mb-3 text-lg font-bold">الوضع الذي يعالجه المشروع</h3><p className="leading-8 text-slate-600">تشتت الإنتاج العلمي وصعوبة الوصول إليه واسترجاعه، والاعتماد على تداول النسخ الورقية أو الملفات المتفرقة دون فهرسة موحدة أو آلية واضحة للإيداع والمراجعة.</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="mb-3 text-lg font-bold">القيمة المؤسسية</h3><p className="leading-8 text-slate-600">تجميع الإنتاج العلمي في بيئة منظمة، وتحسين اكتشافه، وإتاحة بياناته الوصفية، ودعم حفظ الذاكرة العلمية للكلية، مع تأسيس قابل للتوسع المؤسسي.</p></article>
        </div>
      </section>

      <section className="mb-14">
        <p className="mb-2 text-sm font-bold text-[#a17b24]">02 / الخدمات الحالية</p><h2 className="mb-6 text-2xl font-bold text-[#174633]">ماذا يقدم المستودع؟</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sections.map(({icon:Icon,title,points}) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><span className="mb-4 inline-flex rounded-xl bg-[#edf3ee] p-3 text-[#1b4d3e]"><Icon /></span><h3 className="mb-3 text-lg font-bold">{title}</h3><ul className="space-y-2 text-sm leading-7 text-slate-600">{points.map(p=><li key={p} className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[#9a7a2d]"/><span>{p}</span></li>)}</ul></article>)}
        </div>
      </section>

      <section className="mb-14 rounded-3xl bg-[#123f2e] p-7 text-white md:p-10">
        <p className="mb-2 text-sm font-bold text-[#e4c66e]">03 / الإدارة والحوكمة</p><h2 className="mb-4 text-2xl font-bold">إدارة موزعة بصلاحيات محددة</h2>
        <p className="mb-7 max-w-3xl leading-8 text-white/75">لا يحتاج كل مسؤول إلى صلاحيات المالك. تُوزع المهام بحسب الدور والنطاق المؤسسي، ويجب أن تظل العمليات الحساسة محكومة بالتحقق من الصلاحيات وقواعد قاعدة البيانات.</p>
        <div className="grid gap-3 md:grid-cols-2">
          {roles.map(([role,desc])=><div key={role} className="rounded-2xl border border-white/15 bg-white/5 p-5"><h3 className="mb-2 font-bold text-[#f0d88a]">{role}</h3><p className="text-sm leading-7 text-white/80">{desc}</p></div>)}
        </div>
        <div className="mt-5 flex items-start gap-3 rounded-xl bg-white/10 p-4 text-sm leading-7"><ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-[#f0d88a]"/> الصلاحيات الفعلية لكل حساب تتحدد وفق إعدادات قاعدة البيانات والنطاق المسند إليه؛ لا يعني وصف الدور أن جميع الصلاحيات مفعلة تلقائيًا.</div>
      </section>

      <section className="mb-14">
        <p className="mb-2 text-sm font-bold text-[#a17b24]">04 / التوسع المؤسسي</p><h2 className="mb-6 text-2xl font-bold text-[#174633]">إضافة كليات وأقسام جديدة</h2>
        <div className="grid items-center gap-5 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          {['الجامعة','الكلية','القسم'].map((x,i)=><div key={x} className="rounded-2xl border border-[#d7e3d9] bg-white p-6 text-center"><Network className="mx-auto mb-3 h-8 w-8 text-[#1b4d3e]"/><h3 className="text-xl font-bold text-[#174633]">{x}</h3><p className="mt-2 text-sm text-slate-500">{['الجذر المؤسسي','وحدة إدارية مستقلة','وحدة علمية تابعة'][i]}</p></div>)}
          <div className="hidden text-[#b18c36] md:block">←</div><div className="hidden text-[#b18c36] md:block">←</div>
        </div>
        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 leading-8 text-slate-600">يمكن بناء التوسع بإضافة الكلية تحت الجامعة، ثم أقسامها، ثم تعيين مدير أو مسؤول لكل نطاق وتحديد صلاحياته. وقبل ضم أي كلية رسميًا يلزم الاتفاق على مسؤولية المحتوى، وسياسة الإيداع، وحقوق النشر، ومعايير البيانات الوصفية، وسعة التخزين.</div>
      </section>

      <section className="mb-14">
        <p className="mb-2 text-sm font-bold text-[#a17b24]">05 / السعة والجاهزية</p><h2 className="mb-3 text-2xl font-bold text-[#174633]">كم مستخدمًا يستطيع الموقع تحمُّلهم؟</h2>
        <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-5"><div className="flex gap-3"><Activity className="mt-1 h-6 w-6 shrink-0 text-amber-700"/><div><h3 className="font-bold text-amber-900">لا يوجد حتى الآن رقم أقصى موثّق باختبار ضغط</h3><p className="mt-2 text-sm leading-7 text-amber-900/80">لا يصح علميًا أو إداريًا إعلان أن المنصة تتحمل 500 أو 1,000 مستخدم متزامن دون اختبار حمل على بيئة الإنتاج أو بيئة مماثلة، مع مراقبة حدود Vercel وSupabase والتخزين والبريد.</p></div></div></div>
        <div className="grid gap-4 md:grid-cols-3">{phases.map(([n,count,desc])=><div key={n} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-bold text-[#a17b24]">{n}</p><h3 className="my-2 text-xl font-bold text-[#174633]">{count}</h3><p className="text-sm leading-7 text-slate-600">{desc}</p></div>)}</div>
        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-6"><h3 className="mb-3 flex items-center gap-2 font-bold"><Gauge className="h-5 w-5 text-[#1b4d3e]"/> ما الذي يجب قياسه؟</h3><div className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2"><p>• عدد الجلسات المتزامنة النشطة.</p><p>• الطلبات في الثانية ومعدل نجاحها.</p><p>• زمن الاستجابة الوسيط وP95 وP99.</p><p>• أخطاء 4xx و5xx والمهلات.</p><p>• استهلاك اتصالات قاعدة البيانات والاستعلامات.</p><p>• نقل الملفات وسرعة التنزيل وحجم التخزين.</p></div><p className="mt-4 border-t pt-4 text-sm leading-7 text-slate-600">الاقتراح العملي: ابدأ باختبار 25 ثم 50 ثم 100 جلسة افتراضية، وتوقف عند ظهور تدهور واضح، ولا تعتمد رقمًا نهائيًا إلا بعد تكرار الاختبار في أوقات مختلفة وتوثيق إعداداته ونتائجه. هذه مستويات اختبار مقترحة وليست سعة مثبتة للموقع.</p></div>
        <p className="mt-4 text-sm leading-7 text-slate-500">الذروة لا تُقاس بعدد الزوار اليومي وحده؛ المهم عدد المستخدمين النشطين في اللحظة نفسها، ونمط عملهم (بحث، تصفح، رفع أو تنزيل ملفات)، ومعدل الطلبات الذي ينتج عن كل مستخدم.</p>
      </section>

      <section className="mb-14">
        <p className="mb-2 text-sm font-bold text-[#a17b24]">06 / البنية التقنية والاعتماد</p><h2 className="mb-6 text-2xl font-bold text-[#174633]">الوضع الحالي وما يتطلبه الاعتماد الرسمي</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-white p-6"><h3 className="mb-3 flex items-center gap-2 font-bold text-[#174633]"><CheckCircle2/> متاح حاليًا</h3><ul className="space-y-2 text-sm leading-7 text-slate-600"><li>• تطبيق ويب منشور على Vercel.</li><li>• قاعدة بيانات وخدمات مصادقة عبر Supabase.</li><li>• نطاق تشغيل تجريبي: azhar-repo.vercel.app.</li><li>• هيكل برمجي قابل للتوسع المؤسسي.</li></ul></div>
          <div className="rounded-2xl border border-amber-200 bg-white p-6"><h3 className="mb-3 flex items-center gap-2 font-bold text-amber-800"><LockKeyhole/> يتطلب موافقة الجامعة</h3><ul className="space-y-2 text-sm leading-7 text-slate-600"><li>• استضافة على خوادم الجامعة وفق سياساتها.</li><li>• نطاق رسمي تابع للجامعة.</li><li>• مراجعة أمنية وحوكمة نسخ احتياطي واستعادة.</li><li>• اعتماد سياسات الحفظ والإتاحة وحقوق الملكية الفكرية.</li></ul></div>
        </div>
      </section>

      <section className="mb-14">
        <p className="mb-2 text-sm font-bold text-[#a17b24]">07 / خطة التطوير</p><h2 className="mb-6 text-2xl font-bold text-[#174633]">كيف يتحول إلى مستودع جامعي متكامل؟</h2>
        <div className="space-y-3">
          {[
            ['الاعتماد المؤسسي','موافقة مجلس الجامعة والكلية، وتحديد الجهة المالكة والمشرفة.'],
            ['البنية التحتية','نقل الاستضافة إلى بيئة الجامعة وربط النطاق الرسمي والنسخ الاحتياطي والمراقبة.'],
            ['التحول الرقمي للمقتنيات الورقية','حصر المقتنيات، وفرز الحقوق، والمسح الضوئي، وOCR، ومراجعة النصوص والبيانات الوصفية.'],
            ['التشغيل متعدد الكليات','تدريب مسؤولي الكليات والأقسام، وتحديد سير العمل ومؤشرات الأداء.'],
            ['التكامل والمعايير','تطوير التوافق مع DSpace وOAI-PMH ومعايير البيانات الوصفية والتبادل مع الفهارس والمنصات العلمية.'],
          ].map(([t,d],i)=><div key={t} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8efe9] font-bold text-[#1b4d3e]">{i+1}</div><div><h3 className="font-bold">{t}</h3><p className="mt-1 text-sm leading-7 text-slate-600">{d}</p></div></div>)}
        </div>
        <div className="mt-5 rounded-2xl bg-[#f0ead9] p-6"><h3 className="mb-2 font-bold text-[#654f1d]">التحدي الأكبر: رقمنة المكتبة الورقية</h3><p className="text-sm leading-8 text-[#655a3d]">تحويل مقتنيات المكتبة إلى محتوى رقمي ليس مجرد رفع ملفات؛ بل مشروع مستقل يحتاج حصرًا وفهرسة ومسحًا ضوئيًا ومراجعة جودة وتحققًا من حقوق النشر، وقد يتطلب فريق عمل ووقتًا وميزانية. لذلك يُقترح تنفيذه على مراحل تبدأ بالأولوية العلمية والحقوقية.</p></div>
      </section>

      <section className="rounded-3xl bg-[#123f2e] p-8 text-white md:p-10"><div className="flex items-center gap-3"><Layers3 className="h-8 w-8 text-[#e5c66d]"/><h2 className="text-2xl font-bold">الخلاصة والقرار المطلوب</h2></div><p className="mt-5 max-w-4xl leading-9 text-white/85">المشروع يقدم نموذجًا رقميًا عاملًا وقابلًا للتوسع، ويحتاج في المرحلة التالية إلى اعتماد مؤسسي يتيح الانتقال إلى بنية الجامعة الرسمية، وتشكيل فريق للمحتوى والرقمنة، وإقرار سياسات الإدارة والإتاحة والحفظ، ثم اختبار السعة والأمان على البنية التحتية المعتمدة.</p><div className="mt-7 flex flex-wrap gap-3"><Link href="/" className="rounded-xl bg-[#d4af37] px-5 py-3 font-bold text-[#173d2d]">العودة إلى المستودع</Link><Link href="/about" className="rounded-xl border border-white/30 px-5 py-3 font-bold">مراحل المشروع</Link></div></section>
      <footer className="mt-8 flex items-center justify-between gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500"><span>المستودع الرقمي الأكاديمي – كلية اللغة العربية بالمنوفية</span><span>ملف عرض توضيحي</span></footer>
    </div>
  </main>;
}
