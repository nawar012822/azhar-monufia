'use client';

import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { COLLECTIONS } from '@/lib/constants';
import { Access, slugify, hasPermissionAtScope } from '@/lib/repo';
import { Archive, Building2, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';

type Org = {
  id: number; parent_id: number | null; root_id?: number; kind: string; slug?: string;
  path: string; name_ar: string; name_en?: string | null; sort: number; archived_at?: string | null;
};
const KIND_AR: Record<string,string> = { university:'جامعة', faculty:'كلية', department:'قسم' };

export default function OrganizationManagerPanel({
  access, orgs, adminOrgs, onRefresh, flash
}: {
  access: Access; orgs: Org[]; adminOrgs: Org[]; onRefresh: () => void; flash: (message: string) => void;
}) {
  const [parentId,setParentId]=useState('');
  const [nameAr,setNameAr]=useState('');
  const [slug,setSlug]=useState('');
  const [saving,setSaving]=useState(false);
  const [editing,setEditing]=useState<number|null>(null);
  const [editName,setEditName]=useState('');
  const [editNameEn,setEditNameEn]=useState('');
  const [editSort,setEditSort]=useState('100');
  const [busy,setBusy]=useState<number|null>(null);
  const isOwner = !!access.isOwner;
  const active = useMemo(()=>orgs.filter(o=>!o.archived_at),[orgs]);
  const archived = useMemo(()=>orgs.filter(o=>!!o.archived_at),[orgs]);
  const parentOptions = adminOrgs.filter(o=>!o.archived_at && hasPermissionAtScope(access,o.id,'orgs.create'));

  const addOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentId || !nameAr.trim()) return;
    const parent = active.find(o=>o.id===Number(parentId));
    if (!parent) return flash('تعذر تحديد الجهة الأعلى أو أنها مؤرشفة.');
    const kind = parent.kind==='university'?'faculty':'department';
    const valueSlug = slugify(slug) || `org-${Date.now().toString(36)}`;
    setSaving(true);
    const {data,error}=await supabase.from('orgs')
      .insert({parent_id:Number(parentId),slug:valueSlug,name_ar:nameAr.trim(),kind})
      .select('id').single();
    if(error){setSaving(false);return flash('تعذر الإضافة: '+error.message);}
    if(kind==='faculty'){
      const {error:collectionError}=await supabase.from('collections').insert(
        COLLECTIONS.map((item,index)=>({org_id:data.id,slug:item.slug,name_ar:item.name,icon:item.icon,sort:index+1}))
      );
      if(collectionError){
        setSaving(false);setNameAr('');setSlug('');onRefresh();
        return flash('أُضيفت الكلية، لكن إنشاء مجموعات التصنيف التسع لم يكتمل. راجع المجموعات قبل استقبال مواد.');
      }
    }
    setSaving(false);setNameAr('');setSlug('');flash(kind==='faculty'?'تمت إضافة الكلية ومجموعات التصنيف الافتراضية.':'تمت إضافة القسم.');onRefresh();
  };

  const beginEdit=(org:Org)=>{
    setEditing(org.id);setEditName(org.name_ar);setEditNameEn(org.name_en||'');setEditSort(String(org.sort??100));
  };
  const saveEdit=async(org:Org)=>{
    const sort=Number(editSort);
    if(!editName.trim()||!Number.isInteger(sort)||sort<0||sort>100000)return flash('راجع الاسم والترتيب؛ الترتيب رقم صحيح من 0 إلى 100000.');
    setBusy(org.id);
    const {error}=await supabase.rpc('update_org_details',{p_org:org.id,p_name_ar:editName.trim(),p_name_en:editNameEn.trim()||null,p_sort:sort});
    setBusy(null);
    if(error)return flash('تعذر تعديل الجهة: '+error.message);
    setEditing(null);flash('تم تحديث بيانات الجهة.');onRefresh();
  };

  const archive=async(org:Org)=>{
    if(!window.confirm(`أرشفة «${org.name_ar}» وكل الأقسام التابعة لها؟ لن تُحذف أي مادة أو ملف؛ ستختفي من التصفح العام ويمكن استعادتها.`))return;
    setBusy(org.id);
    const {data,error}=await supabase.rpc('archive_org',{p_org:org.id,p_reason:'أرشفة من مركز إدارة الموقع'});
    setBusy(null);
    if(error)return flash('تعذرت الأرشفة: '+error.message);
    flash(`تمت أرشفة الجهة والجهات التابعة. عدد السجلات: ${data??0}.`);onRefresh();
  };

  const restore=async(org:Org)=>{
    if(!window.confirm(`استعادة «${org.name_ar}» وكل الأقسام التابعة لها وإظهارها مجددًا؟`))return;
    setBusy(org.id);
    const {data,error}=await supabase.rpc('restore_org',{p_org:org.id});
    setBusy(null);
    if(error)return flash('تعذرت الاستعادة: '+error.message);
    flash(`تمت استعادة الجهة. عدد السجلات المستعادة: ${data??0}.`);onRefresh();
  };

  const hardDelete=async(org:Org)=>{
    const confirmation=window.prompt(`الحذف النهائي لا يمكن التراجع عنه. لن ينجح إلا إذا كانت الجهة فارغة تمامًا. اكتب اسم الجهة كما هو للتأكيد:`);
    if(confirmation!==org.name_ar)return flash('لم يتم الحذف؛ نص التأكيد غير مطابق.');
    setBusy(org.id);
    const {error}=await supabase.rpc('delete_org_safely',{p_org:org.id});
    setBusy(null);
    if(error)return flash('لم يتم الحذف الآمن: '+error.message);
    flash('تم حذف الجهة الفارغة ومجموعاتها غير المستخدمة.');onRefresh();
  };

  const renderOrg=(org:Org)=>{
    const isEditing=editing===org.id;
    return (
      <div key={org.id} style={{paddingRight:`${Math.max(0,org.path.split('/').length-1)*18}px`}} className="rounded-xl border bg-white p-3">
        {isEditing?(
          <div className="grid gap-2 md:grid-cols-3">
            <input value={editName} onChange={e=>setEditName(e.target.value)} placeholder="الاسم بالعربية" className="rounded-lg border p-2 text-sm"/>
            <input value={editNameEn} onChange={e=>setEditNameEn(e.target.value)} placeholder="English name" dir="ltr" className="rounded-lg border p-2 text-sm"/>
            <input value={editSort} onChange={e=>setEditSort(e.target.value)} type="number" min="0" max="100000" placeholder="الترتيب" className="rounded-lg border p-2 text-sm"/>
            <div className="flex gap-2 md:col-span-3">
              <button type="button" disabled={busy===org.id} onClick={()=>saveEdit(org)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white">حفظ</button>
              <button type="button" onClick={()=>setEditing(null)} className="rounded-lg border px-4 py-2 text-sm">إلغاء</button>
            </div>
          </div>
        ):(
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-gray-100 px-2 py-1 text-[10px] font-bold">{KIND_AR[org.kind]||org.kind}</span>
                <a href={`/browse/${org.path}`} target="_blank" rel="noreferrer" className="font-bold text-[#1B4D3E] hover:underline">{org.name_ar}</a>
              </div>
              <p className="mt-1 text-[10px] text-gray-400" dir="ltr">{org.path}</p>
            </div>
            <div className="flex flex-wrap gap-1">
              {hasPermissionAtScope(access,org.id,'orgs.update') && <button type="button" onClick={()=>beginEdit(org)} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold hover:bg-gray-50"><Pencil className="h-3.5 w-3.5"/> تعديل</button>}
              {hasPermissionAtScope(access,org.id,'orgs.archive') && <button type="button" disabled={busy===org.id} onClick={()=>archive(org)} className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-2.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50 disabled:opacity-40"><Archive className="h-3.5 w-3.5"/> أرشفة</button>}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {parentOptions.length > 0 ? <form onSubmit={addOrg} className="space-y-4 rounded-2xl border bg-white p-5">
        <div className="flex items-center gap-2"><Plus className="h-5 w-5 text-[#1B4D3E]"/><h3 className="font-bold text-[#1B4D3E]">إضافة كلية أو قسم جديد</h3></div>
        <select required value={parentId} onChange={e=>setParentId(e.target.value)} className="w-full rounded-xl border p-3">
          <option value="">اختر الجهة الأعلى...</option>
          {parentOptions.map(o=><option key={o.id} value={o.id}>{'— '.repeat(Math.max(0,o.path.split('/').length-1))}{o.name_ar} ({KIND_AR[o.kind]})</option>)}
        </select>
        <div className="grid gap-3 md:grid-cols-2">
          <input required value={nameAr} onChange={e=>setNameAr(e.target.value)} placeholder="الاسم بالعربية" className="rounded-xl border p-3"/>
          <input dir="ltr" value={slug} onChange={e=>setSlug(e.target.value)} placeholder="رابط لاتيني اختياري مثل: usul-din" className="rounded-xl border p-3"/>
        </div>
        <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#1B4D3E] px-6 py-3 font-bold text-white disabled:opacity-50">
          <Plus className="h-4 w-4"/>{saving?'جارٍ الإضافة...':'إضافة الجهة'}
        </button>
      </form> : <p className="rounded-xl border bg-white p-4 text-sm text-gray-500">لا توجد في نطاقك جهة تملك صلاحية إضافة كلية أو قسم.</p>}

      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold text-gray-900"><Building2 className="h-5 w-5"/> الهيكل النشط</h3><span className="text-xs text-gray-500">{active.length} جهة</span></div>
        {active.map(renderOrg)}
        {active.length===0&&<p className="rounded-xl border bg-white p-6 text-center text-sm text-gray-500">لا توجد جهات نشطة في نطاق إدارتك.</p>}
      </section>

      {(isOwner || archived.some(org=>hasPermissionAtScope(access,org.id,'orgs.restore')))&&<section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
        <div className="flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 font-bold text-amber-950"><Archive className="h-5 w-5"/> الأرشيف والاستعادة</h3><span className="text-xs text-amber-800">{archived.length} جهة مؤرشفة</span></div>
        <p className="text-xs leading-6 text-amber-900">الأرشفة لا تحذف المواد ولا الملفات. الحذف النهائي يظهر فقط بعد الأرشفة، وتمنعه قاعدة البيانات تلقائيًا إذا وُجدت أقسام أو مواد أو أعضاء أو محتوى مرتبط.</p>
        {archived.map(org=>(
          <div key={org.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3">
            <div><p className="font-bold text-gray-900">{org.name_ar}</p><p className="text-[10px] text-gray-400" dir="ltr">{org.path}</p></div>
            <div className="flex flex-wrap gap-2">
              {hasPermissionAtScope(access,org.id,'orgs.restore') && <button type="button" disabled={busy===org.id} onClick={()=>restore(org)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-40"><RotateCcw className="h-3.5 w-3.5"/> استعادة</button>}
              {isOwner && <button type="button" disabled={busy===org.id} onClick={()=>hardDelete(org)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-40"><Trash2 className="h-3.5 w-3.5"/> حذف نهائي آمن</button>}
            </div>
          </div>
        ))}
        {archived.length===0&&<p className="rounded-xl border border-dashed border-amber-300 bg-white p-5 text-center text-sm text-gray-500">الأرشيف فارغ حاليًا.</p>}
      </section>}
    </div>
  );
}
