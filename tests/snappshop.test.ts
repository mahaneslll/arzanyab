import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

vi.mock('@/lib/http', async (orig) => {
  const real: any = await orig();
  return { ...real, httpGet: vi.fn(), httpPostJson: vi.fn() };
});

import { httpGet, httpPostJson } from '@/lib/http';
import { snappshopAdapter, parseSnappshop, _resetSnappshopToken } from '@/lib/adapters/snappshop';
import { SourceBlockedError } from '@/lib/types';

const fx = (f: string) => readFileSync(path.join(__dirname, '../src/lib/adapters/__fixtures__/snappshop', f), 'utf8');
const opts = () => ({ signal: new AbortController().signal, limit: 20 });
const res = (status: number, text: string) => ({ status, ok: status < 400, text, headers: new Headers() } as any);

describe('snappshop parser (third-party fixture)', () => {
  const offers = parseSnappshop(JSON.parse(fx('search-headphone.json')));

  it('parses plp items', () => {
    expect(offers.length).toBeGreaterThanOrEqual(3);
  });

  it('uses discounted_price as price (Toman) and price as originalPrice', () => {
    expect(offers[0]).toMatchObject({
      source: 'snappshop',
      sourceName: 'اسنپ‌شاپ',
      title: 'هدفون بلوتوثی کیو سی وای مدل T13X',
      price: 2830000,
      originalPrice: 3200000,
      url: 'https://snappshop.ir/product/snp-1471506485',
      image: 'https://cdn.snappshop.ir/products/92/3f/9b8558ce-a0a3-4ea0-bfdc-4c0b7a0b923f.jpg',
      inStock: true,
      productKey: '1471506485',
    });
  });

  it('no discount -> price only', () => {
    const o = offers.find(x => x.productKey === '1279369556')!;
    expect(o.price).toBe(1280000);
    expect(o.originalPrice).toBeUndefined();
  });

  it('returns [] when no plp section', () => {
    expect(parseSnappshop({ status: true, data: { structure: [] } })).toEqual([]);
    expect(parseSnappshop({})).toEqual([]);
  });
});

describe('snappshop adapter (mocked http)', () => {
  beforeEach(() => { vi.mocked(httpGet).mockReset(); vi.mocked(httpPostJson).mockReset(); _resetSnappshopToken(); });

  it('gets a guest token then POSTs search/v1 with bearer', async () => {
    vi.mocked(httpGet).mockResolvedValue(res(200, JSON.stringify({ status: true, data: { token: 'TKN' } })));
    vi.mocked(httpPostJson).mockResolvedValue(res(200, fx('search-headphone.json')));
    const r = await snappshopAdapter.search('هدفون', { ...opts(), limit: 2 });
    expect(r).toHaveLength(2);
    expect(vi.mocked(httpGet).mock.calls[0][0]).toContain('https://apix.snappshop.ir/guest/v2/token');
    const [url, body, o] = vi.mocked(httpPostJson).mock.calls[0] as any;
    expect(url).toContain('https://apix.snappshop.ir/search/v1');
    expect(body).toMatchObject({ query: 'هدفون' });
    expect(o.headers.authorization).toBe('Bearer TKN');
  });

  it('throws SourceBlockedError on the live 403 page (token step)', async () => {
    vi.mocked(httpGet).mockResolvedValue(res(403, fx('blocked-403.html')));
    await expect(snappshopAdapter.search('هدفون', opts())).rejects.toBeInstanceOf(SourceBlockedError);
  });

  it('throws SourceBlockedError on 403 from search', async () => {
    vi.mocked(httpGet).mockResolvedValue(res(200, JSON.stringify({ data: { token: 'T2' } })));
    vi.mocked(httpPostJson).mockResolvedValue(res(403, fx('blocked-403.html')));
    await expect(snappshopAdapter.search('هدفون', opts())).rejects.toBeInstanceOf(SourceBlockedError);
  });
});
