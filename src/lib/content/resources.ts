export type KnowledgeResource = {
  id: string;
  title: string;
  description: string;
  category: string;
  provider: string;
  url: string;
  access: "مفتوح" | "مجاني مع تسجيل" | "قد يتطلب اشتراكًا";
  language: "عربي" | "إنجليزي" | "متعدد";
  note?: string;
};

export const RESOURCES: KnowledgeResource[] = [
  {
    id: "dcmi",
    title: "مبادرة دبلن كور للبيانات الوصفية",
    description: "المرجع الرسمي لعناصر Dublin Core ومفردات البيانات الوصفية، ويفيد في توحيد وصف الكتب والأبحاث والمواد الرقمية.",
    category: "الفهرسة والبيانات الوصفية",
    provider: "Dublin Core Metadata Initiative",
    url: "https://www.dublincore.org/specifications/dublin-core/dces/",
    access: "مفتوح",
    language: "إنجليزي"
  },
  {
    id: "oai-pmh",
    title: "بروتوكول OAI-PMH",
    description: "المواصفة الرسمية لبروتوكول حصاد البيانات الوصفية بين المستودعات وخدمات الفهرسة، مع شرح الأفعال والمعاملات والاستجابات.",
    category: "المستودعات الرقمية",
    provider: "Open Archives Initiative",
    url: "https://www.openarchives.org/OAI/openarchivesprotocol.html",
    access: "مفتوح",
    language: "إنجليزي"
  },
  {
    id: "unesco-open-science",
    title: "توصية اليونسكو بشأن العلم المفتوح",
    description: "وثيقة دولية مرجعية تشرح مبادئ العلم المفتوح وقيمه وإتاحة المعرفة مع مراعاة الخصوصية وحقوق الملكية والاعتبارات الأخلاقية.",
    category: "الوصول المفتوح والسياسات",
    provider: "UNESCO",
    url: "https://www.unesco.org/en/open-science/about",
    access: "مفتوح",
    language: "متعدد"
  },
  {
    id: "opendoar",
    title: "دليل المستودعات المفتوحة OpenDOAR",
    description: "دليل عالمي للمستودعات الأكاديمية المفتوحة، يمكن استخدامه للتعرف على المستودعات وسياساتها ونطاق مجموعاتها.",
    category: "المستودعات الرقمية",
    provider: "Jisc – OpenDOAR",
    url: "https://v2.sherpa.ac.uk/opendoar/",
    access: "مفتوح",
    language: "إنجليزي"
  },
  {
    id: "doaj",
    title: "دليل الدوريات مفتوحة الوصول DOAJ",
    description: "فهرس للدوريات العلمية مفتوحة الوصول، مع معلومات عن سياسات النشر والبيانات الوصفية وإمكانية حصاد السجلات.",
    category: "الدوريات والنشر العلمي",
    provider: "Directory of Open Access Journals",
    url: "https://doaj.org/",
    access: "مفتوح",
    language: "إنجليزي"
  },
  {
    id: "openalex",
    title: "OpenAlex – الفهرس المفتوح للبحث العلمي",
    description: "فهرس مفتوح للأعمال العلمية والمؤلفين والجهات والدوريات والعلاقات البحثية، وله واجهة بحث وواجهات برمجية وبيانات قابلة لإعادة الاستخدام وفق شروطه.",
    category: "قواعد البيانات البحثية",
    provider: "OpenAlex",
    url: "https://openalex.org/",
    access: "مفتوح",
    language: "إنجليزي",
    note: "راجع سياسة الاستخدام وحدود واجهة API قبل أي استخدام آلي مكثف."
  },
  {
    id: "orcid",
    title: "ORCID – المعرّف الرقمي للباحث",
    description: "خدمة معرّفات الباحثين التي تساعد على التمييز بين أصحاب الأسماء المتشابهة وربط الباحث بأعماله وانتماءاته.",
    category: "معرّفات الباحثين",
    provider: "ORCID",
    url: "https://orcid.org/",
    access: "مفتوح",
    language: "متعدد"
  },
  {
    id: "crossref",
    title: "Crossref – بيانات المنشورات والمعرّفات",
    description: "خدمات وواجهات لاسترجاع بيانات المنشورات المسجلة لدى Crossref والتحقق من DOI والبيانات الببليوجرافية.",
    category: "قواعد البيانات البحثية",
    provider: "Crossref",
    url: "https://www.crossref.org/documentation/retrieve-metadata/rest-api/",
    access: "مفتوح",
    language: "إنجليزي",
    note: "البيانات المسترجعة تحتاج مراجعة قبل اعتمادها في سجل المستودع."
  },
  {
    id: "zotero",
    title: "Zotero – إدارة المراجع",
    description: "أداة لإدارة المصادر والاستشهادات وتنظيم ملفات البحث وإنشاء قوائم المراجع، مع إضافات للمتصفحات ومعالجات النصوص.",
    category: "إدارة المراجع",
    provider: "Zotero",
    url: "https://www.zotero.org/support/",
    access: "مفتوح",
    language: "متعدد",
    note: "البرنامج الأساسي مجاني، وبعض خدمات المزامنة والتخزين الإضافية لها حدود وخطط مدفوعة."
  },
  {
    id: "dspace-docs",
    title: "وثائق DSpace",
    description: "وثائق منصة مفتوحة المصدر مستخدمة في بناء المستودعات المؤسسية، وتشمل الإيداع والمجموعات والبيانات الوصفية والإدارة والتكامل.",
    category: "برمجيات المكتبات",
    provider: "DSpace / LYRASIS",
    url: "https://wiki.lyrasis.org/display/DSDOC",
    access: "مفتوح",
    language: "إنجليزي"
  },
  {
    id: "creative-commons",
    title: "تراخيص المشاع الإبداعي",
    description: "مرجع لفهم تراخيص إعادة الاستخدام والنسب والمشاركة بالمثل والقيود التجارية، ويساعد في توثيق شروط إتاحة المواد.",
    category: "حقوق الملكية الفكرية",
    provider: "Creative Commons",
    url: "https://creativecommons.org/share-your-work/cclicenses/",
    access: "مفتوح",
    language: "متعدد"
  },
  {
    id: "e-lis",
    title: "E-LIS – مستودع أبحاث المكتبات والمعلومات",
    description: "مستودع متخصص في بحوث المكتبات وعلوم المعلومات، مفيد للتعرف على الإنتاج العلمي في التخصص وممارسات المستودعات.",
    category: "المستودعات الرقمية",
    provider: "E-LIS",
    url: "https://eprints.rclis.org/",
    access: "مفتوح",
    language: "متعدد"
  },
  {
    id: "ifla",
    title: "الاتحاد الدولي لجمعيات ومؤسسات المكتبات IFLA",
    description: "مصدر للمعايير والإرشادات والأخبار المهنية واللجان المتخصصة والمواد المتعلقة بإدارة المكتبات والتحول الرقمي.",
    category: "المعايير والسياسات",
    provider: "IFLA",
    url: "https://www.ifla.org/",
    access: "مفتوح",
    language: "متعدد"
  }
];

export const RESOURCE_CATEGORIES = Array.from(new Set(RESOURCES.map((item) => item.category)));
