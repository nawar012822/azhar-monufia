import Link from 'next/link';
import { ArrowLeft, BookA, LibraryBig, Newspaper, Wrench } from 'lucide-react';

const services = [
  { href:'/news', title:'أخبار المكتبات والمعلومات', description:'متابعة أخبار المؤسسات المهنية والمشروعات الرقمية والدوريات والتدريب من المصادر الأصلية.', icon: Newspaper, count:'9 أخبار مختارة' },
  { href:'/resources', title:'مكتبة الموارد العلمية', description:'روابط للمعايير والأدلة وقواعد البيانات والأدوات المرجعية المفتوحة.', icon: LibraryBig, count:'13 موردًا مرجعيًا' },
  { href:'/dictionary', title:'قاموس المكتبات والمعلومات', description:'مصطلحات عربية وإنجليزية في الفهرسة والبيانات الوصفية والرقمنة والمستودعات.', icon: BookA, count:'30 مصطلحًا' },
  { href:'/research-tools', title:'مركز أدوات الباحث', description:'إنشاء الاستشهادات، تنظيم المراجع، استخراج كلمات أولية، وقالب إرشادي لخطة البحث.', icon: Wrench, count:'4 أدوات محلية' }
];

export default function ServicesPage() {
  return (
    <main className="flex-1 bg-[#F8F6F0] py-10 px-4" dir="rtl">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-bold text-[#B59555] mb-2">خدمات مساندة للمستودع</p>
            <h1 className="text-3xl md:text-4xl font-bold text-[#1B4D3E] font-serif">مركز المعرفة والباحث</h1>
            <p className="text-gray-600 mt-3 leading-7 max-w-3xl">مساحة تجمع الأخبار المهنية والموارد المرجعية والمصطلحات والأدوات التي تساعد طلاب المكتبات والمعلومات والباحثين.</p>
          </div>
          <Link href="/" className="hidden sm:inline-flex items-center gap-2 text-sm font-bold text-gray-600 bg-white border rounded-xl px-4 py-2.5"><ArrowLeft className="w-4 h-4"/> الرئيسية</Link>
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          {services.map(({href,title,description,icon:Icon,count})=>(
            <Link key={href} href={href} className="group bg-white rounded-2xl border p-6 md:p-7 hover:shadow-lg hover:border-[#1B4D3E]/30 transition">
              <div className="flex items-start justify-between gap-4">
                <span className="w-14 h-14 rounded-2xl bg-[#EAF1ED] text-[#1B4D3E] flex items-center justify-center"><Icon className="w-7 h-7"/></span>
                <span className="text-xs font-bold text-[#8A6D1C] bg-[#F7F1E5] rounded-full px-3 py-1.5">{count}</span>
              </div>
              <h2 className="text-xl font-bold text-[#1B4D3E] mt-5 mb-2 group-hover:underline">{title}</h2>
              <p className="text-sm text-gray-600 leading-7">{description}</p>
              <span className="inline-flex items-center gap-2 mt-5 text-sm font-bold text-[#1B4D3E]">استكشف القسم <ArrowLeft className="w-4 h-4"/></span>
            </Link>
          ))}
        </div>
        <p className="mt-8 text-xs text-gray-500 leading-6">المحتوى الحالي مجموعة افتتاحية تحريرية. الروابط الخارجية تعود إلى الجهات الأصلية، ويُراجع محتوى الأخبار والموارد دوريًا. الأدوات تعمل محليًا في المتصفح ولا تتطلب اشتراكًا في خدمة ذكاء اصطناعي مدفوعة.</p>
      </div>
    </main>
  );
}
