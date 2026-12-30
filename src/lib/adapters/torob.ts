// Torob (ترب) — Iran's largest price aggregator.
// Uses the undocumented JSON API that torob.com's own Next.js client calls:
//   GET https://api.torob.com/v4/base-product/search/?q=..&page=0&size=24&sort=&source=next_desktop
//     -> { results: [{ random_key, name1, name2, price, price_text, shop_text, image_url,
//                      web_client_absolute_url, stock_status, is_adv, ... }], count, next, ... }
//   GET https://api.torob.com/v4/base-product/sellers/?prk=<random_key>&list_type=products_info
//     -> { results: [{ shop_name, shop_name2 (city), shop_score (0..5), price, availability, ... }], count }
// `price` is already TOMAN (verified: 113000000 <-> "از ۱۱۳٫۰۰۰٫۰۰۰ تومان"); 0 / "" means no price.
// Non-Iranian / bot traffic gets an ArCaptcha HTML page with HTTP 490.
import { httpGet } from '../http';
import { SourceBlockedError, type Offer, type SourceAdapter } from '../types';

export const TOROB_SEARCH_URL = 'https://api.torob.com/v4/base-product/search/';
export const TOROB_SELLERS_URL = 'https://api.torob.com/v4/base-product/sellers/';
const WEB = 'https://torob.com';
const NAME = 'ترب';
/** How many top results get a second call to learn their cheapest shop. */
const ENRICH_TOP = 4;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function toInt(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : NaN;
  if (typeof v === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(v)) return Math.round(Number(v));
  return NaN;
}

function absUrl(u: unknown, base: string): string | undefined {
  if (typeof u !== 'string' || !u) return undefined;
  try { const url = new URL(u, base); return url.protocol === 'https:' ? url.toString() : undefined; } catch { return undefined; }
}

export function parseTorobSearch(raw: unknown): Offer[] {
  const results = isObj(raw) && Array.isArray(raw.results) ? raw.results : [];
  const out: Offer[] = [];
  const seen = new Set<string>(); // the same product often appears twice (paid ad + organic)
  for (const c of results) {
    if (!isObj(c)) continue;
    const price = toInt(c.price);
    if (!(price > 0)) continue;
    const key = typeof c.random_key === 'string' ? c.random_key : undefined;
    const url = absUrl(c.web_client_absolute_url, WEB) ?? (key ? `${WEB}/p/${key}/` : undefined);
    const title = [c.name1, c.name2].find(s => typeof s === 'string' && s.trim()) as string | undefined;
    if (!url || !title) continue;
    if (key) { if (seen.has(key)) continue; seen.add(key); }
    out.push({
      source: 'torob',
      sourceName: NAME,
      title: title.trim(),
      price,
      url,
      image: absUrl(c.image_url, 'https://image.torob.com'),
      // stock_status: '' = normal listing, 'کارکرده' = used (still purchasable);
      // anything signalling unavailable means out of stock.
      inStock: !/ناموجود|اتمام|out.?of.?stock/i.test(typeof c.stock_status === 'string' ? c.stock_status : ''),
      productKey: key,
    });
  }
  return out;
}

export interface TorobCheapestShop { shopName: string; shopCity?: string; shopRating?: number; price: number }

export function parseTorobSellers(raw: unknown): TorobCheapestShop | undefined {
  const rows = isObj(raw) && Array.isArray(raw.results) ? raw.results : [];
  let best: TorobCheapestShop | undefined;
  for (const r of rows) {
    if (!isObj(r) || r.availability === false) continue;
    const price = toInt(r.price);
    const shopName = typeof r.shop_name === 'string' ? r.shop_name.trim() : '';
    if (!(price > 0) || !shopName) continue;
    if (best && best.price <= price) continue;
    const score = typeof r.shop_score === 'number' ? r.shop_score : NaN;
    best = {
      shopName,
      shopCity: typeof r.shop_name2 === 'string' && r.shop_name2.trim() ? r.shop_name2.trim() : undefined,
      shopRating: score > 0 && score <= 5 ? score : undefined,
      price,
    };
  }
  return best;
}

async function getJson(url: string, signal: AbortSignal, timeoutMs?: number): Promise<unknown> {
  const res = await httpGet(url, { signal, timeoutMs, headers: { referer: `${WEB}/`, origin: WEB } });
  const ctype = res.headers?.get?.('content-type') ?? '';
  const looksHtml = /^\s*</.test(res.text) || ctype.includes('text/html');
  if (res.status === 490 || res.status === 403 || res.status === 429 || looksHtml) {
    throw new SourceBlockedError('torob', res.status, `torob blocked request (HTTP ${res.status}${looksHtml ? ', HTML bot page' : ''})`);
  }
  if (!res.ok) throw new Error(`torob HTTP ${res.status}`);
  try { return JSON.parse(res.text); } catch { throw new SourceBlockedError('torob', res.status, 'torob returned non-JSON'); }
}

export const torobAdapter: SourceAdapter = {
  id: 'torob',
  name: NAME,
  homepage: WEB,
  async search(query, { signal, limit }) {
    const u = new URL(TOROB_SEARCH_URL);
    u.searchParams.set('q', query);
    u.searchParams.set('page', '0');
    u.searchParams.set('size', String(Math.min(Math.max(limit, 1), 24)));
    u.searchParams.set('sort', 'popularity');
    u.searchParams.set('source', 'next_desktop');
    const offers = parseTorobSearch(await getJson(u.toString(), signal)).slice(0, limit);

    // Best effort: learn the cheapest shop for the top results. Failures never drop an offer.
    await Promise.all(offers.slice(0, ENRICH_TOP).map(async (o) => {
      if (!o.productKey) return;
      try {
        const s = new URL(TOROB_SELLERS_URL);
        s.searchParams.set('prk', o.productKey);
        s.searchParams.set('list_type', 'products_info');
        const shop = parseTorobSellers(await getJson(s.toString(), signal, 5000));
        if (shop) {
          o.shopName = shop.shopName;
          o.shopCity = shop.shopCity;
          o.shopRating = shop.shopRating;
        }
      } catch { /* keep the card without a shop name */ }
    }));
    return offers;
  },
};
