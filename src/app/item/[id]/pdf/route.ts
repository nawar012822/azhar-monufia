import { NextResponse } from 'next/server';
import { serverClient } from '@/lib/supabase';
import { presignR2Get, r2Configured } from '@/lib/r2';
import { SITE_URL } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Stable public PDF link for citations and harvesters.
// This endpoint is deliberately public-only: only approved items with access='open' are served.
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!/^\d+$/.test(params.id)) return new NextResponse('Not found', { status: 404 });

  const sb = serverClient();

  // Check the item before looking up its file. Do not rely on a file row alone to imply visibility.
  const { data: item, error: itemError } = await sb
    .from('items')
    .select('id')
    .eq('id', params.id)
    .eq('status', 'approved')
    .eq('access', 'open')
    .maybeSingle();
  if (itemError || !item) return new NextResponse('Not found', { status: 404 });

  const { data: file, error: fileError } = await sb
    .from('item_files')
    .select('bucket,file_key')
    .eq('item_id', item.id)
    .maybeSingle();
  if (fileError || !file) return new NextResponse('Not found', { status: 404 });

  let url: string | null = null;
  if (file.bucket === 'r2') {
    if (!r2Configured()) {
      // Preview-only fallback: production rechecks that this item is approved and open
      // before issuing its short-lived R2 URL. R2 credentials stay server-side in production.
      const productionUrl = new URL(`/item/${params.id}/pdf`, SITE_URL);
      if (productionUrl.origin !== new URL(_req.url).origin) return NextResponse.redirect(productionUrl, 302);
    }
    if (r2Configured()) url = presignR2Get(file.file_key, { expires: 300 });
  } else if (file.bucket === 'books') {
    // Legacy public bucket: this branch is reached only for approved, open items.
    url = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dbsklaimaaytqnzolsbw.supabase.co')
      + '/storage/v1/object/public/books/'
      + file.file_key.split('/').map(encodeURIComponent).join('/');
  } else {
    const { data } = await sb.storage.from(file.bucket).createSignedUrl(file.file_key, 300);
    url = data?.signedUrl || null;
  }

  if (!url) return new NextResponse('Unavailable', { status: 503 });
  return NextResponse.redirect(url, { status: 302, headers: { 'Cache-Control': 'no-store' } });
}
