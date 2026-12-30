'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, ChevronDown, ChevronUp, ShieldCheck, Crown } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Access, ROLE_AR, hasPermissionAtScope } from '@/lib/repo';
import { UserPermissionsPanel } from '@/components/PermissionControlPanel';

type U = {
  id: string; email: string; full_name: string | null; created_at: string; last_sign_in_at: string | null;
  is_owner: boolean; is_super: boolean; banned: boolean; suspended_until: string | null;
  no_download: boolean; no_upload: boolean;
  roles: { org_id: number; org: string; path: string; kind: string; role: string; can_publish: boolean }[];
  section_roles: { org_id: number; org: string; path: string; section_key: string; role: string }[];
};

const SECTION_LABEL: Record<string, string> = {
  news: 'الأخبار',
  resources: 'الموارد العلمية',
  dictionary: 'قاموس المصطلحات',
};
const SECTION_ROLE_LABEL: Record<string, string> = {
  editor: 'محرر',
  publisher: 'مسؤول نشر',
  manager: 'مدير محتوى',
};

const ROLE_OPTIONS: [string, string, string][] = [
  ['member', 'عضو عادي', 'تصفح واستخدام الخدمات المتاحة دون صلاحيات إدارية.'],
  ['uploader', 'رافع مواد', 'يرفع المواد العلمية ويتابع إيداعاته فقط.'],
  ['moderator', 'مراجع', 'يراجع المواد ويعتمدها أو يرفضها دون تعديل بياناتها.'],
  ['supervisor', 'مشرف قسم', 'يدير المراجعين ورافعي المواد داخل قسمه، ولا يعيّن رئيسًا أو مشرفًا آخر.'],
  ['admin', 'مدير الكلية / رئيس القسم', 'رئيس واحد لكل كلية أو قسم؛ التعيين يتم من المدير المباشر الأعلى.'],
  ['super', 'مدير الجامعة المفوض', 'صلاحيات عامة لإدارة الجامعة؛ يعيّنه المالك ويستطيع المالك إلغاءه.'],
  ['owner', 'مالك مشارك', 'ملكية كاملة مشتركة؛ الإضافة أو التنازل لا ينفذهما إلا مالك حالي.'],
];

function Switch({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative w-12 h-7 rounded-full transition shrink-0 ${on ? 'bg-red-600' : 'bg-gray-300'} ${disabled ? 'opacity-50' : ''}`}>
      <span className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all ${on ? 'right-0.5' : 'right-[22px]'}`} />
    </button>
  );
}

export default function MembersPanel({ access, orgs }: { access: Access; orgs: any[] }) {
  const [users, setUsers] = useState<U[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [role, setRole] = useState('uploader');
  const [scope, setScope] = useState('');
  const [days, setDays] = useState('0');
  const [email, setEmail] = useState('');
  const [contentSection, setContentSection] = useState('news');
  const [contentRole, setContentRole] = useState('editor');
  const [contentScope, setContentScope] = useState('');
  const [leadership, setLeadership] = useState<any[]>([]);
  const [leadershipLoading, setLeadershipLoading] = useState(false);
  const PAGE = 30;
  const isSuper = access.isSuper;
  const iAmOwner = access.isOwner || users.some(u => u.id === access.userId && u.is_owner);

  const scopes = useMemo(
    () => orgs.filter(o => o.kind !== 'university' && hasPermissionAtScope(access,o.id,'members.view')),
    [orgs, access]
  );
  const assignScopes = useMemo(
    () => orgs.filter(o => o.kind !== 'university' && hasPermissionAtScope(access,o.id,'members.assign_role')),
    [orgs, access]
  );
  const revokeScopes = useMemo(
    () => orgs.filter(o => o.kind !== 'university' && hasPermissionAtScope(access,o.id,'members.revoke_role')),
    [orgs, access]
  );
  const permissionScopes = useMemo(
    () => orgs.filter(o => o.kind !== 'university' && hasPermissionAtScope(access,o.id,'members.manage_permissions')),
    [orgs, access]
  );
  const isLocalHead = (orgId: number) => access.memberships.some(m => m.org_id === orgId && m.role === 'admin');
  const isLocalSupervisor = (orgId: number) => access.memberships.some(m => m.org_id === orgId && m.role === 'supervisor');
  const canRevokeAcademicRole = (roleKey: string, orgId: number) => {
    if (roleKey === 'admin') return iAmOwner;
    if (isSuper) return true;
    if (roleKey === 'supervisor') return isLocalHead(orgId);
    if (roleKey === 'moderator' || roleKey === 'uploader') return isLocalHead(orgId) || isLocalSupervisor(orgId);
    return false;
  };
  const isAdminInTree = (orgId: number) => {
    const target = orgs.find(o => Number(o.id) === orgId);
    if (!target?.path) return false;
    return access.memberships.some(m => {
      if (m.role !== 'admin') return false;
      const assigned = orgs.find(o => Number(o.id) === m.org_id);
      return !!assigned?.path && (target.path === assigned.path || target.path.startsWith(assigned.path + '/'));
    });
  };
  const scopeOptionsForRole = (key: string) => assignScopes.filter(o => {
    if (key === 'supervisor') return o.kind === 'department' && (isSuper || isLocalHead(Number(o.id)));
    if (key === 'admin') return o.kind !== 'university' && (isSuper || (!!o.parent_id && isLocalHead(Number(o.parent_id))));
    if (isSuper) return o.kind !== 'university';
    if (key === 'moderator' || key === 'uploader') return isLocalHead(Number(o.id)) || isLocalSupervisor(Number(o.id));
    return false;
  });
  const contentScopes = useMemo(() => assignScopes.filter(o => isSuper || isAdminInTree(Number(o.id))), [assignScopes, isSuper, access.memberships, orgs]);
  const roleOptions = ROLE_OPTIONS.filter(([key]) => {
    if (key === 'member') return isSuper;
    if (key === 'super' || key === 'owner') return iAmOwner;
    return scopeOptionsForRole(key).length > 0;
  });
  const scopeOptions = scopeOptionsForRole(role);

  useEffect(() => {
    if (!roleOptions.some(([key]) => key === role) && roleOptions[0]) setRole(roleOptions[0][0]);
  }, [roleOptions, role]);

  useEffect(() => {
    if ((!scope || !scopeOptions.some(o => String(o.id) === scope)) && scopeOptions[0]) setScope(String(scopeOptions[0].id));
    if (scopeOptions.length === 0 && scope) setScope('');
  }, [scopeOptions, scope]);
  useEffect(() => {
    if (contentScope && contentScopes.some(o => String(o.id) === contentScope)) return;
    setContentScope(contentScopes[0] ? String(contentScopes[0].id) : '');
  }, [contentScope, contentScopes]);

  const loadLeadership = useCallback(async () => {
    setLeadershipLoading(true);
    const { data, error } = await supabase.rpc('management_tree');
    if (!error) setLeadership(data || []);
    else setMsg({ ok: false, t: 'تعذر تحميل شجرة المسؤولية: ' + error.message });
    setLeadershipLoading(false);
  }, []);
  useEffect(() => { loadLeadership(); }, [loadLeadership]);

  const load = useCallback(async () => {
    setLoading(true);
    const contentPromise = contentScopes.length > 0
      ? supabase.from('section_memberships').select('user_id,org_id,section_key,role')
      : Promise.resolve({ data: [], error: null });
    const [usersResult, contentResult] = await Promise.all([
      supabase.rpc('admin_users', { p_q: q, p_limit: PAGE, p_offset: page * PAGE }),
      contentPromise
    ]);
    if (usersResult.error) {
      setMsg({ t: 'تعذر تحميل القائمة: ' + usersResult.error.message, ok: false });
    } else {
      const contentRoles = contentResult.error ? [] : (contentResult.data || []);
      setUsers((usersResult.data || []).map((user: any) => ({
        ...user,
        section_roles: contentRoles.filter((item: any) => item.user_id === user.id).map((item: any) => ({
          ...item,
          org: orgs.find(o => o.id === item.org_id)?.name_ar || 'نطاق غير معروف',
          path: orgs.find(o => o.id === item.org_id)?.path || ''
        }))
      })));
      setTotal(usersResult.data?.[0]?.total ?? 0);
      if (contentResult.error) {
        setMsg({ t: 'تعذر تحميل صلاحيات أقسام المحتوى: ' + contentResult.error.message, ok: false });
      }
    }
    setLoading(false);
  }, [q, page, orgs, scopes, contentScopes]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const run = async (fn: string, args: any, ok = 'تم الحفظ ✓') => {
    const { error } = await supabase.rpc(fn, args);
    if (error) {
      const m = error.message;
      setMsg({ ok: false, t: m.includes('must retain at least one owner') ? 'لازم يفضل مالك واحد على الأقل للمنصة.' : m.includes('owner') ? 'صلاحيات المالك لا تُعدّل من شاشة الأدوار العادية.' : m.includes('last administrator') ? 'لازم يفضل مدير واحد على الأقل في هذا النطاق.' : m.includes('give the person a role') ? 'أعطِ الشخص دورًا مناسبًا أولًا.' : 'تعذر الحفظ: ' + m });
    } else setMsg({ ok: true, t: ok });
    await Promise.all([load(), loadLeadership()]);
    setTimeout(() => setMsg(null), 5000);
  };

  const addByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data } = await supabase.rpc('find_user_by_email', { p_email: email.trim() });
    const u = data?.[0];
    if (!u) return setMsg({ ok: false, t: 'مفيش حساب بالإيميل ده. لازم الشخص يسجّل في الموقع الأول.' });
    setQ(email.trim()); setEmail(''); setOpen(u.id);
  };

  const badge = (u: U) => {
    const b: { t: string; c: string }[] = [];
    if (u.is_owner) b.push({ t: 'مالك المنصة', c: 'bg-[#1B4D3E] text-white' });
    else if (u.is_super) b.push({ t: 'مدير الجامعة المفوض', c: 'bg-red-100 text-red-700' });
    u.roles.forEach(r => b.push({ t: `${r.role === 'admin' ? (r.kind === 'faculty' ? 'مدير الكلية' : 'رئيس القسم') : (ROLE_AR[r.role] || r.role)} • ${r.org}`, c: r.role === 'admin' ? 'bg-amber-100 text-amber-800' : r.role === 'moderator' ? 'bg-blue-100 text-blue-700' : r.role === 'supervisor' ? 'bg-violet-100 text-violet-700' : 'bg-emerald-100 text-emerald-700' }));
    u.section_roles.forEach(r => b.push({
      t: `${SECTION_ROLE_LABEL[r.role] || r.role} • ${SECTION_LABEL[r.section_key] || r.section_key}`,
      c: r.role === 'manager' ? 'bg-violet-100 text-violet-800' : r.role === 'publisher' ? 'bg-sky-100 text-sky-800' : 'bg-indigo-50 text-indigo-700'
    }));
    if (!u.is_super && u.roles.length === 0) b.push({ t: 'عضو عادي', c: 'bg-gray-100 text-gray-600' });
    if (u.banned) b.push({ t: 'محظور', c: 'bg-red-600 text-white' });
    else if (u.suspended_until && new Date(u.suspended_until) > new Date()) b.push({ t: 'موقوف حتى ' + new Date(u.suspended_until).toLocaleDateString('ar-EG'), c: 'bg-orange-500 text-white' });
    if (u.no_download) b.push({ t: 'ممنوع من التحميل', c: 'bg-gray-800 text-white' });
    if (u.no_upload) b.push({ t: 'ممنوع من الرفع والنشر', c: 'bg-gray-800 text-white' });
    return b;
  };

  const saveRole = async (u: U) => {
    if (role === 'owner') {
      if (!iAmOwner) return setMsg({ ok: false, t: 'إضافة مالك مشارك متاحة للمالك الحالي فقط.' });
      if (u.is_owner) return setMsg({ ok: false, t: 'هذا الحساب مالك بالفعل.' });
      if (!window.confirm('ستمنح هذا الحساب ملكية كاملة للمنصة، بما فيها التحكم في الملاك الآخرين والصلاحيات. هل تؤكد؟')) return;
      return run('set_platform_owner', { p_user: u.id, p_on: true, p_keep_platform_admin: false }, 'تمت إضافة مالك مشارك ✓');
    }
    if (role === 'super') return iAmOwner
      ? run('set_super_admin', { p_user: u.id, p_on: true }, 'تم تعيين مدير الجامعة المفوض ✓')
      : setMsg({ ok: false, t: 'تعيين مدير الجامعة المفوض للمالك فقط.' });
    if (role === 'member') return isSuper
      ? run('set_user_role', { p_user: u.id, p_role: 'member', p_org: null })
      : setMsg({ ok: false, t: 'إزالة كل الأدوار العامة للمدير المفوض فقط؛ استخدم إلغاء الدور داخل نطاقك.' });
    if (!scope || !scopeOptions.some(o => String(o.id) === scope) || !hasPermissionAtScope(access,Number(scope),'members.assign_role')) {
      return setMsg({ ok: false, t: 'اختر نطاقًا يسمح دورك الإداري بالتعيين داخله.' });
    }
    if (role === 'admin') {
      const args = { p_user: u.id, p_org: Number(scope), p_replace: false };
      const first = await supabase.rpc('assign_org_leader', args);
      if (first.error && first.error.message.includes('scope already has an assigned manager')) {
        if (!window.confirm('هذا النطاق له مدير/رئيس حالي. هل تؤكد نقل التكليف إليه واستبدال المسؤول الحالي؟')) {
          setMsg({ ok: false, t: 'لم يتم تغيير المسؤول الحالي.' });
          return;
        }
        const second = await supabase.rpc('assign_org_leader', { ...args, p_replace: true });
        if (second.error) setMsg({ ok: false, t: 'تعذر نقل التكليف: ' + second.error.message });
        else setMsg({ ok: true, t: 'تم نقل تكليف المدير/رئيس القسم بنجاح ✓' });
      } else if (first.error) {
        setMsg({ ok: false, t: 'تعذر تعيين المسؤول: ' + first.error.message });
      } else setMsg({ ok: true, t: 'تم تعيين المسؤول ✓' });
      await Promise.all([load(), loadLeadership()]);
      setTimeout(() => setMsg(null), 5000);
      return;
    }
    return run('set_user_role', { p_user: u.id, p_role: role, p_org: Number(scope) },
      role === 'supervisor' ? 'تم تعيين مشرف القسم ✓' : 'تم تعيين الدور ✓');
  };
  const suspended = (u: U) => !!u.suspended_until && new Date(u.suspended_until) > new Date();

  return (
    <div className="space-y-4">
      {(leadership.length > 0 || leadershipLoading) && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-[#174633]">شجرة المسؤولية الإدارية</h3>
              <p className="mt-1 text-xs text-gray-500">مدير واحد لكل كلية، ورئيس واحد لكل قسم، ومشرفون متعددون داخل القسم.</p>
            </div>
            <button type="button" onClick={loadLeadership} className="rounded-lg border px-3 py-2 text-xs font-bold text-[#1B4D3E]">تحديث</button>
          </div>
          {leadershipLoading ? <p className="py-3 text-center text-sm text-gray-500">جارٍ تحميل الهيكل الإداري...</p> : (
            <div className="space-y-2">
              {leadership.map((node:any) => (
                <div key={node.org_id} className="rounded-xl border border-gray-100 bg-gray-50 p-3" style={{ marginRight: Math.max(0,String(node.path).split('/').length-2)*14 }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-gray-800">{node.kind === 'faculty' ? 'مدير الكلية' : 'رئيس القسم'} • {node.name_ar}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {node.leader_name || node.leader_email || 'لم يُعيّن مسؤول لهذا النطاق بعد'}
                        {node.leader_email && node.leader_name ? ' • ' + node.leader_email : ''}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${node.leader_user_id ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {node.leader_user_id ? 'مسؤول معيّن' : 'شاغر'}
                    </span>
                  </div>
                  {node.supervisors?.length > 0 && (
                    <div className="mt-2 border-t border-gray-200 pt-2">
                      <p className="text-[11px] font-bold text-violet-800">مشرفو القسم ({node.supervisors.length})</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {node.supervisors.map((v:any)=><span key={v.user_id} className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] text-violet-800">{v.name || v.email}</span>)}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      <div className="relative">
        <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input value={q} onChange={e => { setQ(e.target.value); setPage(0); }} placeholder="ابحث بالإيميل أو الاسم..." className="w-full py-3 pr-12 pl-4 rounded-xl border bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]" />
      </div>
      <p className="text-sm text-gray-500">{isSuper ? `كل المسجلين في الموقع: ${total.toLocaleString('ar-EG')}` : `الأشخاص في نطاقك: ${total.toLocaleString('ar-EG')}`}. الشخص لازم يسجّل بحساب جديد في الموقع الأول عشان يظهر هنا.</p>

      {(assignScopes.length > 0 || permissionScopes.length > 0) && (
        <form onSubmit={addByEmail} className="bg-white p-4 rounded-2xl border flex gap-2">
          <input type="email" dir="ltr" required value={email} onChange={e => setEmail(e.target.value)} placeholder={assignScopes.length > 0 ? 'إيميل شخص مسجّل لإضافة دور أو صلاحية له' : 'إيميل شخص مسجّل لتخصيص صلاحياته'} className="flex-1 p-3 border rounded-xl" />
          <button className="bg-[#1B4D3E] text-white px-5 rounded-xl font-bold">بحث</button>
        </form>
      )}

      {msg && <div className={`rounded-xl p-3 font-bold border ${msg.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>{msg.t}</div>}

      {loading && users.length === 0 ? <div className="text-center py-10"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1B4D3E] mx-auto"></div></div> : (
        <div className="space-y-3">
          {users.map(u => {
            const isOpen = open === u.id;
            const locked = (u.is_super && !iAmOwner) || (u.id === access.userId && !iAmOwner);
            return (
              <div key={u.id} className={`bg-white rounded-2xl border ${u.banned ? 'border-red-300' : ''}`}>
                <button type="button" onClick={() => { setOpen(isOpen ? null : u.id); setRole('uploader'); setDays('0'); }} className="w-full text-right p-5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-[#1B4D3E] flex items-center gap-2 flex-wrap">
                      {u.is_owner ? <Crown className="w-4 h-4 text-[#D4AF37]" /> : u.is_super ? <ShieldCheck className="w-4 h-4 text-red-600" /> : null}
                      <span dir="ltr" className="truncate">{u.email}</span>
                    </p>
                    {u.full_name && <p className="text-sm text-gray-500">{u.full_name}</p>}
                    <div className="flex flex-wrap gap-1.5 mt-2">{badge(u).map((b, i) => <span key={i} className={`text-xs font-bold px-2.5 py-1 rounded-full ${b.c}`}>{b.t}</span>)}</div>
                  </div>
                  <span className="text-gray-400 shrink-0 mt-1">{isOpen ? <ChevronUp /> : <ChevronDown />}</span>
                </button>

                {isOpen && (
                  <div className="border-t px-5 pb-5 pt-4 space-y-5 bg-gray-50/60 rounded-b-2xl">
                    {u.is_owner ? (
                      <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <p className="text-sm font-bold text-amber-950">مالك مشارك في المنصة. لا يمكن تغيير صلاحياته العادية أو إزالته إلا بعملية ملكية محمية.</p>
                        {iAmOwner && u.id !== access.userId && (
                          <button type="button" onClick={() => {
                            if (window.confirm('إزالة صفة المالك المشارك من هذا الحساب؟ يجب أن يبقى مالك واحد على الأقل.')) {
                              run('set_platform_owner', { p_user: u.id, p_on: false, p_keep_platform_admin: false }, 'تمت إزالة صفة المالك المشارك ✓');
                            }
                          }} className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700">إزالة صفة المالك المشارك</button>
                        )}
                        {iAmOwner && u.id === access.userId && (
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => {
                              if (window.confirm('التنازل عن الملكية مع الاحتفاظ بدور مدير الجامعة المفوض؟')) {
                                run('set_platform_owner', { p_user: u.id, p_on: false, p_keep_platform_admin: true }, 'تم التنازل عن الملكية مع الاحتفاظ بالإدارة العامة ✓');
                              }
                            }} className="rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-bold text-amber-900">التنازل مع الاحتفاظ بالإدارة العامة</button>
                            <button type="button" onClick={() => {
                              if (window.confirm('التنازل الكامل عن الملكية؟ ستفقد صلاحيات المالك، ويجب أن يكون هناك مالك آخر.')) {
                                run('set_platform_owner', { p_user: u.id, p_on: false, p_keep_platform_admin: false }, 'تم التنازل الكامل عن الملكية ✓');
                              }
                            }} className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700">التنازل الكامل عن الملكية</button>
                          </div>
                        )}
                      </div>
                    ) : locked ? (
                      <p className="text-sm text-gray-600">{u.id === access.userId ? 'مينفعش تغيّر صلاحياتك بنفسك.' : 'مدير الجامعة المفوض: المالك فقط يستطيع تعيينه أو إلغاء تكليفه.'}</p>
                    ) : (
                      <>
                        {(assignScopes.length > 0 || revokeScopes.length > 0 || isSuper) && <div>
                          <p className="font-bold text-gray-800 mb-2">الدور</p>
                          {u.roles.length > 0 && (
                            <div className="flex flex-wrap gap-2 mb-3">
                              {u.roles.map(r => (
                                <span key={r.org_id} className="inline-flex items-center gap-2 bg-white border rounded-full pl-1 pr-3 py-1 text-sm">
                                  {r.role === 'admin' ? (r.kind === 'faculty' ? 'مدير الكلية' : 'رئيس القسم') : (ROLE_AR[r.role] || r.role)} • {r.org}
                                  {canRevokeAcademicRole(r.role,Number(r.org_id)) && <button type="button" onClick={() => run('remove_user_role', { p_user: u.id, p_org: r.org_id }, 'تم إلغاء الدور ✓')} className="w-6 h-6 rounded-full hover:bg-red-50 text-red-600 font-bold" aria-label="إلغاء">×</button>}
                                  {r.role === 'admin' && <span className="text-[10px] text-gray-500">{iAmOwner ? 'يمكن ترك المنصب شاغرًا' : 'إلغاء التكليف متاح لمالك المنصة'}</span>}
                                </span>
                              ))}
                              {u.is_super && iAmOwner && (
                                <span className="inline-flex items-center gap-2 bg-white border rounded-full pl-1 pr-3 py-1 text-sm">مدير الجامعة المفوض
                                  <button type="button" onClick={() => run('set_super_admin', { p_user: u.id, p_on: false }, 'تم إلغاء المدير العام ✓')} className="w-6 h-6 rounded-full hover:bg-red-50 text-red-600 font-bold" aria-label="إلغاء">×</button>
                                </span>
                              )}
                            </div>
                          )}
                          <div className="flex flex-col md:flex-row gap-2">
                            <select aria-label="الدور" value={role} onChange={e => setRole(e.target.value)} className="p-3 border rounded-xl bg-white flex-1">
                              {roleOptions.map(([k, n, h]) => <option key={k} value={k}>{n}</option>)}
                            </select>
                            {['uploader','moderator','supervisor','admin'].includes(role) && (
                              <select aria-label="النطاق الإداري" value={scope} onChange={e => setScope(e.target.value)} className="p-3 border rounded-xl bg-white flex-1">
                                {scopeOptions.map(o => <option key={o.id} value={o.id}>
                                  {role === 'admin' ? (o.kind === 'faculty' ? 'مدير الكلية: ' : 'رئيس القسم: ') : (o.kind === 'faculty' ? 'الكلية: ' : 'القسم: ')}{'— '.repeat(Math.max(0,o.path.split('/').length-3))}{o.name_ar}
                                </option>)}
                              </select>
                            )}
                            <button type="button" disabled={!roleOptions.some(([k]) => k===role) || (['uploader','moderator','supervisor','admin'].includes(role) && (!scope || !scopeOptions.some(o => String(o.id)===scope) || !hasPermissionAtScope(access,Number(scope),'members.assign_role')))} onClick={() => saveRole(u)} className="bg-[#1B4D3E] text-white px-6 py-3 rounded-xl font-bold hover:bg-[#153d31] disabled:opacity-40">حفظ الدور</button>
                          </div>
                          <p className="mt-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs leading-6 text-emerald-900">
                            {roleOptions.find(([key]) => key === role)?.[2] || 'اختر الدور المناسب للشخص.'}
                            {['uploader', 'moderator', 'admin'].includes(role) && ' تسري الصلاحيات على النطاق المختار، وتشمل الأقسام التابعة له وفق إعدادات الموقع.'}
                          </p>
                          {role === 'member' && <p className="text-xs text-gray-500 mt-2">سيؤدي ذلك إلى إزالة أدواره في النطاقات، مع بقائه عضوًا عاديًا.</p>}
                        </div>}

                        {contentScopes.length > 0 && <div className="space-y-3 border-t pt-4">
                          <div>
                            <h4 className="font-bold text-gray-800">مسؤوليات أقسام المحتوى</h4>
                            <p className="text-xs text-gray-500 mt-1">صلاحيات تحريرية مستقلة عن الإدارة الأكاديمية. مدير المحتوى يُعيّنه مالك المنصة فقط.</p>
                          </div>
                          {u.section_roles.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {u.section_roles.map(r => (
                                <span key={`${r.org_id}-${r.section_key}`} className="inline-flex items-center gap-2 bg-white border rounded-full pl-1 pr-3 py-1 text-xs">
                                  {SECTION_LABEL[r.section_key] || r.section_key} • {SECTION_ROLE_LABEL[r.role] || r.role} • {r.org}
                                  {(isSuper || (r.role !== 'manager' && isAdminInTree(Number(r.org_id)))) && (
                                    <button type="button"
                                      onClick={() => run('remove_section_role', { p_user: u.id, p_org: r.org_id, p_section: r.section_key }, 'تم إلغاء مسؤولية القسم ✓')}
                                      className="w-6 h-6 rounded-full hover:bg-red-50 text-red-600 font-bold"
                                      aria-label="إلغاء مسؤولية القسم">×</button>
                                  )}
                                </span>
                              ))}
                            </div>
                          ) : <p className="text-xs text-gray-500">لا توجد مسؤوليات محتوى معينة لهذا الحساب.</p>}
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                            <select aria-label="قسم المحتوى" value={contentSection} onChange={e => setContentSection(e.target.value)} className="p-3 border rounded-xl bg-white">
                              {Object.entries(SECTION_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                            </select>
                            <select aria-label="دور المحتوى" value={contentRole} onChange={e => setContentRole(e.target.value)} className="p-3 border rounded-xl bg-white">
                              <option value="editor">محرر — ينشئ ويعدل المسودات</option>
                              <option value="publisher">مسؤول نشر — يراجع وينشر</option>
                              {isSuper && <option value="manager">مدير محتوى — يدير الأخبار والموارد والقاموس</option>}
                            </select>
                            <select aria-label="نطاق المحتوى" value={contentScope} onChange={e => setContentScope(e.target.value)} className="p-3 border rounded-xl bg-white md:col-span-1">
                              {contentScopes.map(o => <option key={o.id} value={o.id}>{o.kind === 'university' ? 'كل الجامعة: ' : o.kind === 'faculty' ? 'الكلية: ' : 'القسم: '}{o.name_ar}</option>)}
                            </select>
                            <button type="button" disabled={!contentScope} onClick={() => run('set_section_role', { p_user: u.id, p_org: Number(contentScope), p_section: contentSection, p_role: contentRole }, 'تم تعيين مسؤول المحتوى ✓')}
                              className="bg-indigo-700 text-white px-4 py-3 rounded-xl font-bold disabled:opacity-40">تعيين المسؤولية</button>
                          </div>
                        </div>}

                        {permissionScopes.length > 0 && !u.is_owner && (
                          <UserPermissionsPanel userId={u.id} orgs={permissionScopes} />
                        )}

                        {isSuper && (
                          <div className="space-y-4">
                            {u.roles.length > 0 && (
                              <Row t="نشر مباشر بدون مراجعة" h="مواده تنزل على الموقع على طول. إنت بس اللي تسمح بده.">
                                <Switch on={u.roles.some(r => r.can_publish)} onChange={v => run('set_direct_publish', { p_user: u.id, p_on: v })} />
                              </Row>
                            )}
                            <Row t="منع الرفع والنشر" h="مايقدرش يرفع ولا ينشر ولا يوافق على مواد.">
                              <Switch on={u.no_upload} onChange={v => run('set_user_flags', { p_user: u.id, p_patch: { no_upload: v } })} />
                            </Row>
                            <Row t="منع التحميل" h="مايقدرش يفتح ملفات ولا يحمّلها.">
                              <Switch on={u.no_download} onChange={v => run('set_user_flags', { p_user: u.id, p_patch: { no_download: v } })} />
                            </Row>
                            <Row t="إيقاف مؤقت" h="مايقدرش يدخل الموقع لحد ما المدة تخلص.">
                              <div className="flex gap-2 items-center">
                                <select aria-label="مدة الإيقاف" value={suspended(u) ? 'keep' : days} onChange={e => setDays(e.target.value)} className="p-2 border rounded-lg bg-white text-sm">
                                  {suspended(u) && <option value="keep">موقوف حتى {new Date(u.suspended_until!).toLocaleDateString('ar-EG')}</option>}
                                  <option value="0">غير موقوف</option><option value="1">يوم</option><option value="7">٧ أيام</option><option value="30">٣٠ يوم</option>
                                </select>
                                <button type="button" onClick={() => run('set_user_flags', { p_user: u.id, p_patch: { suspend_days: days === 'keep' ? 0 : Number(days) } })} className="px-3 py-2 rounded-lg border text-sm font-bold hover:bg-white">تطبيق</button>
                              </div>
                            </Row>
                            <Row t="حظر من الموقع" h="مايقدرش يسجّل دخول نهائيًا. تقدر ترجعه في أي وقت.">
                              <Switch on={u.banned} onChange={v => { if (!v || confirm('تحظر هذا الحساب من الموقع؟')) run('set_user_flags', { p_user: u.id, p_patch: { banned: v } }, v ? 'تم الحظر ✓' : 'تم فك الحظر ✓'); }} />
                            </Row>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {users.length === 0 && <p className="text-center text-gray-500 py-10 bg-white rounded-2xl border">لا يوجد أحد.</p>}
        </div>
      )}

      {total > PAGE && (
        <div className="flex justify-between items-center pt-2">
          <button disabled={page === 0} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40">السابق</button>
          <span className="text-sm text-gray-500">صفحة {(page + 1).toLocaleString('ar-EG')} من {Math.ceil(total / PAGE).toLocaleString('ar-EG')}</span>
          <button disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40">التالي</button>
        </div>
      )}
    </div>
  );
}

function Row({ t, h, children }: { t: string; h: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div><p className="font-bold text-gray-800">{t}</p><p className="text-xs text-gray-500">{h}</p></div>
      {children}
    </div>
  );
}
