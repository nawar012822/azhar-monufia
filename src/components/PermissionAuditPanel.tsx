'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { History, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';

type AuditEntry = {
  id:number; actor_id:string|null; target_user_id:string|null; org_id:number|null;
  event_type:string; permission_key:string|null; role_key:string|null;
  old_value:any; new_value:any; details:any; created_at:string;
};
const EVENT_LABEL:Record<string,string>={
  user_permission_changed:'تعديل صلاحية مستخدم',
  role_default_changed:'تعديل قالب دور',
  org_archived:'أرشفة كلية أو قسم',
  org_restored:'استعادة كلية أو قسم',
  org_deleted:'حذف جهة فارغة',
  org_details_updated:'تعديل بيانات جهة'
};
const ROLE_LABEL:Record<string,string>={
  uploader:'رافع مواد',moderator:'مراجع',admin:'مدير كلية أو قسم',
  content_editor:'محرر محتوى',content_publisher:'مسؤول نشر محتوى',content_manager:'مدير محتوى'
};

export default function PermissionAuditPanel({orgs}:{orgs:{id:number;name_ar:string}[]}) {
  const [rows,setRows]=useState<AuditEntry[]>([]);
  const [loading,setLoading]=useState(false);
  const [message,setMessage]=useState('');
  const [expanded,setExpanded]=useState(false);
  const load=async()=>{
    setLoading(true);
    const {data,error}=await supabase.rpc('permission_audit_for_owner',{p_limit:100});
    if(error)setMessage('تعذر تحميل سجل الصلاحيات: '+error.message);
    else{setRows((data||[]) as AuditEntry[]);setMessage('');}
    setLoading(false);
  };
  useEffect(()=>{if(expanded)load();},[expanded]);
  return (
    <section className="rounded-2xl border bg-white p-4 space-y-3">
      <button type="button" onClick={()=>setExpanded(!expanded)} className="flex w-full items-center justify-between gap-3 text-right font-bold">
        <span className="flex items-center gap-2"><History className="h-5 w-5"/> سجل تغييرات الصلاحيات والهيكل</span>
        {expanded?<ChevronUp className="h-5 w-5"/>:<ChevronDown className="h-5 w-5"/>}
      </button>
      {expanded&&<>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs leading-6 text-gray-500">آخر 100 عملية إدارية مسجلة، مع وقت التنفيذ وهوية المنفذ والمستخدم المتأثر.</p>
          <button type="button" onClick={load} className="rounded-lg border p-2 text-gray-600" aria-label="تحديث السجل"><RefreshCw className="h-4 w-4"/></button>
        </div>
        {message&&<p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{message}</p>}
        {loading?<p className="py-5 text-center text-sm text-gray-500">جارٍ التحميل...</p>:
          rows.length===0?<p className="py-5 text-center text-sm text-gray-500">لا توجد عمليات مسجلة حتى الآن.</p>:
          <div className="space-y-2">
            {rows.map(row=>(
              <div key={row.id} className="rounded-xl border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b className="text-sm text-gray-900">{EVENT_LABEL[row.event_type]||row.event_type}</b>
                  <time className="text-[10px] text-gray-500">{new Date(row.created_at).toLocaleString('ar-EG')}</time>
                </div>
                <p className="mt-1 text-xs text-gray-600">
                  {row.permission_key||''}{row.role_key?' • '+(ROLE_LABEL[row.role_key]||row.role_key):''}
                  {row.org_id?' • '+(orgs.find(o=>o.id===row.org_id)?.name_ar||'نطاق رقم '+row.org_id):''}
                </p>
                {row.target_user_id&&<p className="mt-1 text-[10px] text-gray-400" dir="ltr">Target: {row.target_user_id}</p>}
                <p className="mt-1 text-[10px] text-gray-400" dir="ltr">Actor: {row.actor_id||'system'}</p>
              </div>
            ))}
          </div>
        }
      </>}
    </section>
  );
}
