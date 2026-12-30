'use client';

import { notify } from '@/lib/notify';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { ROOT_PATH } from '@/lib/constants';
import { loadAccess, Access, treeSort, ITEM_SELECT, flat, ROLE_AR, STATUS_AR, ACCESS_AR, hasPermissionAtScope } from '@/lib/repo';
import MembersPanel from '@/components/MembersPanel';
import ContentManagerPanel from '@/components/ContentManagerPanel';
import OrganizationManagerPanel from '@/components/OrganizationManagerPanel';
import { RoleDefaultsPanel } from '@/components/PermissionControlPanel';
import PermissionAuditPanel from '@/components/PermissionAuditPanel';
import { ShieldAlert, Search, Trash2, CheckCircle, XCircle, Eye, Download } from 'lucide-react';

type Tab = 'review' | 'materials' | 'members' | 'structure' | 'stats' | 'quality' | 'content' | 'control';
const KIND_AR: Record<string, string> = { university: 'جامعة', faculty: 'كلية', department: 'قسم' };

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState<Access | null>(null);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [tab, setTab] = useState<Tab>('review');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  const canAdmin = !!access && (access.isOwner || access.canManageStructure || access.canManageMembers || access.canAssignRoles || access.canManagePermissions || access.canViewStats);

  // The same effective scope matrix drives organization and member administration.
  const adminOrgs = useMemo(() => {
    if (!access) return [];
    const keys = ['orgs.view','orgs.create','orgs.update','orgs.archive','orgs.restore'];
    return orgs.filter(o => keys.some(key => hasPermissionAtScope(access, o.id, key)));
  }, [access, orgs]);

  const [stats, setStats] = useState<any>(null);
  const [contentRoles, setContentRoles] = useState<{ org_id: number; section_key: string; role: string }[]>([]);
  const canManageContent = !!access && (access.isOwner || access.canManageEditorialContent || contentRoles.length > 0);
  const showStats = !!access && (access.isOwner || access.canViewStats);
  const load = async () => {
    const a = await loadAccess(supabase);
    if (!a.userId) { router.push('/login'); return; }
    setAccess(a);
    const { data: assignedContentRoles } = await supabase
      .from('section_memberships')
      .select('org_id,section_key,role')
      .eq('user_id', a.userId);
    const assigned = assignedContentRoles || [];
    setContentRoles(assigned);
    if (a.canReview) setTab('review');
    else if (a.canViewAllItems) setTab('materials');
    else if (assigned.length > 0) setTab('content');
    else if (a.canManageMembers || a.canAssignRoles) setTab('members');
    else if (a.canViewStats) setTab('stats');
    if (Object.keys(a.permissionScopes).length > 0 || assigned.length > 0) {
      const { data: o } = await supabase.from('orgs').select('id,parent_id,kind,name_ar,name_en,path,sort,archived_at').or(`path.eq.${ROOT_PATH},path.like.${ROOT_PATH}/%`);
      setOrgs(treeSort(o || []));
    }
    if (a.canReview || a.canViewAllItems || a.isOwner) {
      const all: any[] = [];
      for (let from = 0; from < 20000; from += 500) {
        const { data: it } = await supabase.from('items').select(ITEM_SELECT).order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, from + 499);
        all.push(...(it || []));
        if (!it || it.length < 500) break;
      }
      setItems(all.map(flat));
    }
    // Analytics is an independent permission. The RPC remains subject to RLS,
    // so analytics-only managers see only records their database scope exposes.
    if (a.isOwner || a.canViewStats) {
      const { data: st, error: statsError } = await supabase.rpc('dashboard_stats');
      if (!statsError && st) setStats(st as any);
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 6000); };
  const setStatus = async (id: number, status: string) => {
    const item = items.find(i => i.id === id);
    if (!item || !access) return;
    const required = status === 'approved' ? 'items.approve' : status === 'rejected' ? 'items.reject' : 'items.update';
    if (!hasPermissionAtScope(access, item.org_id, required)) { notify('ليس لديك صلاحية لتغيير حالة هذه المادة في هذا النطاق.'); return; }
    const { error } = await supabase.rpc('set_item_status', { p_item: id, p_status: status });
    if (error) return notify('تعذر تغيير حالة المادة: ' + error.message);
    setItems(current => current.map(i => i.id === id ? { ...i, status } : i));
  };
  const setAccessLevel = async (id: number, level: string) => {
    const item = items.find(i => i.id === id);
    if (!item || !access || !hasPermissionAtScope(access, item.org_id, 'items.update')) { notify('ليس لديك صلاحية تعديل مستوى إتاحة هذه المادة.'); return; }
    const { error } = await supabase.from('items').update({ access: level }).eq('id', id);
    if (error) return notify('تعذر تحديث الإتاحة: ' + error.message);
    setItems(current => current.map(i => i.id === id ? { ...i, access: level } : i));
  };
  const del = async (id: number) => {
    const item = items.find(i => i.id === id);
    if (!item || !access || !hasPermissionAtScope(access, item.org_id, 'items.delete')) { notify('ليس لديك صلاحية حذف هذه المادة.'); return; }
    if (!confirm('هل أنت متأكد من حذف هذه المادة نهائيًا؟')) return;
    const { error, count } = await supabase.from('items').delete({ count: 'exact' }).eq('id', id);
    if (error) return notify('تعذر حذف المادة: ' + error.message);
    if (!count) return notify('لم يتم حذف المادة؛ راجع الصلاحيات أو حالة السجل.');
    setItems(current => current.filter(i => i.id !== id));
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1B4D3E]"></div></div>;
  if (!access || !(access.canReview || canAdmin || canManageContent)) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white p-12 rounded-3xl shadow-xl text-center max-w-md border">
        <ShieldAlert className="w-20 h-20 text-red-500 mx-auto mb-6" />
        <h1 className="text-2xl font-bold mb-4">غير مصرح لك بالدخول</h1>
        <Link href="/" className="bg-[#1B4D3E] text-white px-8 py-3 rounded-xl font-bold">العودة للرئيسية</Link>
      </div>
    </div>
  );

  const shown = items.filter(i => (i.title || '').includes(q) || (i.author || '').includes(q));
  const pending = shown.filter(i => i.status === 'pending');
  const total = stats?.total ?? items.length, published = stats?.approved ?? items.filter(i => i.status === 'approved').length;
  const pendingCount = stats?.pending ?? items.filter(i => i.status === 'pending').length;
  const views = stats?.views ?? items.reduce((s, i) => s + (i.views || 0), 0), downloads = stats?.downloads ?? items.reduce((s, i) => s + (i.downloads || 0), 0);
  const byColl: Record<string, number> = stats?.by_collection ?? (() => { const m: Record<string, number> = {}; items.forEach(i => { m[i.collection] = (m[i.collection] || 0) + 1; }); return m; })();
  const top: any[] = stats?.top ?? [...items].sort((a, b) => b.views - a.views).slice(0, 5);
  // Read-only metadata quality report: never edits repository records automatically.
  const qualityFields: [string, (item: any) => unknown][] = [
    ['العنوان', item => item.title],
    ['المؤلف', item => item.author],
    ['المستخلص', item => item.abstract],
    ['الكلمات المفتاحية', item => item.keywords],
    ['سنة النشر', item => item.date_issued],
    ['جهة النشر', item => item.publisher],
    ['المجموعة العلمية', item => item.collection_id],
  ];
  const qualityItems = items.map(item => ({
    ...item,
    missingFields: qualityFields.filter(([, getValue]) => {
      const value = getValue(item);
      return value == null || String(value).trim() === '';
    }).map(([label]) => label)
  })).filter(item => item.missingFields.length > 0)
    .filter(item => !q || (item.title || '').includes(q) || (item.author || '').includes(q));
  const qualityCounts = qualityFields.map(([label, getValue]) => ({
    label,
    count: items.filter(item => {
      const value = getValue(item);
      return value == null || String(value).trim() === '';
    }).length
  }));
  const tabs: [Tab, string][] = [];
  if (access.canReview) tabs.push(['review', `صندوق المراجعة${pending.length ? ` (${pending.length})` : ''}`]);
  if (access.canViewAllItems) tabs.push(['materials', 'كل المواد']);
  if (canManageContent) tabs.push(['content', 'إدارة المحتوى']);
  if (access.canManageMembers || access.canAssignRoles || access.canManagePermissions) tabs.push(['members', 'الأعضاء وتوزيع الأدوار']);
  if (access.canManageStructure) tabs.push(['structure', 'الكليات والأقسام']);
  if (access.canViewStats) tabs.push(['stats', 'الإحصائيات']);
  if (access.canViewAllItems) tabs.push(['quality', 'جودة البيانات']);
  if (access.isOwner) tabs.push(['control', 'مركز تحكم المالك']);
  const label = access.isOwner ? 'مالك المنصة' : access.isSuper ? 'مدير الجامعة المفوض' : access.best >= 4 ? 'مدير الكلية / رئيس القسم' : access.best >= 3 ? 'مشرف قسم' : access.best >= 2 && access.canReview ? 'مراجع' : access.canUpload ? 'رافع مواد' : access.canManageEditorialContent ? 'مسؤول محتوى' : 'عضو';

  return (
    <main className="flex-1 bg-[#F8F6F0] pb-20" dir="rtl">
      <div className="bg-gradient-to-l from-[#0C422E] to-[#1B4D3E] text-white py-8 md:py-12 px-4">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold font-serif mb-2">لوحة التحكم</h1>
            <p className="text-[#D4AF37] text-lg">{label}</p>
          </div>
          <Link href="/" className="bg-white/10 hover:bg-white/20 px-5 py-2 rounded-xl text-sm font-bold">الرئيسية</Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 -mt-6 relative z-20">
        {showStats && <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {([['بانتظار المراجعة', pendingCount, 'text-amber-600'], ['منشورة', published, 'text-emerald-700'], ['كل المواد', total, 'text-[#1B4D3E]'], ['المشاهدات', views, 'text-sky-700']] as [string, number, string][]).map(([l, n, c]) => (
            <div key={l} className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 text-center fade-up">
              <span className={`block text-2xl md:text-3xl font-bold font-serif ${c}`}>{n.toLocaleString('ar-EG')}</span>
              <span className="text-xs md:text-sm text-gray-500 font-bold">{l}</span>
            </div>
          ))}
        </div>}
        <div className="bg-white/95 backdrop-blur p-2 rounded-2xl shadow-md border flex gap-2 mb-6 overflow-x-auto sticky top-[72px] z-30">
          {tabs.map(([k, t]) => (
            <button key={k} onClick={() => { setTab(k); setQ(''); }} className={`flex-1 min-w-[110px] py-3 rounded-xl font-bold text-sm transition ${tab === k ? 'bg-[#F8F6F0] shadow-inner text-[#1B4D3E]' : 'text-gray-500 hover:bg-gray-50'}`}>{t}</button>
          ))}
        </div>
        {msg && <div className="bg-green-50 border border-green-200 text-green-800 rounded-xl p-3 mb-4 font-bold">{msg}</div>}

        {(tab === 'review' || tab === 'materials') && (
          <div className="relative mb-6">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث بالعنوان أو المؤلف..." className="w-full py-3 pr-12 pl-4 rounded-xl border bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]" />
          </div>
        )}

        {tab === 'review' && (
          <div className="space-y-4">
            {pending.length === 0 ? (
              <div className="bg-white p-12 text-center rounded-2xl border border-dashed text-gray-500 flex flex-col items-center"><CheckCircle className="w-16 h-16 text-green-400 mb-4" /><p className="text-lg font-bold">لا توجد إيداعات تنتظر المراجعة</p></div>
            ) : pending.map(i => (
              <div key={i.id} className="bg-white p-6 rounded-2xl border-2 border-orange-200">
                <h3 className="text-xl font-bold text-[#1B4D3E] mb-1">{i.title}</h3>
                <p className="text-sm text-gray-500 mb-1">{i.author} • {i.collection}</p>
                <p className="text-xs text-gray-400 mb-3">القسم: {i.department}</p>
                <p className="text-gray-700 text-sm mb-4 line-clamp-2">{i.abstract}</p>
                <div className="flex gap-3">
                  {hasPermissionAtScope(access, i.org_id, 'items.approve') && <button onClick={() => setStatus(i.id, 'approved')} className="flex-1 bg-green-600 text-white py-2 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-green-700"><CheckCircle className="w-4 h-4" /> نشر</button>}
                  {hasPermissionAtScope(access, i.org_id, 'items.reject') && <button onClick={() => setStatus(i.id, 'rejected')} className="flex-1 bg-red-600 text-white py-2 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-red-700"><XCircle className="w-4 h-4" /> رفض</button>}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'materials' && (
          <div className="space-y-4">
            {shown.map(i => (
              <div key={i.id} className="bg-white p-6 rounded-2xl border">
                <Link href={`/item/${i.id}`} className="text-xl font-bold text-[#1B4D3E] hover:underline">{i.title}</Link>
                <p className="text-sm text-gray-500 mb-4">{i.author} • {i.department} • {i.collection}</p>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {hasPermissionAtScope(access, i.org_id, 'items.update') && <div>
                    <label className="text-xs text-gray-500 mb-1 block">حالة النشر</label>
                    <select aria-label="الحالة" value={i.status} onChange={e => setStatus(i.id, e.target.value)} className="w-full p-2 border rounded-lg bg-gray-50 text-sm">
                      {Object.entries(STATUS_AR).filter(([key]) => key !== 'approved' && key !== 'rejected')
                        .map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>}
                  {hasPermissionAtScope(access, i.org_id, 'items.update') && <div>
                    <label className="text-xs text-gray-500 mb-1 block">مستوى الوصول</label>
                    <select aria-label="الإتاحة" value={i.access} onChange={e => setAccessLevel(i.id, e.target.value)} className="w-full p-2 border rounded-lg bg-gray-50 text-sm">
                      {Object.entries(ACCESS_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>}
                </div>
                {hasPermissionAtScope(access, i.org_id, 'items.delete') && <div className="flex justify-end pt-3 border-t"><button onClick={() => del(i.id)} className="flex items-center gap-1 text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg text-sm font-bold"><Trash2 className="w-4 h-4" /> حذف</button></div>}
              </div>
            ))}
            {shown.length === 0 && <p className="text-center text-gray-500 py-10 bg-white rounded-2xl border">لا توجد مواد.</p>}
          </div>
        )}

        {tab === 'members' && (access.canManageMembers || access.canAssignRoles || access.canManagePermissions) && <MembersPanel access={access} orgs={orgs} />}

        {tab === 'structure' && access.canManageStructure && (
          <OrganizationManagerPanel
            access={access}
            orgs={orgs}
            adminOrgs={adminOrgs}
            onRefresh={load}
            flash={flash}
          />
        )}

        {tab === 'content' && canManageContent && (
          <ContentManagerPanel access={access} roles={contentRoles} orgs={orgs} />
        )}

        {tab === 'control' && access.isOwner && (
          <div className="space-y-5">
            <div className="rounded-2xl border bg-white p-5 space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#1B4D3E]">مركز إدارة الموقع والصلاحيات</h2>
                <p className="mt-2 text-sm leading-7 text-gray-600">
                  التوزيع اليومي بسيط: افتح إدارة الأعضاء، ابحث عن الشخص ببريده، اختر نطاق الكلية أو القسم، ثم عيّن له الدور المناسب. قوالب الأدوار أدناه تحدد ما يمنحه كل دور تلقائيًا، ويمكن بعد ذلك تخصيص صلاحيات شخص بعينه.
                  حساب المالك محمي ولا يمكن سحب صلاحياته أو تحويل ملكية الموقع من هذه الشاشة.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setTab('members')} className="rounded-xl bg-[#1B4D3E] px-4 py-3 text-sm font-bold text-white hover:bg-[#153d31]">
                  إدارة الأعضاء وتوزيع الأدوار
                </button>
                {access.canManageStructure && <button type="button" onClick={() => setTab('structure')} className="rounded-xl border px-4 py-3 text-sm font-bold text-[#1B4D3E] hover:bg-gray-50">
                  إدارة الكليات والأقسام
                </button>}
              </div>
            </div>
            <RoleDefaultsPanel />
            <PermissionAuditPanel orgs={orgs} />
          </div>
        )}

        {tab === 'quality' && access.canViewAllItems && (
          <div className="space-y-5">
            <div className="bg-[#F7F1E5] border border-[#E6DDC9] rounded-2xl p-4 text-sm text-[#5D533F] leading-7">
              هذا تقرير مراجعة فقط. لا يصحح البيانات ولا يحذفها أو يغيّرها تلقائيًا. افتح سجل المادة وراجع المصدر الأصلي قبل اعتماد أي تعديل.
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white border rounded-2xl p-4 text-center">
                <span className="block text-3xl font-bold text-[#1B4D3E]">{qualityItems.length}</span>
                <span className="text-xs text-gray-500 font-bold">مواد بها حقول ناقصة</span>
              </div>
              {qualityCounts.map(field => (
                <div key={field.label} className="bg-white border rounded-2xl p-4 text-center">
                  <span className="block text-2xl font-bold text-[#8A6D1C]">{field.count}</span>
                  <span className="text-xs text-gray-500 font-bold">ينقصها {field.label}</span>
                </div>
              ))}
            </div>
            <div className="bg-white border rounded-2xl p-4 md:p-6">
              <h3 className="font-bold text-lg text-[#1B4D3E] mb-4">السجلات التي تحتاج مراجعة</h3>
              <div className="space-y-3">
                {qualityItems.slice(0, 100).map(item => (
                  <div key={item.id} className="border-b last:border-0 pb-3 last:pb-0">
                    <Link href={`/item/${item.id}`} className="font-bold text-[#1B4D3E] hover:underline">{item.title || 'عنوان غير مسجل'}</Link>
                    <p className="text-xs text-gray-500 mt-1">{item.author || 'مؤلف غير مسجل'} • {item.department} • {item.collection}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {item.missingFields.map((field: string) => <span key={field} className="text-[11px] rounded-full bg-amber-50 text-amber-800 border border-amber-100 px-2.5 py-1">ناقص: {field}</span>)}
                    </div>
                  </div>
                ))}
                {qualityItems.length === 0 && <p className="text-center text-gray-500 py-8">لا توجد حقول ناقصة وفق معايير الفحص الحالية.</p>}
                {qualityItems.length > 100 && <p className="text-xs text-gray-500 pt-2">يتم عرض أول 100 سجل فقط في هذه الصفحة. استخدم البحث لتضييق القائمة.</p>}
              </div>
            </div>
          </div>
        )}

        {tab === 'stats' && showStats && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[['كل المواد', total], ['منشورة', published], ['قيد المراجعة', pendingCount]].map(([t, n]) => (
                <div key={t as string} className="bg-white p-6 rounded-2xl border text-center"><span className="text-4xl font-bold text-[#1B4D3E]">{n}</span><p className="text-gray-500 font-bold mt-2">{t}</p></div>
              ))}
              <div className="bg-white p-6 rounded-2xl border text-center"><div className="flex justify-center items-center gap-2 text-2xl font-bold text-gray-700"><Eye className="w-6 h-6 text-gray-400" /> {views}</div><p className="text-gray-500 font-bold mt-2">المشاهدات</p></div>
              <div className="bg-white p-6 rounded-2xl border text-center"><div className="flex justify-center items-center gap-2 text-2xl font-bold text-gray-700"><Download className="w-6 h-6 text-gray-400" /> {downloads}</div><p className="text-gray-500 font-bold mt-2">التحميلات</p></div>
            </div>
            <div className="bg-white p-6 rounded-2xl border">
              <h3 className="text-xl font-bold text-[#1B4D3E] mb-4">حسب النوع</h3>
              {Object.entries(byColl).map(([name, n]) => (
                <div key={name} className="flex items-center gap-4 mb-3"><span className="w-44 text-sm font-bold text-gray-700">{name}</span><div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-[#b59555]" style={{ width: `${total ? (n / total) * 100 : 0}%` }} /></div><span className="w-8 text-sm font-bold text-gray-500">{n}</span></div>
              ))}
            </div>
            <div className="bg-white p-6 rounded-2xl border">
              <h3 className="text-xl font-bold text-[#1B4D3E] mb-4">الأكثر مشاهدة</h3>
              {top.map((i, k) => <div key={i.id} className="flex justify-between p-2 text-sm font-bold text-gray-700"><span>{k + 1}. {i.title}</span><span>{i.views}</span></div>)}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
