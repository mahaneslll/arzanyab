import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SourceBlockedError } from '../src/lib/types';

const FIX = path.resolve(__dirname, '../src/lib/adapters/__fixtures__/torob');
const fx = (f: string) => readFileSync(path.join(FIX, f), 'utf8');

const { httpGet } = vi.hoisted(() => ({ httpGet: vi.fn() }));
vi.mock('../src/lib/http', () => ({ httpGet }));

const { torobAdapter, parseTorobSearch, parseTorobSellers, TOROB_SEARCH_URL } = await import('../src/lib/adapters/torob');

const opts = () => ({ signal: new AbortController().signal, limit: 10 });
const ok = (text: string) => ({ status: 200, ok: true, text, headers: new Headers({ 'content-type': 'application/json' }) });

beforeEach(() => { httpGet.mockReset(); });

describe('parseTorobSearch', () => {
  it('maps real search cards to Offers (price already Toman, absolute torob url)', () => {
    const offers = parseTorobSearch(JSON.parse(fx('search-iphone.json')));
    expect(offers).toHaveLength(5);
    const o = offers[0];
    expect(o.source).toBe('torob');
    expect(o.sourceName).toBe('ترب');
    expect(o.title).toBe('گوشی اپل دو سیم (استوک) iPhone 13 Pro | حافظه 256 گیگابایت');
    expect(o.price).toBe(113000000);
    expect(o.url.startsWith('https://torob.com/p/57ea65ae-0798-4cd0-96a7-38d8af180345/')).toBe(true);
    expect(o.productKey).toBe('57ea65ae-0798-4cd0-96a7-38d8af180345');
    expect(o.inStock).toBe(true);
    expect(o.image).toBeUndefined(); // image_url null in this capture
  });

  it('price equals the digits in price_text (guards against Rial/Toman confusion)', () => {
    for (const f of ['search-iphone.json', 'search-samsung.json']) {
      const raw = JSON.parse(fx(f));
      for (const card of raw.results) {
        const digits = parseInt(String(card.price_text).replace(/[۰-۹]/g, (d: string) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\D/g, ''), 10);
        expect(card.price).toBe(digits);
      }
    }
  });

  it('keeps image and skips ad flag cards only when they have no price', () => {
    const offers = parseTorobSearch(JSON.parse(fx('search-samsung.json')));
    expect(offers.map(o => o.price)).toEqual([138490000, 364000000]);
    expect(offers[0].image).toBe('https://image.torob.com/base/images/7G/gG/7GgGzx2zuAc5C7eF.webp');
  });

  it('drops cards with price 0 / empty (no price = unavailable) and tolerates junk', () => {
    const offers = parseTorobSearch({ results: [
      { random_key: 'a', name1: 'x', price: 0, price_text: 'ناموجود', web_client_absolute_url: '/p/a/x/' },
      { random_key: 'b', name1: 'y', price: '', web_client_absolute_url: '/p/b/y/' },
      { random_key: 'c', name1: 'z', price: '250000', web_client_absolute_url: '/p/c/z/' },
      null,
    ] });
    expect(offers.map(o => o.productKey)).toEqual(['c']);
    expect(offers[0].price).toBe(250000);
    expect(parseTorobSearch({})).toEqual([]);
  });
});

describe('live capture (2026-12-30, HTTP 200 from sandbox)', () => {
  it('parses every priced card, price matches price_text, and de-duplicates ad + organic copies', () => {
    const raw = JSON.parse(fx('search-live-headphones.json'));
    const offers = parseTorobSearch(raw);
    const keys = offers.map(o => o.productKey);
    expect(new Set(keys).size).toBe(keys.length);
    const uniquePriced = new Set(raw.results.filter((c: any) => c.price > 0).map((c: any) => c.random_key));
    expect(offers).toHaveLength(uniquePriced.size);
    for (const o of offers) {
      expect(o.price).toBeGreaterThan(0);
      expect(o.url).toMatch(/^https:\/\/torob\.com\/p\//);
    }
  });
});

describe('parseTorobSellers', () => {
  it('returns cheapest available seller with name, city, rating', () => {
    const s = parseTorobSellers(JSON.parse(fx('sellers-iphone13pro.json')));
    expect(s).toEqual({ shopName: 'باوان موبایل', shopCity: 'مهاباد', shopRating: 5, price: 113000000 });
  });
  it('skips unavailable / zero-price rows', () => {
    const s = parseTorobSellers({ results: [
      { availability: false, shop_name: 'A', price: 100 },
      { availability: true, shop_name: 'B', price: 0 },
      { availability: true, shop_name: 'C', shop_name2: 'تهران', price: 300, shop_score: 4.2 },
      { availability: true, shop_name: 'D', price: 200 },
    ] });
    expect(s?.shopName).toBe('D');
    expect(parseTorobSellers({ results: [] })).toBeUndefined();
  });
});

describe('torobAdapter.search', () => {
  it('has contract fields', () => {
    expect(torobAdapter.id).toBe('torob');
    expect(torobAdapter.homepage).toBe('https://torob.com');
  });

  it('calls the v4 search API and enriches top results with cheapest shop', async () => {
    httpGet.mockImplementation(async (url: string) => {
      if (url.includes('/base-product/search/')) return ok(fx('search-iphone.json'));
      if (url.includes('prk=57ea65ae-0798-4cd0-96a7-38d8af180345')) return ok(fx('sellers-iphone13pro.json'));
      return { status: 500, ok: false, text: 'err', headers: new Headers() };
    });
    const offers = await torobAdapter.search('آیفون 13', opts());
    const first = httpGet.mock.calls[0][0] as string;
    expect(first.startsWith(TOROB_SEARCH_URL)).toBe(true);
    expect(new URL(first).searchParams.get('q')).toBe('آیفون 13');
    expect(offers).toHaveLength(5);
    expect(offers[0].shopName).toBe('باوان موبایل');
    expect(offers[0].shopCity).toBe('مهاباد');
    expect(offers[0].shopRating).toBe(5);
    // a failed sellers call must not drop the offer
    expect(offers[1].shopName).toBeUndefined();
    expect(offers[1].price).toBe(76300000);
  });

  it('respects limit', async () => {
    httpGet.mockImplementation(async (url: string) =>
      url.includes('/search/') ? ok(fx('search-iphone.json')) : ok('{"results":[]}'));
    const offers = await torobAdapter.search('iphone', { ...opts(), limit: 2 });
    expect(offers).toHaveLength(2);
  });

  it('throws SourceBlockedError on the HTTP 490 bot page', async () => {
    httpGet.mockResolvedValue({ status: 490, ok: false, text: fx('bot-page-490.html'), headers: new Headers({ 'content-type': 'text/html' }) });
    await expect(torobAdapter.search('iphone', opts())).rejects.toBeInstanceOf(SourceBlockedError);
    await expect(torobAdapter.search('iphone', opts())).rejects.toMatchObject({ status: 490, source: 'torob' });
  });

  it('throws SourceBlockedError when a 200 response is HTML instead of JSON', async () => {
    httpGet.mockResolvedValue({ status: 200, ok: true, text: fx('bot-page-490.html'), headers: new Headers({ 'content-type': 'text/html' }) });
    await expect(torobAdapter.search('iphone', opts())).rejects.toBeInstanceOf(SourceBlockedError);
  });

  it('throws SourceBlockedError on 403/429', async () => {
    httpGet.mockResolvedValue({ status: 429, ok: false, text: '', headers: new Headers() });
    await expect(torobAdapter.search('iphone', opts())).rejects.toMatchObject({ status: 429 });
  });
});
