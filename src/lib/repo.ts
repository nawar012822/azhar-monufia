import { SUPABASE_URL } from './supabase';

// What list pages and item pages select. Embeds: collection, org (department), counters.
export const ITEM_SELECT =
  'id,created_at,title,author,abstract,keywords,language,pages,access,status,date_issued,publisher,rights,metadata,org_id,collection_id,' +
  'collections(slug,name_ar,icon),orgs(name_ar,path),item_stats(views,downloads)';

export type Role = 'uploader' | 'moderator' | 'supervisor' | 'admin';
export const ROLE_RANK: Record<Role, number> = { uploader: 1, moderator: 2, supervisor: 3, admin: 4 };
export const ROLE_AR: Record<string, string> = { uploader: 'رافع مواد', moderator: 'مراجع', supervisor: 'مشرف قسم', admin: 'مدير نطاق' };
export const STATUS_AR: Record<string, string> = {
  approved: 'منشور', pending: 'قيد المراجعة', rejected: 'مرفوض', draft: 'مسودة', withdrawn: 'مسحوب',
};
export const ACCESS_AR: Record<string, string> = { open: 'متاح للجميع', restricted: 'للمسجلين فقط', metadata: 'بيانات فقط' };

const one = (x: any) => (Array.isArray(x) ? x[0] : x);

// Flatten an embedded row to the shape the pages use.
export function flat(r: any) {
  const c = one(r.collections), o = one(r.orgs), s = one(r.item_stats);
  return {
    ...r,
    collection: c?.name_ar || '', collection_slug: c?.slug || '', collection_icon: c?.icon || '',
    department: o?.name_ar || '', dept_path: o?.path || '',
    views: s?.views ?? 0, downloads: s?.downloads ?? 0,
  };
}

export type Membership = { org_id: number; role: Role; can_publish: boolean };
export type Access = {
  userId: string | null; isSuper: boolean; isOwner: boolean; memberships: Membership[];
  best: number;
  permissionScopes: Record<number, string[]>;
  canReview: boolean; canUpload: boolean; canViewAllItems: boolean;
  canApproveItems: boolean; canRejectItems: boolean; canUpdateItems: boolean; canDeleteItems: boolean;
  canManageCollections: boolean; canManageMembers: boolean; canManagePermissions: boolean;
  canAssignRoles: boolean; canManageStructure: boolean; canViewStats: boolean;
  canManageEditorialContent: boolean;
};

export function hasPermissionAtScope(access: Access, orgId: number | null | undefined, permission: string): boolean {
  if (access.isOwner) return true;
  if (!orgId) return false;
  return access.permissionScopes[orgId]?.includes(permission) ?? false;
}

export function hasPermissionSomewhere(access: Access, permission: string): boolean {
  if (access.isOwner) return true;
  return Object.values(access.permissionScopes).some((permissions) => permissions.includes(permission));
}

export async function loadAccess(sb: any): Promise<Access> {
  const { data: { user } } = await sb.auth.getUser();
  const empty: Access = {
    userId: null, isSuper: false, isOwner: false, memberships: [], best: 0, permissionScopes: {},
    canReview: false, canUpload: false, canViewAllItems: false, canApproveItems: false,
    canRejectItems: false, canUpdateItems: false, canDeleteItems: false, canManageCollections: false,
    canManageMembers: false, canManagePermissions: false, canAssignRoles: false,
    canManageStructure: false, canViewStats: false, canManageEditorialContent: false
  };
  if (!user) return empty;

  const [{ data: sup }, { data: owner }, { data: mem }, { data: supervisors }, scopesResult] = await Promise.all([
    sb.rpc('is_platform_admin'),
    sb.rpc('is_owner'),
    sb.from('memberships').select('org_id,role,can_publish').eq('user_id', user.id),
    sb.from('supervisor_memberships').select('org_id').eq('user_id', user.id),
    sb.rpc('my_permission_scopes')
  ]);

  const memberships: Membership[] = [
    ...(mem || []),
    ...((supervisors || []).map((row: { org_id: number }) => ({
      org_id: row.org_id, role: 'supervisor' as Role, can_publish: false
    })))
  ];
  const best = Math.max(0, ...memberships.map(m => ROLE_RANK[m.role] || 0));
  const isSuper = sup === true;
  const isOwner = owner === true;
  const permissionScopes: Record<number, string[]> = {};
  if (!scopesResult.error && Array.isArray(scopesResult.data)) {
    for (const row of scopesResult.data as { org_id: number; permissions: string[] }[]) {
      const id = Number(row.org_id);
      if (Number.isFinite(id)) permissionScopes[id] = Array.isArray(row.permissions) ? row.permissions : [];
    }
  } else {
    // Compatibility fallback for preview databases that have not received the scope RPC yet.
    const keys = [
      'items.review','items.create','items.view_all','items.approve','items.reject','items.update','items.delete',
      'members.view','members.manage_permissions','members.assign_role','members.revoke_role',
      'orgs.create','orgs.update','orgs.archive','orgs.restore','collections.manage','analytics.view',
      ...['news','resources','dictionary'].flatMap(section =>
        ['view','create','update','review','publish','archive','delete'].map(action => 'content.' + section + '.' + action)
      )
    ];
    const ids = [...new Set(memberships.map(m => m.org_id))];
    await Promise.all(ids.map(async id => {
      const results = await Promise.all(keys.map(async key => {
        const { data, error } = await sb.rpc('has_permission', { p_permission: key, p_org: id });
        return !error && data === true ? key : null;
      }));
      permissionScopes[id] = results.filter(Boolean) as string[];
    }));
  }

  const allPermissions = Object.values(permissionScopes).flat();
  const has = (key: string) => isOwner || allPermissions.includes(key);
  const canManageEditorialContent = ['news','resources','dictionary'].some(section =>
    ['view','create','update','review','publish','archive','delete'].some(action => has('content.' + section + '.' + action))
  );

  return {
    userId: user.id, isSuper, isOwner, memberships, best, permissionScopes,
    canReview: has('items.review'),
    canUpload: has('items.create'),
    canViewAllItems: has('items.view_all'),
    canApproveItems: has('items.approve'),
    canRejectItems: has('items.reject'),
    canUpdateItems: has('items.update') || has('items.update_own'),
    canDeleteItems: has('items.delete'),
    canManageCollections: has('collections.manage'),
    canManageMembers: has('members.view'),
    canManagePermissions: has('members.manage_permissions'),
    canAssignRoles: has('members.assign_role'),
    canManageStructure: ['orgs.create','orgs.update','orgs.archive','orgs.restore'].some(has),
    canViewStats: has('analytics.view'),
    canManageEditorialContent,
  };
}
// Descendant org ids (including the node itself) for a path.
export async function subtreeIds(sb: any, path: string): Promise<number[]> {
  if (!/^[a-z0-9][a-z0-9\-\/]*$/i.test(path)) return [];
  const { data } = await sb.from('orgs').select('id,path').or(`path.eq.${path},path.like.${path}/%`);
  return (data || []).map((x: any) => x.id);
}

// Where a stored file is served from. Old files sit in the public "books" bucket; new ones in the private "files" bucket.
export function publicFileUrl(bucket: string, key: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
}
export async function fileLink(sb: any, f: { bucket: string; file_key: string }, download = false): Promise<string | null> {
  if (f.bucket === 'r2') {
    const { data: sess } = await sb.auth.getSession();
    const tok = sess?.session?.access_token;
    const res = await fetch('/api/file-url', { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify({ file_key: f.file_key, download, name: 'document.pdf' }) });
    if (!res.ok) return null;
    return (await res.json()).url || null;
  }
  if (f.bucket === 'books') return publicFileUrl('books', f.file_key) + (download ? '?download' : '');
  const { data, error } = await sb.storage.from(f.bucket).createSignedUrl(f.file_key, 3600, download ? { download: true } : undefined);
  return error ? null : data?.signedUrl || null;
}

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Orders orgs as a tree: parents before children, siblings by their "sort" value, then by name.
export function treeSort<T extends { path: string; sort?: number; name_ar: string }>(list: T[]): T[] {
  const by = new Map(list.map(o => [o.path, o]));
  const key = (o: T) => {
    const parts = o.path.split('/'); const k: string[] = [];
    for (let i = 1; i <= parts.length; i++) {
      const a = by.get(parts.slice(0, i).join('/'));
      k.push(String(a?.sort ?? 100).padStart(5, '0') + (a?.name_ar || parts[i - 1]));
    }
    return k;
  };
  return [...list].sort((x, y) => {
    const a = key(x), b = key(y);
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    return a.length - b.length;
  });
}
