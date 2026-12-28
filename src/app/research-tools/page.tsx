'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpenCheck, Clipboard, Copy, Download, FileText, ListPlus, Search, Sparkles, Trash2 } from 'lucide-react';

type CitationType = 'book' | 'article' | 'web';
const stopWords = new Set([
  'من','في','على','إلى','الى','عن','مع','هذا','هذه','ذلك','تلك','التي','الذي','هو','هي','كان','كانت','وقد','كما','ثم','أو','او','بين','بعد','قبل','عند','كل','بعض','ما','لا','لم','لن','إن','أن','إنه','انه','وهو','وهي','ال','the','and','for','with','from','that','this','are','was','were','into','about','using','use','based','study','research'
]);
const clean = (value: string) => value.trim().replace(/\s+/g, ' ');

export default function ResearchToolsPage() {
  const [type,setType]=useState<CitationType>('book');
  const [author,setAuthor]=useState('');
  const [year,setYear]=useState('');
  const [title,setTitle]=useState('');
  const [container,setContainer]=useState('');
  const [volume,setVolume]=useState('');
  const [issue,setIssue]=useState('');
  const [pages,setPages]=useState('');
  const [doi,setDoi]=useState('');
  const [url,setUrl]=useState('');
  const [citationStyle,setCitationStyle]=useState<'apa'|'bibtex'|'ris'>('apa');
  const [bibliography,setBibliography]=useState<string[]>([]);
  const [copied,setCopied]=useState('');
  const [text,setText]=useState('');
  const [topic,setTopic]=useState('');
  const [problem,setProblem]=useState('');
  const [field,setField]=useState('المكتبات والمعلومات');
  const [plan,setPlan]=useState('');

  const keywordResults=useMemo(()=>{
    const tokens=(text.toLowerCase().match(/[\u0621-\u064Aa-z][\u0621-\u064Aa-z0-9-]{1,}/gi)||[])
      .map(x=>x.replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').trim())
      .filter(x=>x.length>2&&!stopWords.has(x)&&!/^\d+$/.test(x));
    const counts=new Map<string,number>();
    tokens.forEach(x=>counts.set(x,(counts.get(x)||0)+1));
    return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,15);
  },[text]);

  const generated=useMemo(()=>{
    if(!clean(title)) return '';
    const a=clean(author)||'مؤلف غير محدد';
    const y=clean(year)||'دون تاريخ';
    const t=clean(title);
    const c=clean(container);
    const d=clean(doi).replace(/^https?:\/\/(doi\.org\/)?/i,'');
    const u=clean(url);
    if(citationStyle==='apa'){
      if(type==='book') return a+' ('+y+'). '+t+'. '+(c||'')+(d?' https://doi.org/'+d:'');
      if(type==='article') return a+' ('+y+'). '+t+'. '+(c?'*'+c+'*':'')+(volume? ', '+volume:'')+(issue?'('+issue+')':'')+(pages?', '+pages:'')+'. '+(d?'https://doi.org/'+d:u);
      return a+' ('+y+'). '+t+'. '+(c||'')+'. '+(u||'');
    }
    const key=(a.split(/[ ,]/)[0]||'source').toLowerCase().replace(/[^a-z0-9]/g,'')+(y.match(/\d{4}/)?.[0]||'nd');
    if(citationStyle==='bibtex'){
      const kind=type==='book'?'@book':type==='article'?'@article':'@misc';
      return kind+'{'+key+',\n  author = {'+a+'},\n  title = {'+t+'},\n  year = {'+y+'}'+(c?',\n  '+(type==='book'?'publisher':'journal')+' = {'+c+'}':'')+(volume?',\n  volume = {'+volume+'}':'')+(issue?',\n  number = {'+issue+'}':'')+(pages?',\n  pages = {'+pages+'}':'')+(d?',\n  doi = {'+d+'}':'')+(u?',\n  url = {'+u+'}':'')+'\n}';
    }
    return 'TY  - '+(type==='book'?'BOOK':type==='article'?'JOUR':'ELEC')+'\nAU  - '+a+'\nTI  - '+t+'\nPY  - '+y+'\n'+(c?'T2  - '+c+'\n':'')+(volume?'VL  - '+volume+'\n':'')+(issue?'IS  - '+issue+'\n':'')+(pages?'SP  - '+pages+'\n':'')+(d?'DO  - '+d+'\n':'')+(u?'UR  - '+u+'\n':'')+'ER  -';
  },[author,year,title,container,volume,issue,pages,doi,url,type,citationStyle]);

  const copy = async (value:string,label:string) => {
    try { await navigator.clipboard.writeText(value); setCopied(label); window.setTimeout(()=>setCopied(''),1800); }
    catch { setCopied('تعذر النسخ؛ حدد النص وانسخه يدويًا'); }
  };
  const downloadText = (name:string,value:string) => {
    const blob=new Blob([value],{type:'text/plain;charset=utf-8'});
    const href=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=href; a.download=name; a.click(); URL.revokeObjectURL(href);
  };
  const createPlan=()=>{
    if(!clean(topic)) {setPlan('اكتب عنوانًا أو موضوعًا مبدئيًا أولًا.');return;}
    setPlan([
      'عنوان مبدئي: '+clean(topic),
      'مجال الدراسة: '+clean(field),
      '',
      '1. مقدمة الدراسة',
      'عرض تمهيدي للموضوع وسياقه العلمي.',
      '',
      '2. مشكلة الدراسة',
      clean(problem)||'صياغة المشكلة في صورة سؤال رئيس وأسئلة فرعية بعد مراجعة الأدبيات.',
      '',
      '3. أهمية الدراسة',
      'توضيح الأهمية العلمية والتطبيقية والجهات المستفيدة.',
      '',
      '4. أهداف الدراسة',
      'تحديد أهداف قابلة للفحص ومتسقة مع المشكلة.',
      '',
      '5. تساؤلات الدراسة أو فروضها',
      'صياغة أسئلة أو فروض قابلة للإجابة وفق المنهج المختار.',
      '',
      '6. حدود الدراسة ومصطلحاتها',
      'الحدود الموضوعية والمكانية والزمنية والبشرية، والتعريفات الإجرائية.',
      '',
      '7. الدراسات السابقة والإطار النظري',
      'جمع الدراسات ذات الصلة وتحليلها ومقارنة مناهجها ونتائجها.',
      '',
      '8. المنهج والإجراءات',
      'تحديد المنهج ومجتمع الدراسة والعينة وأدوات جمع البيانات وأساليب التحليل.',
      '',
      '9. الجدول الزمني',
      'تقسيم العمل إلى مراجعة أدبيات، جمع بيانات، تحليل، كتابة، ومراجعة.',
      '',
      '10. قائمة مراجع أولية',
      'تُضاف المصادر الفعلية التي تمت قراءتها والتحقق من بياناتها.'
    ].join('\n'));
  };

  return (
    <main className="flex-1 bg-[#F8F6F0] py-10 px-4" dir="rtl">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-bold text-[#B59555] mb-2">مركز المعرفة</p>
            <h1 className="text-3xl md:text-4xl font-bold text-[#1B4D3E] font-serif">مركز أدوات الباحث</h1>
            <p className="text-gray-600 mt-3 max-w-3xl leading-7">أدوات محلية بسيطة لتنظيم المراجع وصياغة بيانات الاستشهاد وتجهيز مسودات أولية. لا تُرسل المدخلات إلى خدمة خارجية.</p>
          </div>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 bg-white border rounded-xl px-4 py-2.5"><ArrowLeft className="w-4 h-4"/> الرئيسية</Link>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <section className="bg-white rounded-2xl border p-5 md:p-6">
            <div className="flex items-center gap-2 mb-5"><FileText className="w-5 h-5 text-[#B59555]"/><h2 className="text-xl font-bold text-[#1B4D3E]">مولّد الاستشهادات</h2></div>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <label className="text-sm font-bold">نوع المصدر
                <select value={type} onChange={e=>setType(e.target.value as CitationType)} className="mt-2 w-full border rounded-xl p-3 bg-white">
                  <option value="book">كتاب</option><option value="article">مقال بدورية</option><option value="web">صفحة ويب</option>
                </select>
              </label>
              <label className="text-sm font-bold">صيغة التصدير
                <select value={citationStyle} onChange={e=>setCitationStyle(e.target.value as any)} className="mt-2 w-full border rounded-xl p-3 bg-white">
                  <option value="apa">APA – صيغة مبسطة</option><option value="bibtex">BibTeX</option><option value="ris">RIS</option>
                </select>
              </label>
            </div>
            <div className="space-y-3">
              <label className="block text-sm font-bold">المؤلف أو الجهة<input value={author} onChange={e=>setAuthor(e.target.value)} placeholder="اسم المؤلف كما يظهر في المصدر" className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-bold">سنة النشر<input value={year} onChange={e=>setYear(e.target.value)} placeholder="2026" className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
                <label className="block text-sm font-bold">المجلد<input value={volume} onChange={e=>setVolume(e.target.value)} placeholder="اختياري" className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
              </div>
              <label className="block text-sm font-bold">عنوان المصدر<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="العنوان الكامل" className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
              <label className="block text-sm font-bold">{type==='book'?'الناشر':type==='article'?'اسم الدورية':'اسم الموقع'}<input value={container} onChange={e=>setContainer(e.target.value)} placeholder="الجهة أو الدورية" className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
              {type==='article' && <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-bold">العدد<input value={issue} onChange={e=>setIssue(e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal"/></label><label className="block text-sm font-bold">الصفحات<input value={pages} onChange={e=>setPages(e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal"/></label></div>}
              <label className="block text-sm font-bold">DOI<input value={doi} onChange={e=>setDoi(e.target.value)} placeholder="اختياري" className="mt-1 w-full border rounded-xl p-3 font-normal" dir="ltr"/></label>
              <label className="block text-sm font-bold">الرابط<input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://..." className="mt-1 w-full border rounded-xl p-3 font-normal" dir="ltr"/></label>
            </div>
            <div className="mt-5 rounded-xl border bg-[#FCFBF8] p-4">
              <div className="text-xs font-bold text-gray-500 mb-2">المخرَج – راجع البيانات قبل الاستخدام</div>
              <pre className="whitespace-pre-wrap break-words text-sm leading-7 text-gray-800 font-sans" dir="auto">{generated||'أدخل عنوان المصدر لعرض الاستشهاد.'}</pre>
              <div className="flex flex-wrap gap-2 mt-3">
                <button type="button" disabled={!generated} onClick={()=>copy(generated,'تم نسخ الاستشهاد')} className="px-3 py-2 rounded-lg bg-[#1B4D3E] text-white text-xs font-bold disabled:opacity-40"><Copy className="inline w-3.5 h-3.5 ml-1"/>نسخ</button>
                <button type="button" disabled={!generated} onClick={()=>setBibliography(prev=>[...prev,generated])} className="px-3 py-2 rounded-lg border text-[#1B4D3E] text-xs font-bold disabled:opacity-40"><ListPlus className="inline w-3.5 h-3.5 ml-1"/>إضافة للقائمة</button>
              </div>
              {copied && <p role="status" className="text-xs text-green-700 mt-2">{copied}</p>}
            </div>
          </section>

          <div className="space-y-6">
            <section className="bg-white rounded-2xl border p-5 md:p-6">
              <div className="flex items-center gap-2 mb-4"><BookOpenCheck className="w-5 h-5 text-[#B59555]"/><h2 className="text-xl font-bold text-[#1B4D3E]">منظم قائمة المراجع</h2></div>
              <p className="text-sm text-gray-600 leading-6 mb-3">اجمع الاستشهادات التي أنشأتها في هذه الجلسة، ثم انسخها أو نزّلها كنص. القائمة لا تُحفظ على الخادم.</p>
              <div className="flex items-center justify-between text-sm mb-3"><span className="font-bold">عدد المراجع: {bibliography.length}</span><button type="button" onClick={()=>setBibliography([])} disabled={!bibliography.length} className="text-red-600 disabled:opacity-40"><Trash2 className="inline w-4 h-4 ml-1"/>مسح القائمة</button></div>
              <div className="max-h-56 overflow-auto border rounded-xl p-3 bg-gray-50">
                {bibliography.length?bibliography.map((entry,i)=><p key={i} className="text-xs leading-6 border-b last:border-0 py-2 break-words" dir="auto">{i+1}. {entry}</p>):<p className="text-sm text-gray-400 text-center py-6">لم تُضف مراجع بعد.</p>}
              </div>
              <div className="flex gap-2 mt-3">
                <button type="button" disabled={!bibliography.length} onClick={()=>copy(bibliography.map((x,i)=>(i+1)+'. '+x).join('\n\n'),'تم نسخ القائمة')} className="flex-1 py-2.5 rounded-xl border text-sm font-bold disabled:opacity-40"><Clipboard className="inline w-4 h-4 ml-1"/>نسخ القائمة</button>
                <button type="button" disabled={!bibliography.length} onClick={()=>downloadText('bibliography.txt',bibliography.map((x,i)=>(i+1)+'. '+x).join('\n\n'))} className="flex-1 py-2.5 rounded-xl border text-sm font-bold disabled:opacity-40"><Download className="inline w-4 h-4 ml-1"/>تنزيل TXT</button>
              </div>
            </section>

            <section className="bg-white rounded-2xl border p-5 md:p-6">
              <div className="flex items-center gap-2 mb-4"><Search className="w-5 h-5 text-[#B59555]"/><h2 className="text-xl font-bold text-[#1B4D3E]">مساعد الكلمات المفتاحية</h2></div>
              <p className="text-sm text-gray-600 leading-6 mb-3">أدخل ملخصًا أو نصًا قصيرًا، وستظهر أكثر الكلمات تكرارًا بعد استبعاد بعض الكلمات الشائعة. هذه طريقة إحصائية بسيطة وليست تحليلًا دلاليًا.</p>
              <textarea value={text} onChange={e=>setText(e.target.value)} rows={4} placeholder="الصق ملخص البحث هنا..." className="w-full border rounded-xl p-3 text-sm leading-7"/>
              <div className="mt-3 flex flex-wrap gap-2">
                {keywordResults.length?keywordResults.map(([word,count])=><button type="button" key={word} onClick={()=>copy(word,'تم نسخ الكلمة')} className="text-xs rounded-full bg-[#EAF1ED] text-[#1B4D3E] px-3 py-1.5">{word} <span className="text-gray-500">×{count}</span></button>):<span className="text-xs text-gray-400">ستظهر الكلمات بعد إدخال النص.</span>}
              </div>
            </section>
          </div>
        </div>

        <section className="bg-white rounded-2xl border p-5 md:p-6 mt-6">
          <div className="flex items-center gap-2 mb-4"><Sparkles className="w-5 h-5 text-[#B59555]"/><h2 className="text-xl font-bold text-[#1B4D3E]">قالب أولي لخطة البحث</h2></div>
          <p className="text-sm text-gray-600 leading-6 mb-4">ينشئ هيكلًا إرشاديًا قابلًا للتحرير. لا يُعد خطة معتمدة ولا يغني عن مراجعة المشرف ومناهج البحث المعتمدة بالقسم.</p>
          <div className="grid md:grid-cols-2 gap-3">
            <label className="block text-sm font-bold">موضوع أو عنوان مبدئي<input value={topic} onChange={e=>setTopic(e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal" placeholder="مثال: استخدام المستودعات الرقمية في دعم البحث العلمي"/></label>
            <label className="block text-sm font-bold">المجال<input value={field} onChange={e=>setField(e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
          </div>
          <label className="block text-sm font-bold mt-3">مشكلة الدراسة – إن كانت محددة<textarea value={problem} onChange={e=>setProblem(e.target.value)} rows={2} className="mt-1 w-full border rounded-xl p-3 font-normal" placeholder="اكتب صياغة مبدئية للمشكلة..."/></label>
          <button type="button" onClick={createPlan} className="mt-4 px-5 py-3 rounded-xl bg-[#1B4D3E] text-white font-bold text-sm">إنشاء الهيكل الإرشادي</button>
          {plan && <div className="mt-4 rounded-xl border bg-[#FCFBF8] p-4"><pre className="whitespace-pre-wrap font-sans text-sm leading-7" dir="auto">{plan}</pre><button type="button" onClick={()=>downloadText('research-plan-outline.txt',plan)} className="mt-3 px-4 py-2 rounded-lg border text-sm font-bold"><Download className="inline w-4 h-4 ml-1"/>تنزيل القالب</button></div>}
        </section>

        <div className="mt-7 rounded-2xl border border-[#E6DDC9] bg-[#F7F1E5] p-4 text-xs text-[#5D533F] leading-7">ملاحظة: مولّد الاقتباسات ينسق المعلومات التي تدخلها فقط، ولا يتحقق تلقائيًا من صحة أسماء المؤلفين أو تاريخ النشر أو DOI. راجع بيانات المصدر الأصلي ودليل APA قبل التسليم النهائي.</div>
      </div>
    </main>
  );
}
