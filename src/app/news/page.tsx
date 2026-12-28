'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, ExternalLink, Newspaper, Search } from 'lucide-react';
import { NEWS, NEWS_CATEGORIES } from '@/lib/content/news';
import { supabase } from '@/lib/supabase';

const dateAr = (value: string) => new Date(value + 'T12:00:00').toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });

export default function NewsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [editorialNews, setEditorialNews] = useState<any[]>([]);
  useEffect(() => {
    let active = true;
    void supabase.from('section_content')
      .select('id,title,summary,category,source_name,source_url,language,featured,published_at')
      .eq('section_key', 'news').eq('status', 'published')
      .order('published_at', { ascending: false }).limit(200)
      .then(({ data }) => {
        if (active && data) setEditorialNews(data.map((row: any) => ({
          id: row.id,
          title: row.title,
          summary: row.summary,
          category: row.category,
          publishedAt: String(row.published_at || '').slice(0,10),
          source: row.source_name,
          sourceUrl: row.source_url,
          language: row.language === 'en' ? 'en' : 'ar',
          featured: row.featured
        })));
      });
    return () => { active = false; };
  }, []);
  const allNews = useMemo(() => [...editorialNews, ...NEWS].filter((item, index, list) => list.findIndex(x => x.id === item.id) === index), [editorialNews]);
  const categories = useMemo(() => Array.from(new Set([...NEWS_CATEGORIES, ...editorialNews.map((item: any) => item.category).filter(Boolean)])), [editorialNews]);
  const items = useMemo(() => allNews.filter((item) => {
    const text = (item.title + ' ' + item.summary + ' ' + item.source).toLowerCase();
    return (!query || text.includes(query.trim().toLowerCase())) && (!category || item.category === category);
  }).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)), [allNews, query, category]);

  return (
    <main className="flex-1 bg-[#F8F6F0] py-10 px-4" dir="rtl">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-bold text-[#B59555] mb-2">مركز المعرفة</p>
            <h1 className="text-3xl md:text-4xl font-bold text-[#1B4D3E] font-serif">أخبار المكتبات والمعلومات</h1>
            <p className="text-gray-600 mt-3 max-w-3xl leading-7">متابعة منتقاة للأخبار المهنية والعلمية من جهاتها الأصلية، مع تاريخ النشر واسم المصدر ورابط الخبر الكامل.</p>
          </div>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 bg-white border rounded-xl px-4 py-2.5 hover:text-[#1B4D3E]"><ArrowLeft className="w-4 h-4"/> الرئيسية</Link>
        </div>

        <div className="bg-white border rounded-2xl p-4 md:p-5 mb-6 grid md:grid-cols-[1fr_260px] gap-3">
          <label className="relative block">
            <span className="sr-only">ابحث في الأخبار</span>
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400"/>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث في عنوان الخبر أو ملخصه أو مصدره..." className="w-full pr-11 pl-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-[#1B4D3E]"/>
          </label>
          <select aria-label="تصنيف الأخبار" value={category} onChange={e=>setCategory(e.target.value)} className="w-full p-3 border rounded-xl bg-white">
            <option value="">كل التصنيفات</option>
            {categories.map(c=><option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="flex items-center justify-between mb-4 text-sm text-gray-500">
          <span>عدد الأخبار: {items.length}</span>
          <span>آخر تحديث: محتوى تحريري مراجع</span>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {items.map((item, index) => (
            <article key={item.id} className="bg-white rounded-2xl border border-gray-200 p-5 md:p-6 flex flex-col shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4D3E] bg-[#EAF1ED] rounded-full px-3 py-1.5"><Newspaper className="w-3.5 h-3.5"/>{item.category}</span>
                {item.featured && <span className="text-[11px] font-bold text-[#8A6D1C] bg-[#F7F1E5] rounded-full px-2.5 py-1">مختار</span>}
              </div>
              <h2 className="text-lg font-bold leading-8 text-[#1B4D3E] mb-3">{item.title}</h2>
              <p className="text-sm text-gray-600 leading-7 flex-1">{item.summary}</p>
              <div className="border-t mt-5 pt-4 space-y-2">
                <p className="text-xs text-gray-500 flex items-center gap-2"><CalendarDays className="w-4 h-4"/>{dateAr(item.publishedAt)}</p>
                <p className="text-xs text-gray-500">المصدر: {item.source}</p>
                <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-bold text-[#1B4D3E] hover:underline pt-1">قراءة الخبر في مصدره الأصلي <ExternalLink className="w-4 h-4"/></a>
              </div>
            </article>
          ))}
        </div>
        {items.length===0 && <div className="bg-white rounded-2xl border p-12 text-center text-gray-500">لا توجد أخبار تطابق البحث الحالي.</div>}
        <div className="mt-8 rounded-2xl border border-[#E6DDC9] bg-[#F7F1E5] p-4 text-sm text-[#5D533F] leading-7">
          <strong>سياسة التحرير:</strong> الملخصات هنا صياغة عربية موجزة وليست نقلًا حرفيًا. المصدر الأصلي هو المرجع النهائي للتفاصيل والمواعيد وشروط التقديم. تُراجع الروابط والتواريخ دوريًا قبل إضافة أخبار جديدة.
        </div>
      </div>
    </main>
  );
}
