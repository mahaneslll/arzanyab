import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

vi.mock('@/lib/http', async (orig) => {
  const real: any = await orig();
  return { ...real, httpGet: vi.fn() };
});

import { httpGet } from '@/lib/http';
import { basalamAdapter, parseBasalam } from '@/lib/adapters/basalam';
import { SourceBlockedError } from '@/lib/types';

const fx = (f: string) => readFileSync(path.join(__dirname, '../src/lib/adapters/__fixtures__/basalam', f), 'utf8');
const opts = () => ({ signal: new AbortController().signal, limit: 20 });

describe('basalam parser (live fixture)', () => {
  const offers = parseBasalam(JSON.parse(fx('search-asal.json')));

  it('parses every product', () => {
    expect(offers).toHaveLength(8);
  });

  it('converts Rial to Toman and maps shop, city, url, image', () => {
    const o = offers[0];
    expect(o).toMatchObject({
      source: 'basalam',
      sourceName: 'باسلام',
      price: 623390,          // 6233900 Rial, verified on product page as ۶۲۳٬۳۹۰ تومان
      originalPrice: 733400,  // primaryPrice 7334000 Rial
      shopName: 'عسل بالچی 🐝 زنبورستان نمونه| ارسال رایگان و فوری',
      shopCity: 'اردبیل',
      url: 'https://basalam.com/honeybalchi/product/4984581',
      inStock: true,
      productKey: '4984581',
    });
    expect(o.title).toContain('عسل کوهستان بالچی');
    expect(o.image).toMatch(/^https:\/\/statics\.basalam\.com\/.+\.jpg$/);
  });

  it('omits originalPrice when there is no discount', () => {
    const o = offers.find(x => x.productKey && x.price === 1872000)!;
    expect(o).toBeDefined();
    expect(o.originalPrice).toBeUndefined();
  });

  it('all prices are positive integers', () => {
    for (const o of offers) expect(Number.isInteger(o.price) && o.price > 0).toBe(true);
  });

  it('empty result -> []', () => {
    expect(parseBasalam(JSON.parse(fx('search-empty.json')))).toEqual([]);
  });

  it('marks unavailable / zero stock as out of stock and skips priceless items', () => {
    const r = parseBasalam({ products: [
      { id: 1, name: 'a', price: 100000, IsAvailable: false, stock: 5, vendor: { identifier: 'v' } },
      { id: 2, name: 'b', price: 100000, IsAvailable: true, stock: 0, vendor: { identifier: 'v' } },
      { id: 3, name: 'c', price: 0, IsAvailable: true, stock: 3, vendor: { identifier: 'v' } },
    ] });
    expect(r.map(o => o.inStock)).toEqual([false, false]);
  });
});

describe('basalam adapter (mocked http)', () => {
  beforeEach(() => vi.mocked(httpGet).mockReset());

  it('calls the public search endpoint and respects limit', async () => {
    vi.mocked(httpGet).mockResolvedValue({ status: 200, ok: true, text: fx('search-asal.json'), headers: new Headers() } as any);
    const r = await basalamAdapter.search('عسل', { ...opts(), limit: 3 });
    expect(r).toHaveLength(3);
    const url = vi.mocked(httpGet).mock.calls[0][0];
    expect(url).toContain('https://search.basalam.com/ai-engine/api/v2.0/product/search');
    expect(new URL(url).searchParams.get('q')).toBe('عسل');
  });

  it('throws SourceBlockedError on 403/429/490', async () => {
    for (const status of [403, 429, 490]) {
      vi.mocked(httpGet).mockResolvedValue({ status, ok: false, text: '<html>blocked</html>', headers: new Headers() } as any);
      await expect(basalamAdapter.search('عسل', opts())).rejects.toBeInstanceOf(SourceBlockedError);
    }
  });

  it('throws SourceBlockedError when a 200 is HTML instead of JSON', async () => {
    vi.mocked(httpGet).mockResolvedValue({ status: 200, ok: true, text: '<!DOCTYPE html><html>captcha</html>', headers: new Headers() } as any);
    await expect(basalamAdapter.search('عسل', opts())).rejects.toBeInstanceOf(SourceBlockedError);
  });
});
