import { NextResponse, type NextRequest } from 'next/server';
import { aggregate, cacheKey, type AggregateResult } from '@/lib/aggregate';
import { plainQuery, normalizeFa } from '@/lib/query/match';
import type { ExpandFn, ExpandedQuery } from '@/lib/query/types';
import { adapters } from '@/lib/adapters';
import { TtlLru } from '@/lib/cache';
import { TokenBucket } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const cache = new TtlLru<AggregateResult>(500, 10 * 60_000);
const inflight = new Map<string, Promise<AggregateResult>>();
const limiter = new TokenBucket(10, 0.5); // burst 10, then 1 request / 2 s per IP

// Fuzzy query expansion is optional: if the module is missing or broken, search the plain string.
let expandP: Promise<ExpandFn | null> | undefined;
function loadExpand(): Promise<ExpandFn | null> {
  expandP ??= import('@/lib/query/expand')
    .then(m => (typeof m.expandQuery === 'function' ? m.expandQuery : null))
    .catch(err => { console.error('[search] query expander unavailable:', err); return null; });
  return expandP;
}

async function understand(q: string, exact: boolean): Promise<ExpandedQuery> {
  if (exact) return plainQuery(q);
  const expand = await loadExpand();
  if (!expand) return plainQuery(q);
  try {
    const eq = expand(q);
    if (!eq || !Array.isArray(eq.variants) || !eq.variants.length || !Array.isArray(eq.tokens)) return plainQuery(q);
    return eq;
  } catch (err) {
    console.error('[search] expandQuery threw:', err);
    return plainQuery(q);
  }
}

/** Fields that depend on what THIS user typed (the cache is shared between spellings of the same query). */
function perRequest(q: string, eq: ExpandedQuery, exact: boolean) {
  const corrected = !exact && eq.corrected && normalizeFa(eq.corrected) !== normalizeFa(q) ? eq.corrected : undefined;
  return { query: q, correctedQuery: corrected, didYouMean: exact ? undefined : eq.didYouMean, exact };
}

// Only trust x-forwarded-for / x-real-ip when TRUST_PROXY=1, i.e. the app sits behind a
// reverse proxy (nginx/Caddy/Cloudflare…) that sets/strips these headers itself. Otherwise
// anyone could rotate the header and bypass the per-IP rate limit.
const TRUST_PROXY = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
function clientIp(req: NextRequest) {
  if (!TRUST_PROXY) return 'local';
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'local';
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().replace(/\s+/g, ' ');
  if (q.length < 2 || q.length > 80) {
    return NextResponse.json({ error: 'عبارت جستجو باید بین ۲ تا ۸۰ حرف باشد.' }, { status: 400 });
  }

  const exact = req.nextUrl.searchParams.get('exact') === '1';
  const eq = await understand(q, exact);
  // keyed on the corrected form, so "samsung a55" and "سامسونگ A55" share one entry; exact searches never share with corrected ones
  const key = (exact ? 'exact:' : '') + cacheKey(eq.corrected || q);
  const hit = cache.get(key);
  if (hit) return NextResponse.json({ ...hit, ...perRequest(q, eq, exact), cached: true }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600', 'X-Cache': 'HIT' } });

  const rl = limiter.take(clientIp(req));
  if (!rl.ok) {
    return NextResponse.json({ error: 'درخواست‌ها زیاد است. چند ثانیه دیگر دوباره امتحان کنید.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }

  let p = inflight.get(key);
  if (!p) {
    p = aggregate(eq, { adapters, perSourceTimeoutMs: 7000, deadlineMs: 9000 }).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  try {
    const result = await p;
    // only cache when at least one source answered, so a transient outage isn't cached for 10 min
    const anyOk = result.sources.some(s => s.status === 'ok');
    if (anyOk) cache.set(key, result);
    return NextResponse.json({ ...result, ...perRequest(q, eq, exact), cached: false }, {
      headers: { 'Cache-Control': anyOk ? 'public, s-maxage=300, stale-while-revalidate=600' : 'no-store', 'X-Cache': 'MISS' },
    });
  } catch {
    return NextResponse.json({ error: 'خطای داخلی. لطفاً دوباره تلاش کنید.' }, { status: 500 });
  }
}
