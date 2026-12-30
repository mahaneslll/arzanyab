// Basalam (باسلام) — marketplace of small sellers. Public, key-less search API (verified live 2026-12-30, HTTP 200 from a US IP):
//   GET https://search.basalam.com/ai-engine/api/v2.0/product/search?q=<query>&from=0&size=<n>
// Prices in the API are RIAL (e.g. 6233900 → shown on basalam.com as ۶۲۳٬۳۹۰ تومان), so we divide by 10.
import { httpGet } from '../http';
import { SourceBlockedError, type Offer, type SourceAdapter } from '../types';

const SITE = 'https://basalam.com';
const API = 'https://search.basalam.com/ai-engine/api/v2.0/product/search';
const NAME = 'باسلام';

const rialToToman = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n / 10) : undefined;
};

export function parseBasalam(json: any): Offer[] {
  const products: any[] = Array.isArray(json?.products) ? json.products : [];
  const out: Offer[] = [];
  for (const p of products) {
    const price = rialToToman(p?.price);
    if (!price || !p?.id || !p?.name) continue;
    const primary = rialToToman(p.primaryPrice);
    const vendor = p.vendor ?? {};
    const slug = vendor.identifier;
    out.push({
      source: 'basalam',
      sourceName: NAME,
      title: String(p.name).trim(),
      price,
      originalPrice: primary && primary > price ? primary : undefined,
      shopName: vendor.name || undefined,
      shopCity: vendor.owner?.city || undefined,
      url: slug ? `${SITE}/${encodeURIComponent(slug)}/product/${p.id}` : `${SITE}/p/${p.id}`,
      image: [p.photo?.MEDIUM, p.photo?.SMALL].find((u: unknown) => typeof u === 'string' && /^https:\/\//i.test(u)) as string | undefined,
      inStock: p.IsAvailable !== false && (typeof p.stock !== 'number' || p.stock > 0),
      productKey: String(p.id),
    });
  }
  return out;
}

export const basalamAdapter: SourceAdapter = {
  id: 'basalam',
  name: NAME,
  homepage: SITE,
  async search(query, { signal, limit }) {
    const u = new URL(API);
    u.searchParams.set('productAds', 'false');
    u.searchParams.set('adsImpressionDisable', 'true');
    u.searchParams.set('q', query);
    u.searchParams.set('from', '0');
    u.searchParams.set('size', String(Math.min(Math.max(limit, 1), 48)));
    const res = await httpGet(u.toString(), {
      signal,
      headers: { origin: SITE, referer: `${SITE}/` },
    });
    if (res.status === 403 || res.status === 429 || res.status === 490 || res.status === 451) {
      throw new SourceBlockedError('basalam', res.status);
    }
    if (!res.ok) throw new Error(`basalam HTTP ${res.status}`);
    let json: unknown;
    try { json = JSON.parse(res.text); } catch {
      throw new SourceBlockedError('basalam', res.status, 'basalam returned non-JSON (likely a bot/captcha page)');
    }
    return parseBasalam(json).slice(0, limit);
  },
};
