import { SourceBlockedError, type Offer, type SourceAdapter, type SourceId } from './types';
import { normalizeFa, tokenize, scoreTitle, plainQuery } from './query/match';
import type { ExpandedQuery } from './query/types';

export type SourceStatus = 'ok' | 'blocked' | 'error' | 'timeout';
export interface SourceReport { id: SourceId; name: string; status: SourceStatus; count: number; ms: number; message?: string }
export interface StoreRank {
  /** display name (= shopName); kept with shopName/source/url for the UI's BestStore type */
  name: string; shopName: string; source: SourceId; url: string; minPrice: number; offerCount: number; inStock: boolean;
  rating?: number; sources: SourceId[]; bestOffer: Offer; score: number;
}
export interface AggregateResult {
  query: string; offers: Offer[]; cheapest: Offer | null; bestStores: StoreRank[];
  sources: SourceReport[]; tookMs: number;
  /** what the shops were searched for, when it differs from what the user typed */
  correctedQuery?: string;
  /** "did you mean ..." suggestion from the query expander (shown to the user) */
  didYouMean?: string;
  /** queries that were (or could be) sent to the shops, corrected form first */
  queryVariants: string[];
}
export interface AggregateOptions {
  adapters: SourceAdapter[];
  perSourceTimeoutMs?: number; // default 7000
  deadlineMs?: number;         // overall budget, default 9000
  limitPerSource?: number;     // default 30
  minRelevance?: number;       // scoreTitle threshold, default 0.5
  highConfidence?: number;     // scoreTitle needed to be picked as `cheapest`, default 0.75
  fallbackBelow?: number;      // try the 2nd variant for a source when the 1st returned fewer offers, default 5
}

// ---------- Persian text normalization (lives in query/match.ts; re-exported for backward compatibility) ----------
export { normalizeFa, tokenize };

/** Fraction (0..1) of query tokens found in the title; 0 if an alphanumeric model code is missing. Matching is substring-based on the
 *  normalized title (also with spaces removed, so "a 55" matches "a55"). */
export function relevance(query: string, title: string): number {
  const q = tokenize(query);
  if (!q.length) return 0;
  const t = normalizeFa(title);
  const compact = t.replace(/ /g, '');
  const has = (tok: string) => t.includes(tok) || compact.includes(tok);
  // model codes (letters+digits, e.g. a55, s24, rtx4060) are mandatory: a different model is a different product
  if (q.some(tok => /\p{L}/u.test(tok) && /\d/.test(tok) && !has(tok))) return 0;
  return q.filter(has).length / q.length;
}

// ---------- accessory detection ----------
/** Words that mark an accessory listing. Matched as whole tokens on normalized text. */
export const ACCESSORY_WORDS = [
  'قاب', 'کاور', 'کیف', 'گلس', 'محافظ', 'شارژر', 'کابل', 'هولدر', 'پایه', 'برچسب', 'اسکین', 'لوازم', 'جانبی',
  'بند', 'استرپ', 'پاوربانک', 'آداپتور', 'کیس', 'لنز', 'جاکلیدی',
  'گارد', 'هندزفری', 'کلگی', 'قطعات', 'فلت', 'استیکر', 'باتری', 'درایو',
  'case', 'cover', 'glass', 'protector', 'charger', 'cable', 'holder', 'strap', 'skin', 'adapter', 'guard', 'handsfree', 'battery',
];
const ACCESSORY_SET = new Set(ACCESSORY_WORDS.map(normalizeFa));

/** True when the title is an accessory listing and the query is not itself asking for an accessory. */
export function isUnwantedAccessory(query: string, title: string): boolean {
  if (tokenize(query).some(t => ACCESSORY_SET.has(t))) return false;
  return tokenize(title).some(t => ACCESSORY_SET.has(t));
}

// ---------- helpers ----------
function canonicalUrl(u: string): string {
  try {
    const url = new URL(u);
    url.hash = '';
    for (const k of [...url.searchParams.keys()]) if (/^utm_|^(ref|fbclid|gclid)$/i.test(k)) url.searchParams.delete(k);
    return url.toString().replace(/\/$/, '');
  } catch { return u.trim(); }
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const byStockThenPrice = (a: Offer, b: Offer) => Number(b.inStock) - Number(a.inStock) || a.price - b.price;

class TimeoutError extends Error {}

async function runSource(a: SourceAdapter, query: string, timeoutMs: number, limit: number) {
  const ctrl = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => {
    timer = setTimeout(() => { timedOut = true; rej(new TimeoutError()); ctrl.abort(); }, Math.max(0, timeoutMs));
  });
  try {
    return await Promise.race([a.search(query, { signal: ctrl.signal, limit }), timeout]);
  } catch (err) {
    // the adapter may reject with an AbortError a tick before our timeout promise settles
    throw timedOut ? new TimeoutError() : err;
  } finally { clearTimeout(timer); }
}

/** Run one source: first variant always; second variant only when the first returned < fallbackBelow *useful* offers
 *  (relevant to the query and not an accessory; e.g. Basalam answers «شیائومی ردمی نوت 13» with 30 phone cases),
 *  inside the same per-source time budget. A failure of the first variant fails the source; a failure of the
 *  second keeps the first variant's offers (noted in `message`). */
async function runSourceVariants(a: SourceAdapter, variants: string[], budget: number, limit: number, fallbackBelow: number,
  useful: (o: Offer) => boolean = () => true) {
  const s = Date.now();
  const first = await runSource(a, variants[0], budget, limit);
  const offers: Offer[] = Array.isArray(first) ? [...first] : [];
  let message: string | undefined;
  const left = budget - (Date.now() - s);
  if (variants.length > 1 && offers.filter(useful).length < fallbackBelow && left > 50) {
    try {
      const second = await runSource(a, variants[1], left, limit);
      if (Array.isArray(second)) offers.push(...second);
    } catch (err) {
      message = `variant 2 ${err instanceof TimeoutError ? 'timed out' : 'failed'}`;
    }
  }
  return { offers, message };
}

/**
 * Query every adapter in parallel and merge the results.
 *
 * `query` is either a raw string (searched as-is; backward compatible) or an ExpandedQuery from query/expand.ts:
 * each source gets eq.variants[0], and eq.variants[1] only if the first returned < 5 offers (same time budget).
 *
 * Filtering (kept deliberately simple):
 *  1. drop offers with non-finite / <=0 price or empty url;
 *  2. drop offers whose scoreTitle(eq, title) < minRelevance (typo/cross-script tolerant, model codes mandatory);
 *  3. accessories: drop titles containing an accessory word (قاب، کاور، گلس، شارژر…) unless the query has one;
 *  4. outliers: with >=3 offers left, drop those priced below 25% of the median — these are almost always
 *     accessories (cases, chargers, screen protectors) that happen to mention the product name.
 * Dedup: same source + canonical URL (utm/hash stripped) → keep the lowest price.
 * Sort: in-stock first, then price ascending. `cheapest` = first offer with score ≥ highConfidence, else the first offer.
 */
export async function aggregate(query: string | ExpandedQuery, opts: AggregateOptions): Promise<AggregateResult> {
  const t0 = Date.now();
  const eq = typeof query === 'string' ? plainQuery(query) : query;
  const variants = [...new Set((eq.variants?.length ? eq.variants : [eq.corrected || eq.original]).map(v => v.trim()).filter(Boolean))];
  if (!variants.length) variants.push(eq.original);
  const perSource = opts.perSourceTimeoutMs ?? 7000;
  const deadline = opts.deadlineMs ?? 9000;
  const limit = opts.limitPerSource ?? 30;
  const minRel = opts.minRelevance ?? 0.5;
  const highConf = opts.highConfidence ?? 0.75;
  const fallbackBelow = opts.fallbackBelow ?? 5;
  const budget = Math.min(perSource, deadline);
  const accQuery = [eq.original, eq.corrected, ...eq.tokens.map(t => t.canonical)].join(' ');
  const isUseful = (o: Offer) => !!o && scoreTitle(eq, o.title ?? '') >= minRel && !isUnwantedAccessory(accQuery, o.title ?? '');

  const settled = await Promise.allSettled(opts.adapters.map(async a => {
    const s = Date.now();
    try { return { ...(await runSourceVariants(a, variants, budget, limit, fallbackBelow, isUseful)), ms: Date.now() - s }; }
    catch (err) { throw Object.assign(new Error('source failed'), { cause: err, ms: Date.now() - s }); }
  }));

  const sources: SourceReport[] = [];
  let all: Offer[] = [];
  settled.forEach((r, i) => {
    const a = opts.adapters[i];
    if (r.status === 'fulfilled') {
      const offers = r.value.offers;
      const rep: SourceReport = { id: a.id, name: a.name, status: 'ok', count: offers.length, ms: r.value.ms };
      if (r.value.message) rep.message = r.value.message;
      sources.push(rep);
      all.push(...offers);
    } else {
      const e = r.reason as { cause?: unknown; ms?: number };
      const cause = e.cause;
      const status: SourceStatus = cause instanceof TimeoutError ? 'timeout'
        : cause instanceof SourceBlockedError ? 'blocked' : 'error';
      // generic client-facing message; upstream detail stays server-side
      if (status !== 'timeout') console.error(`[aggregate] ${a.id} ${status}:`, cause instanceof Error ? cause.message : cause);
      const message = status === 'timeout' ? 'timed out' : status === 'blocked' ? 'source blocked the request' : 'source error';
      sources.push({ id: a.id, name: a.name, status, count: 0, ms: e.ms ?? 0, message });
    }
  });

  // 1. sanity: valid price + https-only offer URL; drop non-https images
  const isHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\//i.test(u);
  all = all.filter(o => o && Number.isFinite(o.price) && o.price > 0 && isHttps(o.url))
    .map(o => (o.image && !isHttps(o.image) ? { ...o, image: undefined } : o));
  // 2. relevance (fuzzy, weighted; see query/match.ts)
  const score = new Map<Offer, number>();
  for (const o of all) score.set(o, scoreTitle(eq, o.title ?? ''));
  all = all.filter(o => (score.get(o) ?? 0) >= minRel);
  // 3. accessories (the user may have typed the accessory word in finglish, so look at the corrected form too)
  all = all.filter(o => !isUnwantedAccessory(accQuery, o.title ?? ''));
  // 4. cheap outliers (accessories)
  if (all.length >= 3) {
    const floor = median(all.map(o => o.price)) * 0.25;
    all = all.filter(o => o.price >= floor);
  }
  // dedup
  const seen = new Map<string, Offer>();
  for (const o of all) {
    const k = `${o.source}|${canonicalUrl(o.url)}`;
    const prev = seen.get(k);
    if (!prev || o.price < prev.price || (o.price === prev.price && o.inStock && !prev.inStock)) seen.set(k, o);
  }
  const offers = [...seen.values()].sort(byStockThenPrice);
  const cheapest = offers.find(o => (score.get(o) ?? 0) >= highConf) ?? offers[0] ?? null;

  const result: AggregateResult = {
    query: eq.original, offers, cheapest,
    bestStores: rankStores(offers),
    sources,
    tookMs: Date.now() - t0,
    queryVariants: variants,
  };
  if (eq.corrected && normalizeFa(eq.corrected) !== normalizeFa(eq.original)) result.correctedQuery = eq.corrected;
  if (eq.didYouMean) result.didYouMean = eq.didYouMean;
  return result;
}

const AGGREGATORS = new Set<SourceId>(['torob', 'emalls']);

/**
 * Store score (0..1): 0.5 × price (cheapest overall / store's min) + 0.2 × rating/5 (unknown = 0.6)
 *                   + 0.2 × has stock + 0.1 × min(offers,3)/3.
 */
export function rankStores(offers: Offer[], top = 5): StoreRank[] {
  if (!offers.length) return [];
  const groups = new Map<string, Offer[]>();
  for (const o of offers) {
    // aggregators list many shops; without a shop name the real store is unknown, so skip it
    if (!o.shopName?.trim() && AGGREGATORS.has(o.source)) continue;
    const name = (o.shopName?.trim() || o.sourceName).trim();
    const key = normalizeFa(name);
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(o);
  }
  if (!groups.size) return [];
  const globalMin = Math.min(...[...groups.values()].flat().map(o => o.price));
  const ranks: StoreRank[] = [...groups.values()].map(list => {
    const inStockList = list.filter(o => o.inStock);
    const pool = inStockList.length ? inStockList : list;
    const best = pool.reduce((a, b) => (b.price < a.price ? b : a));
    const ratings = list.map(o => o.shopRating).filter((r): r is number => typeof r === 'number' && r >= 0);
    const rating = ratings.length ? Math.max(...ratings) : undefined;
    const score = 0.5 * (globalMin / best.price) + 0.2 * (rating !== undefined ? Math.min(rating, 5) / 5 : 0.6)
      + 0.2 * (inStockList.length ? 1 : 0) + 0.1 * (Math.min(list.length, 3) / 3);
    const name = best.shopName?.trim() || best.sourceName;
    return {
      name, shopName: name, source: best.source, url: best.url, minPrice: best.price, offerCount: list.length,
      inStock: inStockList.length > 0, rating, sources: [...new Set(list.map(o => o.source))], bestOffer: best,
      score: Math.round(score * 1000) / 1000,
    };
  });
  return ranks.sort((a, b) => b.score - a.score || a.minPrice - b.minPrice).slice(0, top);
}

/** Cache key: normalized query (route.ts passes eq.corrected, so 'samsung a55' and 'سامسونگ A55' share an entry). */
export const cacheKey = (q: string) => normalizeFa(q);
