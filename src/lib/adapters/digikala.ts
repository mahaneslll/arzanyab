import { ProxyAgent, fetch as ufetch, type Dispatcher } from 'undici';
import { DEFAULT_HEADERS, readBodyCapped } from '../http';
import { SourceBlockedError, type Offer, type SourceAdapter } from '../types';

// Digikala public JSON search API:
//   GET https://api.digikala.com/v1/search/?q=<query>&page=1
//   data.products[].default_variant.price.{selling_price, rrp_price} are in RIAL (÷10 → Toman).
// Fronted by "DigiCDN Edge", which first answers 307 to the same URL with a `digicdn_cookie`
// Set-Cookie; a client must replay that cookie. Non-Iranian IPs then get {"status":404} or a 403
// HTML page. We use redirect:'manual' so we can carry the cookie (src/lib/http.ts follows
// redirects automatically and drops Set-Cookie, which loops forever).

const SOURCE = 'digikala' as const;
const NAME = 'دیجی‌کالا';
const WWW = 'https://www.digikala.com';
const API = 'https://api.digikala.com/v1/search/';
const MAX_HOPS = 4;

export interface DkResponse {
  status: number;
  text: string;
  location?: string;
  setCookie?: string[];
}
export type DkFetcher = (url: string, opts: { signal: AbortSignal; headers?: Record<string, string> }) => Promise<DkResponse>;

let dispatcher: Dispatcher | undefined;
if (process.env.SCRAPER_PROXY) dispatcher = new ProxyAgent(process.env.SCRAPER_PROXY);

export const defaultDkFetcher: DkFetcher = async (url, { signal, headers }) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  const onAbort = () => ctrl.abort();
  signal.addEventListener('abort', onAbort);
  try {
    const r = await ufetch(url, {
      headers: { ...DEFAULT_HEADERS, accept: 'application/json, text/plain, */*', origin: WWW, referer: WWW + '/', ...headers },
      redirect: 'manual',
      signal: ctrl.signal,
      dispatcher,
    });
    const setCookie = typeof (r.headers as any).getSetCookie === 'function' ? (r.headers as any).getSetCookie() as string[] : [];
    return { status: r.status, text: await readBodyCapped(r as any), location: r.headers.get('location') ?? undefined, setCookie };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
};

function absUrl(uri: unknown): string | undefined {
  if (typeof uri !== 'string' || !uri) return undefined;
  if (/^https:\/\//.test(uri)) return uri;
  if (/^[a-z][a-z0-9+.-]*:/i.test(uri)) return undefined; // non-https scheme (javascript:, data:, http:)
  let path = uri;
  try { path = decodeURI(uri); } catch { /* keep as is */ }
  return WWW + encodeURI(path.startsWith('/') ? path : '/' + path);
}

const rialToToman = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.round(n / 10) : undefined;
};

export function parseDigikalaSearch(json: any): Offer[] {
  const products: any[] = Array.isArray(json?.data?.products) ? json.data.products : [];
  const out: Offer[] = [];
  for (const p of products) {
    const dv = p?.default_variant;
    if (!dv || Array.isArray(dv)) continue; // out of stock / no seller → no price
    const price = rialToToman(dv.price?.selling_price);
    const url = absUrl(p?.url?.uri);
    const title = (p?.title_fa || p?.title_en || '').trim();
    if (!price || !url || !title) continue;
    const rrp = rialToToman(dv.price?.rrp_price);
    const img = p?.images?.main?.url;
    const image = Array.isArray(img) ? img.find((u: unknown) => typeof u === 'string' && /^https:\/\//.test(u)) : typeof img === 'string' && /^https:\/\//.test(img) ? img : undefined;
    out.push({
      source: SOURCE,
      sourceName: NAME,
      title,
      price,
      ...(rrp && rrp > price ? { originalPrice: rrp } : {}),
      ...(dv.seller?.title ? { shopName: String(dv.seller.title) } : {}),
      url,
      ...(image ? { image } : {}),
      inStock: p?.status ? p.status === 'marketable' : true,
      productKey: p?.id != null ? String(p.id) : undefined,
    });
  }
  return out;
}

export function createDigikalaAdapter(fetcher: DkFetcher = defaultDkFetcher): SourceAdapter {
  return {
    id: SOURCE,
    name: NAME,
    homepage: WWW,
    async search(query, { signal, limit }) {
      const q = query.trim();
      if (!q) return [];
      let url = `${API}?q=${encodeURIComponent(q)}&page=1`;
      const cookies = new Map<string, string>();
      let r: DkResponse | undefined;
      for (let hop = 0; hop <= MAX_HOPS; hop++) {
        const headers: Record<string, string> = {};
        if (cookies.size) headers.cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
        r = await fetcher(url, { signal, headers });
        for (const c of r.setCookie ?? []) {
          const m = /^\s*([^=;\s]+)=([^;]*)/.exec(c);
          if (m) cookies.set(m[1], m[2]);
        }
        if (r.status >= 300 && r.status < 400 && r.location) { url = new URL(r.location, url).toString(); continue; }
        break;
      }
      if (!r || (r.status >= 300 && r.status < 400)) throw new SourceBlockedError(SOURCE, r?.status ?? 0, `digikala redirect loop (HTTP ${r?.status})`);
      if (r.status !== 200) throw new SourceBlockedError(SOURCE, r.status);
      let json: any;
      try { json = JSON.parse(r.text); } catch { throw new SourceBlockedError(SOURCE, r.status, 'digikala returned non-JSON (bot/geo page)'); }
      if (!json?.data) throw new SourceBlockedError(SOURCE, json?.status ?? r.status, 'digikala response without data');
      return parseDigikalaSearch(json).slice(0, limit);
    },
  };
}

export const digikalaAdapter: SourceAdapter = createDigikalaAdapter();
