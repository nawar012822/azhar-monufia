'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Save, X, Newspaper, BookOpen, BookA } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Access, hasPermissionAtScope } from '@/lib/repo';

type RoleRow = { org_id: number; section_key: string; role: string };
type OrgRow = { id: number; name_ar: string; path: string; kind: string };
type Entry = {
  id: string; section_key: string; org_id: number; title: string; summary: string;
  category: string; source_name: string; source_url: string; language: string;
  featured: boolean; entry_data: Record<string, any>; status: string;
  published_at: string | null; created_by: string; updated_at: string;
};
type ContentEvent = { id: number; content_id: string; section_key: string; org_id: number; actor_id: string | null; event_type: string; old_status: string | null; new_status: string | null; title: string; created_at: string };
type Form = {
  title: string; summary: string; category: string; source_name: string;
  source_url: string; language: string; extra: string; access: string; featured: boolean; status: string;
};
const SECTIONS = [
  { key: 'news', label: 'الأخبار', icon: Newspaper },
  { key: 'resources', label: 'الموارد العلمية', icon: BookOpen },
  { key: 'dictionary', label: 'قاموس المصطلحات', icon: BookA },
] as const;
const STATUS_LABEL: Record<string, string> = { draft: 'مسودة', review: 'بانتظار المراجعة', published: 'منشور', archived: 'مؤرشف' };
const EVENT_LABEL: Record<string, string> = { created: 'إنشاء مسودة', updated: 'تعديل', submitted_for_review: 'إرسال للمراجعة', published: 'نشر', unpublished: 'إلغاء النشر', archived: 'أرشفة', deleted: 'حذف' };
const EMPTY: Form = { title: '', summary: '', category: '', source_name: '', source_url: '', language: '', extra: '', access: 'مفتوح', featured: false, status: 'draft' };

export default function ContentManagerPanel({ access, roles, orgs }: { access: Access; roles: RoleRow[]; orgs: OrgRow[] }) {
  const [section, setSection] = useState<string>(roles[0]?.section_key || 'news');
  const [scope, setScope] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [events, setEvents] = useState<ContentEvent[]>([]);
  const [form, setForm] = useState<Form>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const permissionActions = ['view','create','update','review','publish','archive','delete'];
  const allowedSections: string[] = useMemo(
    () => SECTIONS.filter(item => orgs.some(o => permissionActions.some(action =>
      hasPermissionAtScope(access,o.id,'content.' + item.key + '.' + action)
    ))).map(item => item.key),
    [access, orgs]
  );
  const sectionScopes = useMemo(() => orgs.filter(o =>
    permissionActions.some(action => hasPermissionAtScope(access,o.id,'content.' + section + '.' + action))
  ), [access, orgs, section]);

  const visibleScopeIds = useMemo(() => {
    const selected = orgs.find(o => o.id === Number(scope));
    if (!selected) return [];
    return sectionScopes
      .filter(o => o.path === selected.path || o.path.startsWith(selected.path + '/'))
      .map(o => o.id);
  }, [orgs, scope, sectionScopes]);

  const canCreate = hasPermissionAtScope(access, Number(scope), 'content.' + section + '.create');
  const canUpdate = hasPermissionAtScope(access, Number(scope), 'content.' + section + '.update');
  const canReview = hasPermissionAtScope(access, Number(scope), 'content.' + section + '.review');
  const canPublish = hasPermissionAtScope(access, Number(scope), 'content.' + section + '.publish');
  const canArchive = hasPermissionAtScope(access, Number(scope), 'content.' + section + '.archive');
  const canDelete = hasPermissionAtScope(access, Number(scope), 'content.' + section + '.delete');

  useEffect(() => {
    if (!allowedSections.includes(section) && allowedSections.length) setSection(allowedSections[0]);
  }, [allowedSections, section]);
  useEffect(() => {
    if (scope && sectionScopes.some(o => String(o.id) === scope)) return;
    if (sectionScopes.length) {
      const university = access.isSuper ? sectionScopes.find(o => o.kind === 'university') : null;
      setScope(String((university || sectionScopes[0]).id));
    } else setScope('');
  }, [access.isSuper, scope, sectionScopes]);

  const load = async () => {
    if (!scope || !section || visibleScopeIds.length === 0) { setEntries([]); return; }
    setLoading(true);
    const [contentResult, eventsResult] = await Promise.all([
      supabase.from('section_content')
        .select('id,section_key,org_id,title,summary,category,source_name,source_url,language,featured,entry_data,status,published_at,created_by,updated_at')
        .eq('section_key', section)
        .in('org_id', visibleScopeIds)
        .order('updated_at', { ascending: false })
        .limit(200),
      supabase.from('section_content_events')
        .select('id,content_id,section_key,org_id,actor_id,event_type,old_status,new_status,title,created_at')
        .eq('section_key', section)
        .in('org_id', visibleScopeIds)
        .order('created_at', { ascending: false })
        .limit(50)
    ]);
    if (contentResult.error) setMessage({ text: 'تعذر تحميل المحتوى: ' + contentResult.error.message, ok: false });
    else setEntries((contentResult.data || []) as Entry[]);
    if (eventsResult.error) setMessage({ text: 'تعذر تحميل سجل النشاط: ' + eventsResult.error.message, ok: false });
    else setEvents((eventsResult.data || []) as ContentEvent[]);
    setLoading(false);
  };
  useEffect(() => { void load(); }, [section, scope, visibleScopeIds.join(',')]);

  const setField = (key: keyof Form, value: string | boolean) => setForm(current => ({ ...current, [key]: value }));

  const startNew = () => {
    if (!canCreate) return;
    setEditing(null);
    setForm(EMPTY);
    setShowForm(true);
  };
  const startEdit = (entry: Entry) => {
    if (!canUpdate) return;
    setEditing(entry.id);
    const extra = section === 'resources' ? String(entry.entry_data?.note || '')
      : section === 'dictionary' ? String(entry.entry_data?.termEn || '')
      : '';
    setForm({
      title: entry.title || '',
      summary: entry.summary || '',
      category: entry.category || '',
      source_name: entry.source_name || '',
      source_url: entry.source_url || '',
      language: section === 'dictionary' ? String(entry.entry_data?.termEn || '') : entry.language || '',
      extra,
      access: String(entry.entry_data?.access || 'مفتوح'),
      featured: !!entry.featured,
      status: entry.status || 'draft',
    });
    setShowForm(true);
  };

  const save = async () => {
    if (editing ? !canUpdate : !canCreate) {
      setMessage({ text: editing ? 'لا تملك صلاحية تعديل محتوى هذا القسم.' : 'لا تملك صلاحية إنشاء محتوى في هذا النطاق.', ok: false });
      return;
    }
    if (!form.title.trim() || !scope) {
      setMessage({ text: 'أدخل العنوان واختر نطاق النشر أولًا.', ok: false });
      return;
    }
    if (!form.summary.trim()) {
      setMessage({ text: 'أدخل الملخص أو الوصف أو التعريف قبل الحفظ.', ok: false });
      return;
    }
    if (!form.source_name.trim()) {
      setMessage({ text: 'أدخل اسم المصدر أو الجهة الأصلية.', ok: false });
      return;
    }
    if (!form.source_url.trim() || !/^https?:\/\//i.test(form.source_url)) {
      setMessage({ text: 'أدخل رابط المصدر الأصلي كاملًا ويجب أن يبدأ بـ https:// أو http://', ok: false });
      return;
    }
    if (!access.userId) { setMessage({ text: 'يجب تسجيل الدخول أولًا.', ok: false }); return; }
    const payload = section === 'resources'
      ? { note: form.extra, access: form.access }
      : section === 'dictionary'
        ? { termEn: form.extra }
        : { featured: form.featured };
    const status = form.status === 'published' ? (canPublish ? 'published' : 'draft')
      : form.status === 'archived' ? (canArchive ? 'archived' : 'draft')
      : form.status === 'review' ? (canReview ? 'review' : 'draft')
      : 'draft';
    const values = {
      section_key: section,
      org_id: Number(scope),
      title: form.title.trim(),
      summary: form.summary.trim(),
      category: form.category.trim(),
      source_name: form.source_name.trim(),
      source_url: form.source_url.trim(),
      language: section === 'dictionary' ? 'ar' : (form.language || (section === 'news' ? 'ar' : 'متعدد')),
      featured: form.featured,
      entry_data: payload,
      status,
      ...(editing ? {} : { created_by: access.userId }),
    };
    setSaving(true);
    const result = editing
      ? await supabase.from('section_content').update(values).eq('id', editing)
      : await supabase.from('section_content').insert(values);
    setSaving(false);
    if (result.error) {
      setMessage({ text: 'تعذر الحفظ: ' + result.error.message, ok: false });
      return;
    }
    setMessage({ text: status === 'published' ? 'تم نشر المحتوى بنجاح.' : status === 'review' ? 'أُرسل المحتوى للمراجعة.' : 'تم حفظ المسودة.', ok: true });
    setShowForm(false);
    setEditing(null);
    setForm(EMPTY);
    await load();
  };

  const mayEdit = (entry: Entry) => canUpdate && (canPublish || entry.created_by === access.userId);

  const remove = async (entry: Entry) => {
    if (!canDelete || !confirm('حذف هذا المحتوى نهائيًا؟')) return;
    const { error } = await supabase.from('section_content').delete().eq('id', entry.id);
    if (error) setMessage({ text: 'تعذر الحذف: ' + error.message, ok: false });
    else { setMessage({ text: 'تم حذف المحتوى.', ok: true }); await load(); }
  };

  const publish = async (entry: Entry, nextStatus: string) => {
    const permitted = nextStatus === 'archived' ? canArchive : canPublish;
    if (!permitted) return;
    const { error } = await supabase.from('section_content').update({ status: nextStatus }).eq('id', entry.id);
    if (error) setMessage({ text: 'تعذر تغيير حالة النشر: ' + error.message, ok: false });
    else { setMessage({ text: nextStatus === 'published' ? 'تم نشر المحتوى.' : 'تم تحديث حالة المحتوى.', ok: true }); await load(); }
  };

  if (allowedSections.length === 0) {
    return <div className="bg-white border rounded-2xl p-8 text-center text-gray-600">لا توجد لديك صلاحية لإدارة محتوى أي قسم.</div>;
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border bg-indigo-50 p-4 text-sm text-indigo-900 leading-7">
        المحرر ينشئ المسودات ويراجع مسوداته فقط. مسؤول النشر يستطيع اعتماد المحتوى ونشره. مدير القسم يستطيع كذلك حذف المحتوى. كل العمليات تُفحص من قاعدة البيانات وفق القسم والنطاق.
      </div>
      <div className="grid md:grid-cols-[1fr_1fr_auto] gap-3">
        <label className="text-sm font-bold text-gray-700">القسم
          <select aria-label="القسم" className="mt-1 w-full border rounded-xl p-3 bg-white" value={section} onChange={e => { setSection(e.target.value); setShowForm(false); }}>
            {SECTIONS.filter(s => allowedSections.includes(s.key)).map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold text-gray-700">نطاق الإدارة
          <select aria-label="نطاق الإدارة" className="mt-1 w-full border rounded-xl p-3 bg-white" value={scope} onChange={e => setScope(e.target.value)}>
            {sectionScopes.map(o => <option key={o.id} value={o.id}>{o.kind === 'university' ? 'كل الجامعة' : o.kind === 'faculty' ? 'الكلية' : 'القسم'}: {o.name_ar}</option>)}
          </select>
        </label>
        <div className="flex items-end">
          <button type="button" disabled={!scope || loading || !canCreate} onClick={startNew} className="w-full rounded-xl bg-[#1B4D3E] text-white px-5 py-3 font-bold flex items-center justify-center gap-2 disabled:opacity-50"><Plus className="w-4 h-4"/> إضافة محتوى</button>
        </div>
      </div>

      {message && <div className={`rounded-xl p-3 border text-sm font-bold ${message.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>{message.text}</div>}

      {showForm && (
        <div className="bg-white border-2 border-[#1B4D3E] rounded-2xl p-4 md:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-lg text-[#1B4D3E]">{editing ? 'تعديل المحتوى' : 'إضافة محتوى جديد'}</h3>
            <button type="button" onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-gray-100" aria-label="إغلاق"><X/></button>
          </div>
          <label className="block text-sm font-bold text-gray-700">{section === 'dictionary' ? 'المصطلح بالعربية' : 'العنوان'}
            <input value={form.title} onChange={e => setField('title',e.target.value)} maxLength={500} className="mt-1 w-full border rounded-xl p-3 font-normal" required/>
          </label>
          {section === 'dictionary' && <label className="block text-sm font-bold text-gray-700">المصطلح بالإنجليزية<input value={form.extra} onChange={e=>setField('extra',e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal" /></label>}
          <label className="block text-sm font-bold text-gray-700">{section === 'news' ? 'ملخص الخبر' : section === 'resources' ? 'وصف المورد' : 'التعريف'}
            <textarea value={form.summary} onChange={e=>setField('summary',e.target.value)} rows={4} className="mt-1 w-full border rounded-xl p-3 font-normal" />
          </label>
          <div className="grid md:grid-cols-2 gap-3">
            <label className="block text-sm font-bold text-gray-700">التصنيف<input value={form.category} onChange={e=>setField('category',e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
            <label className="block text-sm font-bold text-gray-700">{section === 'news' ? 'اللغة' : section === 'resources' ? 'لغة المورد' : 'المصدر'}<input value={section==='dictionary'?form.source_name:form.language} onChange={e=>setField(section==='dictionary'?'source_name':'language',e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
          </div>
          {section !== 'dictionary' && <label className="block text-sm font-bold text-gray-700">{section === 'news' ? 'مصدر الخبر' : 'الجهة المقدمة'}<input value={form.source_name} onChange={e=>setField('source_name',e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>}
          <label className="block text-sm font-bold text-gray-700">رابط المصدر الأصلي<input type="url" dir="ltr" value={form.source_url} onChange={e=>setField('source_url',e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
          {section === 'resources' && <div className="grid md:grid-cols-2 gap-3">
            <label className="block text-sm font-bold text-gray-700">مستوى الإتاحة<input value={form.access} onChange={e=>setField('access',e.target.value)} placeholder="مفتوح / مجاني مع تسجيل / قد يتطلب اشتراكًا" className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
            <label className="block text-sm font-bold text-gray-700">ملاحظة<input value={form.extra} onChange={e=>setField('extra',e.target.value)} className="mt-1 w-full border rounded-xl p-3 font-normal"/></label>
          </div>}
          {section === 'news' && <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.featured} onChange={e=>setField('featured',e.target.checked)}/> خبر مختار</label>}
          <label className="block text-sm font-bold text-gray-700">حالة المحتوى
            <select value={form.status} onChange={e=>setField('status',e.target.value)} className="mt-1 w-full border rounded-xl p-3 bg-white font-normal">
              <option value="draft">مسودة</option>
              <option value="review">إرسال للمراجعة</option>
              {canPublish && <option value="published">منشور</option>}
              {canArchive && <option value="archived">مؤرشف</option>}
            </select>
          </label>
          {!canPublish && <p className="text-xs text-gray-500">يمكنك حفظ مسودة أو إرسالها للمراجعة. النشر النهائي متاح لمسؤول النشر فقط.</p>}
          <div className="flex gap-2">
            <button type="button" disabled={saving} onClick={save} className="bg-[#1B4D3E] text-white rounded-xl px-6 py-3 font-bold flex items-center gap-2 disabled:opacity-50"><Save className="w-4 h-4"/>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
            <button type="button" onClick={()=>setShowForm(false)} className="border rounded-xl px-5 py-3 font-bold">إلغاء</button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="font-bold text-lg text-[#1B4D3E]">المحتوى المسجل</h3><span className="text-xs text-gray-500">{entries.length} سجل</span></div>
        {loading ? <p className="bg-white p-8 rounded-xl text-center text-gray-500">جارٍ تحميل المحتوى...</p> :
          entries.length ? entries.map(entry => (
            <article key={entry.id} className="bg-white border rounded-2xl p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap"><h4 className="font-bold text-[#1B4D3E]">{entry.title}</h4><span className="text-xs rounded-full px-2.5 py-1 bg-gray-100 text-gray-700">{STATUS_LABEL[entry.status] || entry.status}</span></div>
                <p className="text-sm text-gray-600 mt-1 line-clamp-2">{entry.summary}</p>
                <p className="text-xs text-gray-400 mt-2">{entry.category} • {orgs.find(o=>o.id===entry.org_id)?.name_ar || ''}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {mayEdit(entry) && <button type="button" onClick={()=>startEdit(entry)} className="border rounded-lg px-3 py-2 text-sm font-bold flex items-center gap-1"><Pencil className="w-3.5 h-3.5"/> تعديل</button>}
                {canPublish && entry.status !== 'published' && <button type="button" onClick={()=>publish(entry,'published')} className="bg-green-700 text-white rounded-lg px-3 py-2 text-sm font-bold">نشر</button>}
                {canPublish && entry.status === 'published' && <button type="button" onClick={()=>publish(entry,'draft')} className="border rounded-lg px-3 py-2 text-sm font-bold">إلغاء النشر</button>}
                {canDelete && <button type="button" onClick={()=>remove(entry)} className="text-red-600 border border-red-100 rounded-lg px-3 py-2 text-sm font-bold"><Trash2 className="w-4 h-4"/></button>}
              </div>
            </article>
          )) : <p className="bg-white border rounded-xl p-8 text-center text-gray-500">لا يوجد محتوى في هذا النطاق حتى الآن.</p>}
      <section className="space-y-3 pt-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg text-[#1B4D3E]">سجل نشاط القسم</h3>
          <span className="text-xs text-gray-500">آخر {events.length} عملية</span>
        </div>
        {events.length ? (
          <div className="bg-white border rounded-2xl divide-y">
            {events.map(event => (
              <div key={event.id} className="p-3 md:p-4 flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-gray-800">{EVENT_LABEL[event.event_type] || event.event_type} — {event.title}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {event.actor_id === access.userId ? 'بواسطة: أنت' : event.actor_id ? `بواسطة مستخدم · ${event.actor_id.slice(0,8)}` : 'بواسطة النظام'}
                    {' • '}{orgs.find(o => o.id === event.org_id)?.name_ar || 'نطاق غير معروف'}
                  </p>
                </div>
                <time className="text-xs text-gray-400 shrink-0" dateTime={event.created_at}>{new Date(event.created_at).toLocaleString('ar-EG')}</time>
              </div>
            ))}
          </div>
        ) : <p className="bg-white border rounded-xl p-5 text-center text-gray-500 text-sm">لا توجد عمليات مسجلة لهذا النطاق حتى الآن.</p>}
      </section>
      </div>
    </div>
  );
}
