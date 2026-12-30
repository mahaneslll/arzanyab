import { ProxyAgent, fetch as ufetch, type Dispatcher } from 'undici';

// Iranian shops often geo-block / bot-block non-Iranian IPs. Deploy on an Iranian server
// or set SCRAPER_PROXY (http://user:pass@host:port) to an Iranian egress proxy.
let dispatcher: Dispatcher | undefined;
const proxy = process.env.SCRAPER_PROXY;
if (proxy) dispatcher = new ProxyAgent(proxy);

export const DEFAULT_HEADERS: Record<string, string> = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'accept-language': 'fa-IR,fa;q=0.9,en;q=0.8',
  accept: 'application/json, text/html;q=0.9, */*;q=0.8',
};

/** Max upstream body size (bytes). A hostile/broken upstream must not OOM the instance. */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;

/** Read a response body as text, aborting once it exceeds `maxBytes`. */
export async function readBodyCapped(res: { body: AsyncIterable<Uint8Array> | null; text(): Promise<string> }, maxBytes = MAX_BODY_BYTES): Promise<string> {
  if (!res.body) return res.text();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of res.body) {
    total += chunk.byteLength;
    if (total > maxBytes) throw new Error(`upstream response too large (> ${maxBytes} bytes)`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function httpGet(url: string, opts: { signal?: AbortSignal; headers?: Record<string, string>; timeoutMs?: number } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
  opts.signal?.addEventListener('abort', () => ctrl.abort());
  try {
    const res = await ufetch(url, { headers: { ...DEFAULT_HEADERS, ...opts.headers }, signal: ctrl.signal, dispatcher, redirect: 'follow' });
    const text = await readBodyCapped(res as any);
    return { status: res.status, ok: res.ok, text, headers: res.headers };
  } finally { clearTimeout(t); }
}

export async function httpPostJson(url: string, body: unknown, opts: { signal?: AbortSignal; headers?: Record<string, string>; timeoutMs?: number } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
  opts.signal?.addEventListener('abort', () => ctrl.abort());
  try {
    const res = await ufetch(url, { method: 'POST', body: JSON.stringify(body), headers: { ...DEFAULT_HEADERS, 'content-type': 'application/json', ...opts.headers }, signal: ctrl.signal, dispatcher });
    const text = await readBodyCapped(res as any);
    return { status: res.status, ok: res.ok, text, headers: res.headers };
  } finally { clearTimeout(t); }
}

// Persian/Arabic digits -> ASCII, strip separators; returns integer or NaN
export function parseFaNumber(s: string): number {
  const map: Record<string, string> = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' };
  const ascii = s.replace(/[۰-۹٠-٩]/g, d => map[d]).replace(/[^0-9]/g, '');
  return ascii ? parseInt(ascii, 10) : NaN;
}
