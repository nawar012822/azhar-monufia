'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, LibraryBig, Search } from 'lucide-react';
import { RESOURCES, RESOURCE_CATEGORIES } from '@/lib/content/resources';
import { supabase } from '@/lib/supabase';

export default function ResourcesPage() {
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const [editorialResources,setEditorialResources]=useState<any[]>([]);
  useEffect(() => {
    let active = true;
    void supabase.from('section_content')
      .select('id,title,summary,category,source_name,source_url,language,entry_data')
      .eq('section_key','resources').eq('status','published')
      .order('published_at',{ascending:false}).limit(200)
      .then(({data}) => {
        if(active && data) setEditorialResources(data.map((row:any)=>({
          id:row.id,title:row.title,description:row.summary,category:row.category,
          provider:row.source_name,url:row.source_url,
          access:row.entry_data?.access || 'مفتوح',language:row.language || 'متعدد',
          note:row.entry_data?.note || ''
        })));
      });
    return () => { active = false; };
  }, []);
  const allResources = useMemo(() => [...editorialResources, ...RESOURCES].filter((item,index,list)=>list.findIndex(x=>x.id===item.id)===index),[editorialResources]);
  const categories = useMemo(() => Array.from(new Set([...RESOURCE_CATEGORIES,...editorialResources.map((item:any)=>item.category).filter(Boolean)])),[editorialResources]);
  const items=useMemo(()=>allResources.filter(item=>{
    const text=(item.title+' '+item.description+' '+item.provider+' '+item.category).toLowerCase();
    return (!query||text.includes(query.trim().toLowerCase()))&&(!category||item.category===category);
  }),[allResources,query,category]);

  return (
    <main className="flex-1 bg-[#F8F6F0] py-10 px-4" dir="rtl">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-bold text-[#B59555] mb-2">مركز المعرفة</p>
            <h1 className="text-3xl md:text-4xl font-bold text-[#1B4D3E] font-serif">مكتبة الموارد العلمية</h1>
            <p className="text-gray-600 mt-3 max-w-3xl leading-7">مجموعة منتقاة من المعايير والأدلة والفهارس وقواعد البيانات والأدوات المرجعية التي تفيد طلاب المكتبات والمعلومات والباحثين.</p>
          </div>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 bg-white border rounded-xl px-4 py-2.5"><ArrowLeft className="w-4 h-4"/> الرئيسية</Link>
        </div>

        <div className="bg-white border rounded-2xl p-4 md:p-5 mb-6 grid md:grid-cols-[1fr_280px] gap-3">
          <label className="relative block">
            <span className="sr-only">ابحث في الموارد</span>
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400"/>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث باسم المورد أو وصفه أو الجهة..." className="w-full pr-11 pl-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-[#1B4D3E]"/>
          </label>
          <select aria-label="تصنيف الموارد" value={category} onChange={e=>setCategory(e.target.value)} className="w-full p-3 border rounded-xl bg-white">
            <option value="">كل التصنيفات</option>
            {categories.map(c=><option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
          <span>الموارد المعروضة: {items.length}</span>
          <span>روابط خارجية موثقة – لا يتم نسخ ملفات محمية إلى المستودع.</span>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {items.map(item=>(
            <article key={item.id} className="bg-white rounded-2xl border p-5 flex flex-col shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold text-[#1B4D3E] bg-[#EAF1ED] rounded-full px-3 py-1.5">{item.category}</span>
                <span className="text-[11px] font-bold text-gray-500 bg-gray-100 rounded-full px-2.5 py-1">{item.access}</span>
              </div>
              <h2 className="text-lg font-bold text-[#1B4D3E] leading-7 mb-2">{item.title}</h2>
              <p className="text-xs text-gray-400 mb-3">{item.provider} · {item.language}</p>
              <p className="text-sm leading-7 text-gray-600 flex-1">{item.description}</p>
              {item.note && <p className="mt-3 rounded-lg bg-[#F7F1E5] px-3 py-2 text-xs text-[#6D5B34] leading-6">{item.note}</p>}
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-5 pt-4 border-t flex items-center justify-between text-sm font-bold text-[#1B4D3E] hover:underline">
                <span className="inline-flex items-center gap-2"><LibraryBig className="w-4 h-4"/> فتح المصدر الأصلي</span><ExternalLink className="w-4 h-4"/>
              </a>
            </article>
          ))}
        </div>
        {items.length===0 && <div className="bg-white border rounded-2xl p-12 text-center text-gray-500">لا توجد موارد تطابق البحث.</div>}
        <div className="mt-8 rounded-2xl border border-[#E6DDC9] bg-[#F7F1E5] p-4 text-sm text-[#5D533F] leading-7">
          هذه قائمة إرشادية. وجود رابط في هذه الصفحة لا يعني أن كل محتوى الموقع الخارجي متاح لإعادة النشر؛ تُحترم شروط كل جهة وحقوق النشر، وتظل الروابط الأصلية هي مصدر الوصول.
        </div>
      </div>
    </main>
  );
}
