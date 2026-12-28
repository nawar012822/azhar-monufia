export type RepositoryNews = {
  id: string;
  title: string;
  summary: string;
  category: string;
  publishedAt: string;
  source: string;
  sourceUrl: string;
  language: "ar" | "en";
  featured?: boolean;
};

export const NEWS: RepositoryNews[] = [
  {
    id: "ifla-mena-newsletter-2026-12-23",
    title: "الشعبة الإقليمية للاتحاد الدولي للمكتبات تطلق نشرتها الأولى لمنطقة الشرق الأوسط وشمال أفريقيا",
    summary: "أعلنت الشعبة الإقليمية لمنطقة الشرق الأوسط وشمال أفريقيا في IFLA إطلاق نشرتها الافتتاحية لشهر ديسمبر 2026. تمثل النشرة قناة لمتابعة أنشطة التعاون المهني والمبادرات الإقليمية في مجال المكتبات والمعلومات.",
    category: "أخبار مهنية عربية",
    publishedAt: "2026-12-23",
    source: "الاتحاد الدولي لجمعيات ومؤسسات المكتبات (IFLA)",
    sourceUrl: "https://blogs.ifla.org/news/",
    language: "ar",
    featured: true
  },
  {
    id: "ifla-igf-2026-12-21",
    title: "IFLA تناقش دور المكتبات في الشمول الرقمي ومستقبل المعرفة خلال منتدى حوكمة الإنترنت 2026",
    summary: "شاركت IFLA في منتدى حوكمة الإنترنت الحادي والعشرين في نيروبي، وطرحت منظور المكتبات في النقاشات المتعلقة بالاتصال والشمول الرقمي والذكاء الاصطناعي والوصول إلى المعلومات.",
    category: "التحول الرقمي",
    publishedAt: "2026-12-21",
    source: "IFLA",
    sourceUrl: "https://www.ifla.org/news/ifla-at-igf-2026-advancing-libraries-role-in-digital-inclusion-and-the-future-of-knowledge/",
    language: "ar",
    featured: true
  },
  {
    id: "ala-core-scholarship-2026-12-20",
    title: "منحة تدريبية للعاملين بالمكتبات في الدول النامية من جمعية المكتبات الأمريكية",
    summary: "أعلنت لجنة العلاقات الدولية التابعة لبرنامج Core عن مقاعد منحة مجانية في دورات Fundamentals المهنية لعام 2027. وفق الإعلان، تمتد الدورات من 26 يناير إلى 13 نوفمبر 2027، والموعد النهائي المعلن للتقديم هو 8 يناير 2027؛ ينبغي مراجعة صفحة الجهة قبل التقديم للتحقق من استمرار فتح الطلبات.",
    category: "منح وتدريب",
    publishedAt: "2026-12-20",
    source: "IFLA ناقلًا إعلان جمعية المكتبات الأمريكية",
    sourceUrl: "https://www.ifla.org/news/american-library-association-core-online-course-scholarship-for-library-professionals-from-developing-countries/",
    language: "ar"
  },
  {
    id: "illinois-emblematica-security-2026-12-18",
    title: "مكتبة جامعة إلينوي توقف موقع Emblematica مؤقتًا لأسباب أمنية",
    summary: "أوضحت مكتبة الجامعة أنها أوقفت الموقع بعد تحذير أمني يتعلق بالبنية الرقمية. وأكدت الاحتفاظ بنسخ من المحتوى والشفرة البرمجية قبل دراسة طريقة آمنة لاستمرار الخدمة. يبرز الخبر أهمية النسخ الاحتياطي وخطط الاستجابة للحوادث في مشروعات التراث الرقمي.",
    category: "الأمن والحفظ الرقمي",
    publishedAt: "2026-12-18",
    source: "مكتبة جامعة إلينوي",
    sourceUrl: "https://www.library.illinois.edu/news/category/news/",
    language: "ar"
  },
  {
    id: "ebsco-ai-exchange-2026-12-15",
    title: "EBSCO توسّع الاختبار التجريبي لربط محتوى قواعدها بأربع منصات للذكاء الاصطناعي",
    summary: "أعلنت EBSCO توسيع اختبار EBSCOhost AI Exchange ليشمل Claude وCopilot وGemini وChatGPT. وتركز التجربة على إتاحة المحتوى المرخّص عبر أدوات الذكاء الاصطناعي مع المحافظة على حقوق الاشتراك والإسناد وروابط البحث الأصلي.",
    category: "الذكاء الاصطناعي والمكتبات",
    publishedAt: "2026-12-15",
    source: "EBSCO Information Services",
    sourceUrl: "https://about.ebsco.com/news-center/press-releases/ebsco-information-services-expands-ebscohost-ai-exchange-beta-testing",
    language: "ar"
  },
  {
    id: "tind-utah-state-2026-12-11",
    title: "جامعة ولاية يوتا تختار منصة موحدة للمستودع المؤسسي وإدارة بيانات البحث",
    summary: "أعلنت جامعة ولاية يوتا اختيار TIND IR وTIND RDM بديلًا لمنصتها السابقة، بهدف جمع منشورات أعضاء هيئة التدريس والرسائل وبيانات البحث في بيئة واحدة. ويشير الإعلان إلى خطة لترحيل أكثر من 65 ألف سجل من مجموعات الجامعة.",
    category: "المستودعات المؤسسية",
    publishedAt: "2026-12-11",
    source: "TIND – بيان صحفي",
    sourceUrl: "https://blog.tind.io/press/utah-state-university-selects-tind-ir-and-tind-rdm",
    language: "ar"
  },
  {
    id: "ifla-govlib-definition-2026-12-11",
    title: "قسم مكتبات الحكومات في IFLA يوافق على مسودة تعريف محدث للمكتبات الحكومية",
    summary: "وافق المجلس الدائم لقسم مكتبات الحكومات في IFLA على مسودة تعريف مختصر ومطوّل للمكتبات الحكومية، ضمن أعمال تحديث الإرشادات المهنية. وما زال التعريف في مرحلة المسودة وليس معيارًا نهائيًا معتمدًا.",
    category: "المعايير والسياسات",
    publishedAt: "2026-12-11",
    source: "IFLA – Government Libraries Section",
    sourceUrl: "https://www.ifla.org/news/ifla-govlib-agrees-a-draft-definition-of-government-libraries/",
    language: "ar"
  },
  {
    id: "ifla-journal-dec-2026",
    title: "صدور عدد ديسمبر 2026 من مجلة IFLA Journal",
    summary: "صدر المجلد 52، العدد الرابع من المجلة، متضمنًا أبحاثًا ودراسات حالة حول أدوار اختصاصيي المكتبات في الذكاء الاصطناعي، وأخلاقيات خدمات المعلومات، والتراث الثقافي، ومحو الأمية المناخية، وخدمات المكتبات العامة.",
    category: "دوريات وبحوث",
    publishedAt: "2026-12-07",
    source: "IFLA Journal",
    sourceUrl: "https://www.ifla.org/news/out-now-december-2026-issue-of-ifla-journal/",
    language: "ar"
  },
  {
    id: "niso-canadiana-platform-2026-11-17",
    title: "شبكة المعرفة البحثية الكندية تطلق نسخة تجريبية لمنصة المجموعات الكندية",
    summary: "أعلنت الشبكة الكندية للمعرفة البحثية إطلاق نسخة تجريبية عامة لمنصة Canadiana المحدّثة، بهدف جمع الملاحظات قبل إحلالها محل المنصة الحالية. ويبرز المشروع أهمية إشراك المكتبات والباحثين في اختبار البنية الرقمية قبل الإطلاق الرسمي.",
    category: "المنصات الرقمية",
    publishedAt: "2026-11-17",
    source: "NISO – Member News",
    sourceUrl: "https://www.niso.org/niso-io/2026/12/member-news-announcements-december-io-2026",
    language: "ar"
  }
];

export const NEWS_CATEGORIES = Array.from(new Set(NEWS.map((item) => item.category)));
