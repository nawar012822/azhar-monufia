'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ChevronDown, ChevronUp, Search, ShieldCheck, ShieldAlert, RotateCcw } from 'lucide-react';

type Org = { id: number; parent_id: number | null; kind: string; name_ar: string; path: string; archived_at?: string | null };
type PermissionRow = {
  permission_key: string; category_key: string; category_ar: string; label_ar: string;
  description_ar: string; dangerous: boolean; owner_only: boolean; role_default: boolean;
  override_enabled: boolean | null; effective_enabled: boolean; override_source_org: number | null; is_active: boolean;
};
type RolePermissionRow = {
  permission_key: string; category_key: string; category_ar: string; label_ar: string;
  description_ar: string; dangerous: boolean; owner_only: boolean; enabled: boolean; is_active: boolean;
};

const ROLE_LABEL: Record<string, string> = {
  uploader: 'رافع مواد', moderator: 'مراجع', supervisor: 'مشرف قسم', admin: 'مدير الكلية / رئيس القسم',
  content_editor: 'محرر محتوى', content_publisher: 'مسؤول نشر محتوى', content_manager: 'مدير محتوى',
};

const ROLE_DESCRIPTION: Record<string, string> = {
  uploader: 'يرفع المواد العلمية ويعدّل إيداعاته فقط، ولا يراجع مواد الآخرين.',
  moderator: 'يراجع المواد في نطاقه ويعتمدها أو يرفضها، دون رفع المواد أو تعديل بياناتها.',
  supervisor: 'يدير المراجعين ورافعي المواد داخل قسمه، ولا يعيّن رئيسًا أو مشرفًا آخر ولا يغير صلاحيات الإدارة الأعلى.',
  admin: 'يدير نطاق الكلية أو القسم المعيّن له: المواد والأعضاء والتصنيفات والإحصائيات.',
  content_editor: 'ينشئ ويعدّل مسودات الأخبار والموارد والقاموس، دون صلاحية النشر النهائي.',
  content_publisher: 'يراجع المحتوى التحريري وينشره في الأخبار والموارد والقاموس.',
  content_manager: 'يدير المحتوى التحريري بالكامل، بما في ذلك الإنشاء والمراجعة والنشر والأرشفة والحذف.'
};

function ScopeSelect({ orgs, value, onChange }: { orgs: Org[]; value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className="w-full rounded-xl border bg-white px-3 py-3 text-sm">
      {orgs.filter(o => !o.archived_at).map(o => (
        <option key={o.id} value={String(o.id)}>
          {'— '.repeat(Math.max(0, o.path.split('/').length - 1))}{o.name_ar}
        </option>
      ))}
    </select>
  );
}

function PermissionSwitch({ checked, disabled, onChange }: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-emerald-600' : 'bg-gray-300'} ${disabled ? 'cursor-not-allowed opacity-40' : ''}`}>
      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'right-0.5' : 'right-[22px]'}`} />
    </button>
  );
}

export function UserPermissionsPanel({ userId, orgs }: { userId: string; orgs: Org[] }) {
  const activeOrgs = useMemo(() => orgs.filter(o => !o.archived_at), [orgs]);
  const [scope, setScope] = useState('');
  const [rows, setRows] = useState<PermissionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    if (!scope && activeOrgs.length) {
      const faculty = activeOrgs.find(o => o.kind === 'faculty');
      setScope(String(faculty?.id ?? activeOrgs[0].id));
    }
  }, [activeOrgs, scope]);

  const load = async () => {
    if (!scope) return;
    setLoading(true);
    const { data, error } = await supabase.rpc('user_permission_matrix', { p_user: userId, p_org: Number(scope) });
    if (error) setMessage('تعذر تحميل مصفوفة الصلاحيات: ' + error.message);
    else { setRows((data || []) as PermissionRow[]); setMessage(''); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [userId, scope]);

  const update = async (row: PermissionRow, enabled: boolean) => {
    if (!scope) return;
    const key = row.permission_key;
    if (row.owner_only || !row.is_active) return;
    if (row.dangerous && enabled && !window.confirm(`تفعيل صلاحية «${row.label_ar}» لهذا المستخدم داخل هذا النطاق؟`)) return;
    setBusy(key);
    const { error } = await supabase.rpc('set_user_permission', {
      p_user: userId, p_org: Number(scope), p_permission: key, p_enabled: enabled
    });
    if (error) setMessage('فشل تحديث الصلاحية: ' + error.message);
    else {
      setRows(old => old.map(item => item.permission_key === key
        ? { ...item, override_enabled: enabled, effective_enabled: enabled, override_source_org: Number(scope) }
        : item));
      setMessage('تم حفظ التخصيص. الصلاحية أصبحت سارية على النطاق المختار وما يتبعه.');
    }
    setBusy(null);
  };

  const clear = async (row: PermissionRow) => {
    if (!scope) return;
    setBusy(row.permission_key);
    const { error } = await supabase.rpc('clear_user_permission', {
      p_user: userId, p_org: Number(scope), p_permission: row.permission_key
    });
    if (error) setMessage('تعذر الرجوع إلى الافتراضي: ' + error.message);
    else {
      setMessage('تم حذف الاستثناء والرجوع إلى الصلاحيات الافتراضية للدور.');
      await load();
    }
    setBusy(null);
  };

  const availableRows = rows.filter(r => r.is_active);
  const inactiveRows = rows.filter(r => !r.is_active);
  const filtered = availableRows.filter(r => !query || (r.label_ar + ' ' + r.description_ar + ' ' + r.permission_key).toLowerCase().includes(query.toLowerCase()));
  const categories = [...new Set(filtered.map(r => r.category_ar))];
  const enabledCount = availableRows.filter(r => r.effective_enabled).length;
  const overrideCount = availableRows.filter(r => r.override_enabled !== null).length;

  return (
    <section className="rounded-2xl border border-indigo-200 bg-white p-4 space-y-4">
      <button type="button" onClick={() => setExpanded(!expanded)} className="flex w-full items-center justify-between gap-3 text-right">
        <span className="flex items-center gap-2 font-bold text-indigo-950"><ShieldCheck className="h-5 w-5" /> تخصيص صلاحيات هذا المستخدم</span>
        {expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
      </button>
      {expanded && <>
        <p className="text-xs leading-6 text-gray-600">اختر الكلية أو القسم أولًا. سترى الصلاحيات الافتراضية التي يمنحها دوره، والاستثناءات الفردية، والصلاحيات الفعلية. التخصيص هنا لا يغيّر قالب الدور لبقية المديرين.</p>
        <ScopeSelect orgs={orgs} value={scope} onChange={setScope} />
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-gray-50 p-3"><b className="block text-xl">{availableRows.length}</b><span className="text-[11px] text-gray-500">صلاحيات قابلة للتوزيع</span></div>
          <div className="rounded-xl bg-emerald-50 p-3"><b className="block text-xl text-emerald-700">{enabledCount}</b><span className="text-[11px] text-gray-500">مفعّلة فعليًا</span></div>
          <div className="rounded-xl bg-indigo-50 p-3"><b className="block text-xl text-indigo-700">{overrideCount}</b><span className="text-[11px] text-gray-500">استثناءات شخصية</span></div>
        </div>
        {inactiveRows.length > 0 && (
          <details className="rounded-xl border border-gray-200 bg-gray-50 p-3">
            <summary className="cursor-pointer text-sm font-bold text-gray-700">صلاحيات محفوظة غير مفعّلة برمجيًا ({inactiveRows.length})</summary>
            <p className="mt-2 text-xs leading-5 text-gray-500">هذه البنود موجودة في كتالوج الصلاحيات القديم ومحفوظة. تظهر هنا للشفافية، لكنها غير مفعّلة في النظام ولا يمكن منحها حتى تُربط بعملية فعلية.</p>
            <div className="mt-3 space-y-2">
              {inactiveRows.map(row => (
                <div key={row.permission_key} className="rounded-lg border border-gray-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <b className="text-sm text-gray-700">{row.label_ar}</b>
                    <span className="rounded-full bg-gray-100 px-2 py-1 text-[10px] font-bold text-gray-500">غير مفعّلة برمجيًا</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{row.description_ar}</p>
                  <code dir="ltr" className="mt-1 block text-[10px] text-gray-400">{row.permission_key}</code>
                </div>
              ))}
            </div>
          </details>
        )}
        <div className="relative">
          <Search className="absolute right-3 top-3 h-4 w-4 text-gray-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث عن صلاحية..." className="w-full rounded-xl border py-2.5 pr-9 pl-3 text-sm" />
        </div>
        {message && <p className="rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-700">{message}</p>}
        {loading ? <p className="py-6 text-center text-sm text-gray-500">جارٍ تحميل الصلاحيات...</p> :
          categories.map(category => (
            <div key={category} className="overflow-hidden rounded-xl border">
              <h4 className="bg-gray-50 px-3 py-2 text-sm font-bold text-gray-800">{category}</h4>
              <div className="divide-y">
                {filtered.filter(r => r.category_ar === category).map(row => (
                  <div key={row.permission_key} className="flex items-start justify-between gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-gray-900">{row.label_ar}</span>
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${row.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                          {row.is_active ? 'مربوطة بالعمليات' : 'قيد الربط'}
                        </span>
                        {row.dangerous && <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">حساسة</span>}
                        {row.owner_only && <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">للمالك فقط</span>}
                      </div>
                      <p className="mt-1 text-xs leading-5 text-gray-500">{row.description_ar}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                        <span className={`rounded px-2 py-1 ${row.role_default ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>افتراضي الدور: {row.role_default ? 'مسموحة' : 'غير ممنوحة'}</span>
                        <span className={`rounded px-2 py-1 ${row.override_enabled === null ? 'bg-gray-100 text-gray-600' : 'bg-indigo-50 text-indigo-700'}`}>التخصيص: {row.override_enabled === null ? 'لا يوجد' : row.override_enabled ? 'سماح' : 'منع'}</span>
                        <span className={`rounded px-2 py-1 ${row.effective_enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>الفعلي: {row.effective_enabled ? 'مفعّلة' : 'متوقفة'}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-center gap-2">
                      <PermissionSwitch checked={row.effective_enabled} disabled={row.owner_only || !row.is_active || busy === row.permission_key} onChange={v => update(row, v)} />
                      {row.override_enabled !== null && (
                        <button type="button" disabled={busy === row.permission_key} onClick={() => clear(row)} title="الرجوع إلى الافتراضي" className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 disabled:opacity-40">
                          <RotateCcw className="h-3 w-3" /> افتراضي
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        }
        {!loading && filtered.length === 0 && <p className="py-5 text-center text-sm text-gray-500">لا توجد صلاحيات مطابقة.</p>}
      </>}
    </section>
  );
}

export function RoleDefaultsPanel() {
  const [role, setRole] = useState('admin');
  const [rows, setRows] = useState<RolePermissionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc('role_permission_matrix', { p_role: role });
    if (error) setMessage('تعذر تحميل قالب الدور: ' + error.message);
    else { setRows((data || []) as RolePermissionRow[]); setMessage(''); }
    setLoading(false);
  };
  useEffect(() => { load(); }, [role]);

  const update = async (row: RolePermissionRow, enabled: boolean) => {
    if (row.owner_only || !row.is_active) return;
    if (row.dangerous && enabled && !window.confirm(`أنت تغيّر القالب الافتراضي لكل من يحمل دور «${ROLE_LABEL[role]}». تفعيل «${row.label_ar}»؟`)) return;
    setBusy(row.permission_key);
    const { error } = await supabase.rpc('set_role_permission_default', {
      p_role: role, p_permission: row.permission_key, p_enabled: enabled
    });
    if (error) setMessage('فشل تعديل القالب: ' + error.message);
    else {
      setRows(old => old.map(item => item.permission_key === row.permission_key ? { ...item, enabled } : item));
      setMessage('تم تحديث القالب الافتراضي. سيؤثر في أصحاب الدور الذين لا يملكون استثناءً فرديًا.');
    }
    setBusy(null);
  };

  const availableRows = rows.filter(r => r.is_active);
  const inactiveRows = rows.filter(r => !r.is_active);
  const filtered = availableRows.filter(r => !query || (r.label_ar + ' ' + r.description_ar + ' ' + r.permission_key).toLowerCase().includes(query.toLowerCase()));
  const categories = [...new Set(filtered.map(r => r.category_ar))];
  const enabledCount = availableRows.filter(r => r.enabled).length;

  return (
    <section className="rounded-2xl border border-amber-200 bg-white p-4 space-y-4">
      <button type="button" onClick={() => setExpanded(!expanded)} className="flex w-full items-center justify-between gap-3 text-right">
        <span className="flex items-center gap-2 font-bold text-amber-950"><ShieldAlert className="h-5 w-5" /> قوالب الصلاحيات الافتراضية للأدوار</span>
        {expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
      </button>
      {expanded && <>
        <p className="text-xs leading-6 text-gray-600">تعديل القالب يؤثر على كل مستخدم يحمل الدور المحدد ما لم يكن لديه تخصيص فردي في النطاق. لا توجد صلاحية تمنح صفة مالك الموقع.</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(ROLE_LABEL).map(([key,label]) => (
            <button type="button" key={key} onClick={() => setRole(key)}
              className={`rounded-xl border p-3 text-right transition ${role === key ? 'border-[#1B4D3E] bg-emerald-50 ring-1 ring-[#1B4D3E]' : 'border-gray-200 bg-white hover:bg-gray-50'}`}>
              <span className="block text-sm font-bold text-gray-900">{label}</span>
              <span className="mt-1 block text-xs leading-5 text-gray-600">{ROLE_DESCRIPTION[key]}</span>
              {role === key && <span className="mt-2 inline-block rounded-full bg-[#1B4D3E] px-2.5 py-1 text-[10px] font-bold text-white">الدور المختار</span>}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-gray-50 p-3"><b className="block text-xl">{availableRows.length}</b><span className="text-[11px] text-gray-500">صلاحيات عملية متاحة</span></div>
          <div className="rounded-xl bg-emerald-50 p-3"><b className="block text-xl text-emerald-700">{enabledCount}</b><span className="text-[11px] text-gray-500">يمنحها هذا الدور افتراضيًا</span></div>
        </div>
        {inactiveRows.length > 0 && (
          <details className="rounded-xl border border-gray-200 bg-gray-50 p-3">
            <summary className="cursor-pointer text-sm font-bold text-gray-700">صلاحيات محفوظة غير مفعّلة برمجيًا ({inactiveRows.length})</summary>
            <p className="mt-2 text-xs leading-5 text-gray-500">هذه البنود موجودة في كتالوج الصلاحيات القديم ومحفوظة. تظهر هنا للشفافية، لكنها غير مفعّلة في النظام ولا يمكن منحها حتى تُربط بعملية فعلية.</p>
            <div className="mt-3 space-y-2">
              {inactiveRows.map(row => (
                <div key={row.permission_key} className="rounded-lg border border-gray-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <b className="text-sm text-gray-700">{row.label_ar}</b>
                    <span className="rounded-full bg-gray-100 px-2 py-1 text-[10px] font-bold text-gray-500">غير مفعّلة برمجيًا</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{row.description_ar}</p>
                  <code dir="ltr" className="mt-1 block text-[10px] text-gray-400">{row.permission_key}</code>
                </div>
              ))}
            </div>
          </details>
        )}
        <div className="relative">
          <Search className="absolute right-3 top-3 h-4 w-4 text-gray-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث في الصلاحيات..." className="w-full rounded-xl border py-2.5 pr-9 pl-3 text-sm" />
        </div>
        {message && <p className="rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-700">{message}</p>}
        {loading ? <p className="py-6 text-center text-sm text-gray-500">جارٍ تحميل القالب...</p> :
          categories.map(category => (
            <div key={category} className="overflow-hidden rounded-xl border">
              <h4 className="bg-gray-50 px-3 py-2 text-sm font-bold">{category}</h4>
              <div className="divide-y">
                {filtered.filter(r => r.category_ar === category).map(row => (
                  <div key={row.permission_key} className="flex items-start justify-between gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">{row.label_ar} {row.dangerous && <span className="text-[10px] text-amber-700">• حساسة</span>}</p>
                      <p className="mt-1 text-xs leading-5 text-gray-500">{row.description_ar}</p>
                      <p className={`mt-2 text-[11px] font-bold ${row.enabled ? 'text-emerald-700' : 'text-gray-500'}`}>
                        {row.enabled ? 'هذا الدور يمنح الصلاحية تلقائيًا، ما لم يوجد تخصيص شخصي.' : 'هذا الدور لا يمنحها تلقائيًا؛ ويمكن منحها لفرد بعينه عند الحاجة.'}
                      </p>
                    </div>
                    <PermissionSwitch checked={row.enabled} disabled={row.owner_only || !row.is_active || busy === row.permission_key} onChange={v => update(row, v)} />
                  </div>
                ))}
              </div>
            </div>
          ))
        }
      </>}
    </section>
  );
}
