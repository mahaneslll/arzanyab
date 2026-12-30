import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { digikalaAdapter, createDigikalaAdapter, parseDigikalaSearch, type DkFetcher, type DkResponse } from '@/lib/adapters/digikala';
import { SourceBlockedError } from '@/lib/types';

const FIX = path.resolve(__dirname, '../src/lib/adapters/__fixtures__/digikala');
const fx = (f: string) => readFileSync(path.join(FIX, f), 'utf8');
const opts = () => ({ signal: new AbortController().signal, limit: 20 });
const res = (status: number, text: string, extra: Partial<DkResponse> = {}): DkResponse => ({ status, text, ...extra });

describe('parseDigikalaSearch', () => {
  const offers = parseDigikalaSearch(JSON.parse(fx('search-samsung-a55.json')));

  it('maps marketable products to Toman offers (rial / 10)', () => {
    expect(offers[0]).toMatchObject({
      source: 'digikala',
      sourceName: 'دیجی‌کالا',
      title: expect.stringContaining('Galaxy A55'),
      price: 23_999_000,
      originalPrice: 25_999_000,
      shopName: 'دیجی‌کالا',
      inStock: true,
      productKey: '14527823',
    });
    expect(offers[0].url).toBe('https://www.digikala.com/product/dkp-14527823/' + encodeURI('گوشی-موبایل-سامسونگ-مدل-galaxy-a55') + '/');
    expect(offers[0].image).toMatch(/^https:\/\/dkstatics-public\.digikala\.com\//);
    expect(Number.isInteger(offers[0].price)).toBe(true);
  });

  it('omits originalPrice when there is no discount and keeps third-party seller name', () => {
    expect(offers[1].price).toBe(21_500_000);
    expect(offers[1].originalPrice).toBeUndefined();
    expect(offers[1].shopName).toBe('موبایل آرین');
  });

  it('skips products without a price (out of stock: default_variant = [])', () => {
    expect(offers).toHaveLength(2);
    expect(offers.every(o => o.inStock)).toBe(true);
  });

  it('returns [] for empty / malformed payloads', () => {
    expect(parseDigikalaSearch({ status: 200, data: { products: [] } })).toEqual([]);
    expect(parseDigikalaSearch({})).toEqual([]);
    expect(parseDigikalaSearch(null)).toEqual([]);
  });
});

describe('digikalaAdapter.search', () => {
  it('exposes contract metadata', () => {
    expect(digikalaAdapter).toMatchObject({ id: 'digikala', name: 'دیجی‌کالا', homepage: 'https://www.digikala.com' });
  });

  it('calls the v1 search endpoint with encoded query and respects limit', async () => {
    const urls: string[] = [];
    const fetcher: DkFetcher = async (url) => { urls.push(url); return res(200, fx('search-samsung-a55.json')); };
    const out = await createDigikalaAdapter(fetcher).search('سامسونگ a55', { ...opts(), limit: 1 });
    expect(urls[0]).toBe('https://api.digikala.com/v1/search/?q=' + encodeURIComponent('سامسونگ a55') + '&page=1');
    expect(out).toHaveLength(1);
  });

  it('passes the DigiCDN cookie challenge (307 self-redirect + set-cookie) then parses', async () => {
    const seen: (string | undefined)[] = [];
    const fetcher: DkFetcher = async (url, o) => {
      seen.push(o.headers?.cookie);
      if (!o.headers?.cookie) return res(307, '', { location: url, setCookie: ['digicdn_cookie=abc123; Path=/; Secure'] });
      return res(200, fx('search-samsung-a55.json'));
    };
    const out = await createDigikalaAdapter(fetcher).search('a55', opts());
    expect(seen).toEqual([undefined, 'digicdn_cookie=abc123']);
    expect(out).toHaveLength(2);
  });

  it('throws SourceBlockedError on an endless 307 loop', async () => {
    const fetcher: DkFetcher = async (url) => res(307, '', { location: url, setCookie: ['digicdn_cookie=x; Path=/'] });
    await expect(createDigikalaAdapter(fetcher).search('a55', opts())).rejects.toMatchObject({ source: 'digikala', status: 307 });
  });

  it('throws SourceBlockedError on the geo-block {"status":404} JSON', async () => {
    const fetcher: DkFetcher = async () => res(404, fx('blocked-404.json'));
    const p = createDigikalaAdapter(fetcher).search('a55', opts());
    await expect(p).rejects.toBeInstanceOf(SourceBlockedError);
    await expect(p).rejects.toMatchObject({ status: 404 });
  });

  it('throws SourceBlockedError on the 403 HTML page', async () => {
    const fetcher: DkFetcher = async () => res(403, fx('blocked-403.html'));
    await expect(createDigikalaAdapter(fetcher).search('a55', opts())).rejects.toMatchObject({ source: 'digikala', status: 403 });
  });

  it('throws SourceBlockedError when a 200 response is HTML instead of JSON', async () => {
    const fetcher: DkFetcher = async () => res(200, '<!DOCTYPE html><html></html>');
    await expect(createDigikalaAdapter(fetcher).search('a55', opts())).rejects.toBeInstanceOf(SourceBlockedError);
  });

  it('returns [] for a genuine empty result', async () => {
    const fetcher: DkFetcher = async () => res(200, JSON.stringify({ status: 200, data: { products: [], pager: { total_items: 0 } } }));
    expect(await createDigikalaAdapter(fetcher).search('zzzz', opts())).toEqual([]);
  });

  it('returns [] for blank query without fetching', async () => {
    let called = false;
    const fetcher: DkFetcher = async () => { called = true; return res(200, '{}'); };
    expect(await createDigikalaAdapter(fetcher).search('   ', opts())).toEqual([]);
    expect(called).toBe(false);
  });
});
