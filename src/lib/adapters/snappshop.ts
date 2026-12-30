// SnappShop (اسنپ‌شاپ). Undocumented JSON API used by the site's own web app (shape from open-source
// sepehr071/snappshop-mcp, recorded Nov 2026):
//   1) GET  https://apix.snappshop.ir/guest/v2/token?lat=..&lng=..  -> { data: { token } }  (guest JWT, valid for weeks)
//   2) POST https://apix.snappshop.ir/search/v1?lat=..&lng=..  body {render:4, query}  Authorization: Bearer <token>
//      -> data.structure[] where section_type === 'plp' holds items[].
// Prices are already TOMAN (per that project: "prices in Toman, as the site shows them").
// apix.snappshop.ir and snappshop.ir answer non-Iranian IPs with HTTP 403 ("دسترسی محدود") — use SCRAPER_PROXY.
import { httpGet, httpPostJson } from '../http';
import { SourceBlockedError, type Offer, type SourceAdapter } from '../types';

const SITE = 'https://snappshop.ir';
const API = 'https://apix.snappshop.ir';
const NAME = 'اسنپ‌شاپ';
const LOC = 'lat=35.77331&lng=51.418591'; // Tehran, as the web app sends

const BLOCK = new Set([401, 403, 429, 451, 490]);

let cachedToken: { token: string; at: number } | undefined;
let tokenInflight: Promise<string> | undefined;
const TOKEN_TTL = 6 * 60 * 60 * 1000;

function baseHeaders(): Record<string, string> {
  return {
    origin: SITE,
    referer: `${SITE}/`,
    accept: '*/*',
    's-device': 'DESKTOP',
    's-device-source': 'shop',
    's-area-ids': '29,197',
    'x-origin': SITE,
  };
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : undefined);

export function parseSnappshop(json: any): Offer[] {
  const sections: any[] = json?.data?.structure ?? [];
  const plp = Array.isArray(sections) ? sections.find(s => s?.section_type === 'plp') : undefined;
  const items: any[] = plp?.items ?? [];
  const out: Offer[] = [];
  for (const i of items) {
    const p = i?.price ?? {};
    const list = num(p.price);
    const price = num(p.discounted_price) ?? list;
    if (!price || !i?.title || !i?.href) continue;
    const href = String(i.href);
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) && !/^https:\/\//i.test(href)) continue; // https-only offer URLs
    const m = href.match(/\/product\/(?:snp-)?(\d+)/);
    out.push({
      source: 'snappshop',
      sourceName: NAME,
      title: String(i.title).trim(),
      price,
      originalPrice: list && list > price ? list : undefined,
      url: href.startsWith('http') ? href : `${SITE}${href.startsWith('/') ? '' : '/'}${href}`,
      image: typeof i.image?.src === 'string' && /^https:\/\//i.test(i.image.src) ? i.image.src : undefined,
      // Search cards carry no stock flag; the site lists purchasable items in search by default.
      inStock: i.is_available !== false,
      productKey: m ? m[1] : (i.id ? String(i.id) : undefined),
    });
  }
  return out;
}

async function guestToken(signal: AbortSignal): Promise<string> {
  if (cachedToken && Date.now() - cachedToken.at < TOKEN_TTL) return cachedToken.token;
  // dedup concurrent cold-start token fetches
  tokenInflight ??= fetchGuestToken(signal).finally(() => { tokenInflight = undefined; });
  return tokenInflight;
}

async function fetchGuestToken(signal: AbortSignal): Promise<string> {
  const res = await httpGet(`${API}/guest/v2/token?${LOC}`, { signal, headers: baseHeaders() });
  if (BLOCK.has(res.status)) throw new SourceBlockedError('snappshop', res.status);
  if (!res.ok) throw new Error(`snappshop token HTTP ${res.status}`);
  let token: string | undefined;
  try { token = JSON.parse(res.text)?.data?.token; } catch { /* html */ }
  if (!token) throw new SourceBlockedError('snappshop', res.status, 'snappshop sent no guest token (non-JSON response)');
  cachedToken = { token, at: Date.now() };
  return token;
}

export const snappshopAdapter: SourceAdapter = {
  id: 'snappshop',
  name: NAME,
  homepage: SITE,
  async search(query, { signal, limit }) {
    const doSearch = async () => {
      const token = await guestToken(signal);
      return httpPostJson(`${API}/search/v1?${LOC}`, { render: 4, query }, {
        signal,
        headers: { ...baseHeaders(), authorization: `Bearer ${token}` },
      });
    };
    let res = await doSearch();
    if (res.status === 401) { cachedToken = undefined; res = await doSearch(); } // stale token: refresh + retry once
    if (BLOCK.has(res.status)) throw new SourceBlockedError('snappshop', res.status);
    if (!res.ok) throw new Error(`snappshop HTTP ${res.status}`);
    let json: unknown;
    try { json = JSON.parse(res.text); } catch {
      throw new SourceBlockedError('snappshop', res.status, 'snappshop returned non-JSON');
    }
    return parseSnappshop(json).slice(0, limit);
  },
};

/** test helper */
export function _resetSnappshopToken() { cachedToken = undefined; tokenInflight = undefined; }
