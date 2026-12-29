import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { presignR2Get, r2Configured } from '@/lib/r2';
import { SUPABASE_URL, SUPABASE_KEY } from '@/lib/supabase';
import { SITE_URL } from '@/lib/constants';

export const runtime = 'nodejs';

// Best-effort burst limit per server instance: this endpoint is open to everyone and hits the database.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.forEach((v, k) => { if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k); });
  return arr.length > MAX_PER_WINDOW;
}

// Issue a short-lived R2 URL only after checking the item's own visibility rules.
// The item_files query remains protected by RLS; the explicit item check is defense in depth.
export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  if (limited(ip)) return NextResponse.json({ error: 'too many requests' }, { status: 429 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }); }
  const key = typeof body?.file_key === 'string' ? body.file_key : '';
  if (!key || key.length > 300 || key.includes('..')) return NextResponse.json({ error: 'bad request' }, { status: 400 });

  if (!r2Configured()) {
    // Preview deployments do not receive production R2 credentials. Relay through the
    // canonical production endpoint, which repeats the same Supabase Auth and RLS checks.
    // Never copy R2 secrets into preview environments.
    const productionUrl = new URL('/api/file-url', SITE_URL);
    if (productionUrl.origin === new URL(req.url).origin) {
      return NextResponse.json({ error: 'storage not configured' }, { status: 503 });
    }
    const forwardHeaders = new Headers({ 'Content-Type': 'application/json' });
    const authorization = req.headers.get('authorization');
    if (authorization) forwardHeaders.set('Authorization', authorization);
    try {
      const upstream = await fetch(productionUrl, {
        method: 'POST',
        headers: forwardHeaders,
        body: JSON.stringify(body),
        cache: 'no-store',
      });
      const responseBody = await upstream.arrayBuffer();
      return new NextResponse(responseBody, {
        status: upstream.status,
        headers: {
          'Content-Type': upstream.headers.get('content-type') || 'application/json',
          'Cache-Control': 'no-store',
        },
      });
    } catch {
      return NextResponse.json({ error: 'storage service unavailable' }, { status: 502 });
    }
  }

  const authorization = req.headers.get('authorization');
  const bearer = authorization?.match(/^Bearer\s+(\S+)$/i);
  if (authorization && !bearer) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    db: { schema: 'repo' },
    global: { headers: bearer ? { Authorization: 'Bearer ' + bearer[1] } : {} },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  // Validate the supplied token with Supabase Auth instead of trusting a caller-provided header.
  let userId: string | null = null;
  if (bearer) {
    const { data: authData, error: authError } = await sb.auth.getUser(bearer[1]);
    if (authError || !authData.user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    userId = authData.user.id;
    const { data: downloadBlocked, error: downloadBlockError } = await sb.rpc('blocked', { p_kind: 'download' });
    if (downloadBlockError || downloadBlocked === true) {
      return NextResponse.json({ error: 'download not permitted' }, { status: 403 });
    }
  }

  // RLS on item_files is the authoritative gate for public, restricted, owner and moderator access.
  const { data: file, error: fileError } = await sb
    .from('item_files')
    .select('item_id,file_key,bucket')
    .eq('file_key', key)
    .eq('bucket', 'r2')
    .maybeSingle();
  if (fileError || !file) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const { data: item, error: itemError } = await sb
    .from('items')
    .select('id,status,access,submitted_by,org_id')
    .eq('id', file.item_id)
    .maybeSingle();
  if (itemError || !item) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const publiclyReadable = item.status === 'approved' && item.access === 'open';
  const signedInRestricted = item.status === 'approved' && item.access === 'restricted' && !!userId;
  const isOwner = !!userId && item.submitted_by === userId;

  // Owners, scoped reviewers and scoped managers may preview non-public items;
  // all other users remain limited to approved public/restricted records.
  let hasScopedReviewAccess = false;
  if (!publiclyReadable && !signedInRestricted && !isOwner && userId) {
    const [viewResult, reviewResult] = await Promise.all([
      sb.rpc('has_permission', { p_permission: 'items.view_all', p_org: item.org_id }),
      sb.rpc('has_permission', { p_permission: 'items.review', p_org: item.org_id }),
    ]);
    if (viewResult.error || reviewResult.error) {
      return NextResponse.json({ error: 'not authorized' }, { status: 403 });
    }
    hasScopedReviewAccess = viewResult.data === true || reviewResult.data === true;
  }

  if (!publiclyReadable && !signedInRestricted && !isOwner && !hasScopedReviewAccess) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  const name = typeof body?.name === 'string' && body.download ? body.name.slice(0, 120) : undefined;
  return NextResponse.json({ url: presignR2Get(key, { expires: 300, downloadName: name }) });
}
