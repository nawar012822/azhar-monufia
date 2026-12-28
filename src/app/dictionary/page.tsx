'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookA, ExternalLink, Search } from 'lucide-react';
import { DICTIONARY, DICTIONARY_CATEGORIES } from '@/lib/content/dictionary';
import { supabase } from '@/lib/supabase';

export default function DictionaryPage() {
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const [expanded,setExpanded]=useState<string|null>(null);
  const [editorialTerms,setEditorialTerms]=useState<any[]>([]);
  useEffect(() => {
    let active = true;
    void supabase.from('section_content')
      .select('id,title,summary,category,source_name,source_url,entry_data')
      .eq('section_key','dictionary').eq('status','published')
      .order('published_at',{ascending:false}).limit(500)
      .then(({data}) => {
        if(active && data) setEditorialTerms(data.map((row:any)=>({
          id:row.id,termAr:row.title,termEn:row.entry_data?.termEn || '',
          definition:row.summary,category:row.category,source:row.source_name,sourceUrl:row.source_url
        })));
      });
    return () => { active = false; };
  }, []);
  const allTerms = useMemo(() => [...editorialTerms, ...DICTIONARY].filter((item,index,list)=>list.findIndex(x=>x.id===item.id)===index),[editorialTerms]);
  const categories = useMemo(() => Array.from(new Set([...DICTIONARY_CATEGORIES,...editorialTerms.map((item:any)=>item.category).filter(Boolean)])),[editorialTerms]);
  const items=useMemo(()=>allTerms.filter(item=>{
    const text=(item.termAr+' '+item.termEn+' '+item.definition+' '+item.category).toLowerCase();
    return (!query||text.includes(query.trim().toLowerCase()))&&(!category||item.category===category);
  }),[allTerms,query,category]);

  return (
    <main className="flex-1 bg-[#F8F6F0] py-10 px-4" dir="rtl">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-bold text-[#B59555] mb-2">مركز المعرفة</p>
            <h1 className="text-3xl md:text-4xl font-bold text-[#1B4D3E] font-serif">قاموس المكتبات والمعلومات</h1>
            <p className="text-gray-600 mt-3 max-w-3xl leading-7">مصطلحات عربية وإنجليزية تساعد على فهم مفاهيم الفهرسة والمستودعات والرقمنة والبحث والاسترجاع.</p>
          </div>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 bg-white border rounded-xl px-4 py-2.5"><ArrowLeft className="w-4 h-4"/> الرئيسية</Link>
        </div>

        <div className="bg-white rounded-2xl border p-4 md:p-5 mb-5 grid md:grid-cols-[1fr_260px] gap-3">
          <label className="relative block">
            <span className="sr-only">ابحث عن مصطلح</span>
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400"/>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="اكتب المصطلح بالعربية أو الإنجليزية..." className="w-full pr-11 pl-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-[#1B4D3E]"/>
          </label>
          <select aria-label="تصنيف المصطلحات" value={category} onChange={e=>setCategory(e.target.value)} className="w-full p-3 border rounded-xl bg-white">
            <option value="">كل المجالات</option>
            {categories.map(c=><option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="flex justify-between text-sm text-gray-500 mb-4">
          <span>{items.length} مصطلحًا</span>
          <span>كل تعريف مرتبط بمصدر للاستزادة.</span>
        </div>

        <div className="space-y-3">
          {items.map(item=>(
            <article key={item.id} className="bg-white border rounded-2xl overflow-hidden">
              <button type="button" onClick={()=>setExpanded(expanded===item.id?null:item.id)} aria-expanded={expanded===item.id} className="w-full p-4 md:p-5 text-right flex items-center justify-between gap-4 hover:bg-gray-50">
                <span className="min-w-0">
                  <span className="block text-base md:text-lg font-bold text-[#1B4D3E]">{item.termAr}</span>
                  <span className="block text-sm text-gray-500 mt-1" dir="ltr">{item.termEn}</span>
                </span>
                <span className="shrink-0 text-xs bg-[#EAF1ED] text-[#1B4D3E] rounded-full px-3 py-1.5">{item.category}</span>
              </button>
              {expanded===item.id && (
                <div className="border-t bg-[#FCFBF8] px-5 py-4">
                  <p className="text-sm text-gray-700 leading-8">{item.definition}</p>
                  <p className="text-xs text-gray-400 mt-3">المصدر: {item.source}</p>
                  <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-[#1B4D3E] font-bold mt-2 hover:underline">المصدر والتفاصيل <ExternalLink className="w-4 h-4"/></a>
                </div>
              )}
            </article>
          ))}
        </div>
        {items.length===0 && <div className="bg-white border rounded-2xl p-12 text-center text-gray-500"><BookA className="w-10 h-10 mx-auto mb-3 text-gray-300"/>لا توجد مصطلحات تطابق البحث.</div>}
        <div className="mt-7 text-xs text-gray-500 leading-6">التعريفات صياغات تعليمية موجزة للمساعدة على الفهم، وليست بديلًا عن الرجوع إلى المواصفات والمصادر الأصلية. القاموس قابل للمراجعة والتوسعة بإشراف متخصصين.</div>
      </div>
    </main>
  );
}
