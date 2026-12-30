import { describe, it, expect } from 'vitest';
import { aggregate, normalizeFa, relevance, tokenize } from '@/lib/aggregate';
import { TtlLru } from '@/lib/cache';
import { SourceBlockedError, type Offer, type SourceAdapter, type SourceId } from '@/lib/types';

function offer(p: Partial<Offer> & { price: number }): Offer {
  return { source: 'torob', sourceName: 'ترب', title: 'گوشی موبایل سامسونگ Galaxy A55', url: `https://x.ir/${p.price}`, inStock: true, ...p };
}
function adapter(id: SourceId, impl: (q: string, signal: AbortSignal) => Promise<Offer[]>): SourceAdapter {
  return { id, name: id, homepage: `https://${id}.ir`, search: (q, o) => impl(q, o.signal) };
}
const never = (signal: AbortSignal) => new Promise<Offer[]>((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted'))));

describe('normalizeFa', () => {
  it('unifies Arabic yeh/kaf, ZWNJ, Persian digits and case', () => {
    expect(normalizeFa('كيف‌پول ۱۲۸GB')).toBe('کیف پول 128gb');
    expect(normalizeFa('آيفون ١٥')).toBe('آیفون 15');
  });
  it('tokenize drops empty and punctuation', () => {
    expect(tokenize('  سامسونگ,  A55 - ۲۵۶ ')).toEqual(['سامسونگ', 'a55', '256']);
  });
  it('relevance is fraction of query tokens present', () => {
    expect(relevance('سامسونگ a55', 'گوشی سامسونگ Galaxy A55 دو سیم')).toBe(1);
    expect(relevance('سامسونگ a55', 'قاب گوشی شیائومی')).toBe(0);
  });
});

describe('aggregate', () => {
  it('sorts offers by price ascending and picks cheapest', async () => {
    const r = await aggregate('سامسونگ A55', {
      adapters: [
        adapter('torob', async () => [offer({ price: 300 }), offer({ price: 100 })]),
        adapter('digikala', async () => [offer({ source: 'digikala', sourceName: 'دیجی‌کالا', price: 200 })]),
      ],
    });
    expect(r.offers.map(o => o.price)).toEqual([100, 200, 300]);
    expect(r.cheapest?.price).toBe(100);
    expect(r.sources.find(s => s.id === 'torob')).toMatchObject({ status: 'ok', count: 2 });
  });

  it('prefers in-stock offer as cheapest', async () => {
    const r = await aggregate('سامسونگ A55', {
      adapters: [adapter('torob', async () => [offer({ price: 50, inStock: false }), offer({ price: 60 }), offer({ price: 70 })])],
    });
    expect(r.cheapest?.price).toBe(60);
    expect(r.offers[r.offers.length - 1].inStock).toBe(false); // out-of-stock after in-stock
  });

  it('dedups same source+url keeping the lowest price', async () => {
    const r = await aggregate('سامسونگ A55', {
      adapters: [adapter('torob', async () => [
        offer({ price: 120, url: 'https://torob.com/p/1?utm_source=x' }),
        offer({ price: 110, url: 'https://torob.com/p/1' }),
        offer({ price: 110, url: 'https://torob.com/p/2' }),
      ])],
    });
    expect(r.offers).toHaveLength(2);
    expect(r.offers.find(o => o.url.includes('/p/1'))?.price).toBe(110);
  });

  it('marks a hanging source as timeout without failing others', async () => {
    const t0 = Date.now();
    const r = await aggregate('سامسونگ A55', {
      perSourceTimeoutMs: 50, deadlineMs: 1000,
      adapters: [adapter('torob', async () => [offer({ price: 100 })]), adapter('emalls', (_q, s) => never(s))],
    });
    expect(Date.now() - t0).toBeLessThan(800);
    expect(r.sources.find(s => s.id === 'emalls')?.status).toBe('timeout');
    expect(r.offers).toHaveLength(1);
  });

  it('marks SourceBlockedError as blocked and other errors as error', async () => {
    const r = await aggregate('سامسونگ A55', {
      adapters: [
        adapter('snappshop', async () => { throw new SourceBlockedError('snappshop', 403); }),
        adapter('basalam', async () => { throw new Error('boom'); }),
      ],
    });
    expect(r.sources.find(s => s.id === 'snappshop')?.status).toBe('blocked');
    expect(r.sources.find(s => s.id === 'basalam')).toMatchObject({ status: 'error', count: 0 });
    expect(r.offers).toEqual([]);
    expect(r.cheapest).toBeNull();
  });

  it('filters irrelevant titles, price<=0 and accessory outliers', async () => {
    const r = await aggregate('گوشی سامسونگ A55', {
      adapters: [adapter('torob', async () => [
        offer({ price: 20_000_000 }),
        offer({ price: 21_000_000, url: 'https://x.ir/b' }),
        offer({ price: 22_000_000, url: 'https://x.ir/c' }),
        offer({ price: 0, url: 'https://x.ir/zero' }),
        offer({ price: 15_000_000, title: 'هدفون بلوتوثی شیائومی', url: 'https://x.ir/irrelevant' }),
        offer({ price: 150_000, title: 'قاب گوشی سامسونگ A55 سیلیکونی', url: 'https://x.ir/case' }),
      ])],
    });
    const urls = r.offers.map(o => o.url);
    expect(urls).not.toContain('https://x.ir/zero');
    expect(urls).not.toContain('https://x.ir/irrelevant');
    expect(urls).not.toContain('https://x.ir/case');
    expect(r.offers).toHaveLength(3);
  });

  it('matches query with Arabic chars against Persian titles', async () => {
    const r = await aggregate('گوشي سامسونگ', {
      adapters: [adapter('torob', async () => [offer({ price: 100, title: 'گوشی\u200cموبایل سامسونگ' })])],
    });
    expect(r.offers).toHaveLength(1);
  });

  it('ranks best stores by price, rating, stock and offer count', async () => {
    const r = await aggregate('سامسونگ A55', {
      adapters: [adapter('torob', async () => [
        offer({ price: 100, shopName: 'فروشگاه الف', shopRating: 4.8, url: 'https://x.ir/1' }),
        offer({ price: 105, shopName: 'فروشگاه الف', shopRating: 4.8, url: 'https://x.ir/2' }),
        offer({ price: 99, shopName: 'فروشگاه ب', shopRating: 2, inStock: false, url: 'https://x.ir/3' }),
      ])],
    });
    expect(r.bestStores[0].name).toBe('فروشگاه الف');
    expect(r.bestStores[0]).toMatchObject({ shopName: 'فروشگاه الف', source: 'torob', url: 'https://x.ir/1', offerCount: 2, minPrice: 100, inStock: true });
  });
});

describe('TtlLru', () => {
  it('expires and evicts least recently used', () => {
    let now = 0;
    const c = new TtlLru<number>(2, 1000, () => now);
    c.set('a', 1); c.set('b', 2); c.get('a'); c.set('c', 3);
    expect(c.get('b')).toBeUndefined();
    expect(c.get('a')).toBe(1);
    now = 2000;
    expect(c.get('a')).toBeUndefined();
  });
});

import { TokenBucket } from '@/lib/ratelimit';
describe('TokenBucket', () => {
  it('allows a burst then refills over time', () => {
    let now = 0;
    const b = new TokenBucket(2, 1, () => now);
    expect(b.take('ip').ok).toBe(true);
    expect(b.take('ip').ok).toBe(true);
    const denied = b.take('ip');
    expect(denied.ok).toBe(false);
    expect(denied.retryAfterSec).toBeGreaterThan(0);
    expect(b.take('other').ok).toBe(true);
    now = 1000;
    expect(b.take('ip').ok).toBe(true);
  });
});

describe('accessory filter', () => {
  const mk = (title: string, price: number) => offer({ title, price, url: `https://x.ir/${encodeURIComponent(title)}` });
  it('drops accessories even when they outnumber the product', async () => {
    const r = await aggregate('گوشی سامسونگ A55', {
      adapters: [adapter('basalam', async () => [
        mk('کیف کلاسوری گوشی موبایل سامسونگ A55', 495_000),
        mk('قاب گوشی سامسونگ A55 سیلیکونی', 525_000),
        mk('كاور گوشی سامسونگ a55', 697_000),
        mk('گلس محافظ صفحه گوشی سامسونگ A55', 150_000),
        mk('شارژر 25 وات سامسونگ مناسب گوشی A55', 1_750_000),
        mk('گوشی موبایل سامسونگ مدل Galaxy A55 5G ظرفیت 256 گیگابایت', 21_000_000),
      ])],
    });
    expect(r.offers.map(o => o.price)).toEqual([21_000_000]);
  });
  it('keeps accessories when the user is searching for one', async () => {
    const r = await aggregate('قاب سامسونگ A55', {
      adapters: [adapter('basalam', async () => [mk('قاب گوشی سامسونگ A55 سیلیکونی', 525_000), mk('قاب شفاف سامسونگ A55', 400_000)])],
    });
    expect(r.offers).toHaveLength(2);
  });
});

describe('model-code tokens', () => {
  it('requires alphanumeric model codes like a55 to match', () => {
    expect(relevance('گوشی سامسونگ A55', 'گوشی طرح سامسونگ S26 Ultra')).toBe(0);
    expect(relevance('گوشی سامسونگ A55', 'گوشی سامسونگ A56 5G')).toBe(0);
    expect(relevance('گوشی سامسونگ A55', 'گوشی سامسونگ Galaxy A 55')).toBe(1);
  });
});

describe('bestStores aggregators', () => {
  it('does not rank an aggregator (torob/emalls) as a store when the shop is unknown', async () => {
    const r = await aggregate('سامسونگ A55', {
      adapters: [adapter('torob', async () => [offer({ price: 90, url: 'https://x.ir/a' }), offer({ price: 100, shopName: 'شاپ', url: 'https://x.ir/b' })])],
    });
    expect(r.bestStores.map(s => s.name)).toEqual(['شاپ']);
    expect(r.cheapest?.price).toBe(90);
  });
});

// ---------- fuzzy query (ExpandedQuery) ----------
import type { ExpandedQuery } from '@/lib/query/types';
const eqA55: ExpandedQuery = {
  original: 'samsong a55', normalized: 'samsong a55', corrected: 'سامسونگ گلکسی A55',
  variants: ['سامسونگ گلکسی A55', 'samsung galaxy a55'], didYouMean: 'سامسونگ گلکسی A55',
  tokens: [
    { canonical: 'سامسونگ', alts: ['سامسونگ', 'samsung', 'samsong'] },
    { canonical: 'گلکسی', alts: ['گلکسی', 'galaxy'] },
    { canonical: 'a55', alts: ['a55'] },
  ],
  modelCodes: ['a55'],
};

describe('aggregate with ExpandedQuery', () => {
  it('sends the first variant, and the second only when the first returns < 5 offers', async () => {
    const calls: Record<string, string[]> = { torob: [], digikala: [] };
    const many = (q: string) => Array.from({ length: 5 }, (_, i) => offer({ price: 1000 + i, url: `https://t.ir/${encodeURIComponent(q)}/${i}` }));
    const r = await aggregate(eqA55, {
      adapters: [
        adapter('torob', async q => { calls.torob.push(q); return many(q); }),
        adapter('digikala', async q => {
          calls.digikala.push(q);
          return q === 'samsung galaxy a55'
            ? [offer({ source: 'digikala', sourceName: 'dk', price: 900, title: 'Samsung Galaxy A55 5G', url: 'https://dk.ir/en' })]
            : [offer({ source: 'digikala', sourceName: 'dk', price: 950, url: 'https://dk.ir/fa' })];
        }),
      ],
    });
    expect(calls.torob).toEqual(['سامسونگ گلکسی A55']);
    expect(calls.digikala).toEqual(['سامسونگ گلکسی A55', 'samsung galaxy a55']);
    expect(r.sources.find(s => s.id === 'digikala')).toMatchObject({ status: 'ok', count: 2 });
    expect(r.offers.some(o => o.url === 'https://dk.ir/en')).toBe(true);
    expect(r.queryVariants).toEqual(eqA55.variants);
    expect(r.correctedQuery).toBe('سامسونگ گلکسی A55');
    expect(r.didYouMean).toBe('سامسونگ گلکسی A55');
    expect(r.query).toBe('samsong a55');
  });

  it('dedups the same url returned by both variants', async () => {
    const r = await aggregate(eqA55, {
      adapters: [adapter('torob', async () => [offer({ price: 100, url: 'https://t.ir/same' })])],
    });
    expect(r.offers).toHaveLength(1);
    expect(r.sources[0].count).toBe(2); // raw offers from both variant calls
  });

  it('keeps first-variant results when the second variant fails or times out', async () => {
    const r = await aggregate(eqA55, {
      perSourceTimeoutMs: 80, deadlineMs: 1000,
      adapters: [
        adapter('torob', async q => { if (q === eqA55.variants[1]) throw new Error('boom'); return [offer({ price: 100 })]; }),
        adapter('emalls', (q, s) => q === eqA55.variants[1] ? never(s) : Promise.resolve([offer({ source: 'emalls', price: 200 })])),
      ],
    });
    expect(r.sources.map(s => s.status)).toEqual(['ok', 'ok']);
    expect(r.offers.map(o => o.price)).toEqual([100, 200]);
  });

  it('does not try the second variant when the first is blocked', async () => {
    const calls: string[] = [];
    const r = await aggregate(eqA55, {
      adapters: [adapter('snappshop', async q => { calls.push(q); throw new SourceBlockedError('snappshop', 403); })],
    });
    expect(calls).toHaveLength(1);
    expect(r.sources[0].status).toBe('blocked');
  });

  it('filters by scoreTitle (typos/cross-script pass, other models fail)', async () => {
    const r = await aggregate(eqA55, {
      adapters: [adapter('torob', async () => [
        offer({ price: 100, title: 'Samsung Galaxy A55 5G', url: 'https://x.ir/1' }),
        offer({ price: 110, title: 'گوشی سامسنگ گلکسی ای ۵۵', url: 'https://x.ir/2' }),
        offer({ price: 90, title: 'گوشی سامسونگ گلکسی A56', url: 'https://x.ir/3' }),
        offer({ price: 95, title: 'گوشی سامسونگ گلکسی A155', url: 'https://x.ir/4' }),
      ])],
    });
    expect(r.offers.map(o => o.url).sort()).toEqual(['https://x.ir/1', 'https://x.ir/2']);
  });

  it('cheapest is the cheapest high-confidence (score >= 0.75) offer when one exists', async () => {
    const r = await aggregate(eqA55, {
      adapters: [adapter('torob', async () => [
        // only brand+code, generic "گلکسی" missing and brand fuzzy → medium score
        offer({ price: 80, title: 'گوشی گلکسی A55 طرح اصلی', url: 'https://x.ir/low' }),
        offer({ price: 100, title: 'Samsung Galaxy A55', url: 'https://x.ir/high' }),
      ])],
      minRelevance: 0.4,
    });
    expect(r.offers.map(o => o.price)).toEqual([80, 100]);
    expect(r.cheapest?.url).toBe('https://x.ir/high');
  });

  it('falls back to the overall first offer when no offer is high-confidence', async () => {
    const r = await aggregate(eqA55, {
      adapters: [adapter('torob', async () => [offer({ price: 80, title: 'گوشی گلکسی A55', url: 'https://x.ir/low' })])],
      minRelevance: 0.4,
    });
    expect(r.cheapest?.url).toBe('https://x.ir/low');
  });

  it('string queries stay backward compatible (single variant, no correction)', async () => {
    const calls: string[] = [];
    const r = await aggregate('سامسونگ A55', { adapters: [adapter('torob', async q => { calls.push(q); return [offer({ price: 1 })]; })] });
    expect(calls).toEqual(['سامسونگ A55']);
    expect(r.queryVariants).toEqual(['سامسونگ A55']);
    expect(r.correctedQuery).toBeUndefined();
    expect(r.didYouMean).toBeUndefined();
  });

  it('accessory filter respects a corrected accessory query', async () => {
    const eqCase: ExpandedQuery = { ...eqA55, original: 'ghab a55', normalized: 'ghab a55', corrected: 'قاب A55', variants: ['قاب A55'],
      tokens: [{ canonical: 'قاب', alts: ['قاب', 'ghab'] }, { canonical: 'a55', alts: ['a55'] }] };
    const r = await aggregate(eqCase, { adapters: [adapter('basalam', async () => [offer({ price: 500, title: 'قاب گوشی سامسونگ A55' })])] });
    expect(r.offers).toHaveLength(1);
  });
});

describe('accessory filter (more words seen live on basalam)', () => {
  it.each(['گارد شفاف سامسونگ A55', 'هندزفری تایپ سی سامسونگ اصلی A55', 'کلگی فست شارژ 25وات سامسونگ A55', 'فلت شارژ سامسونگ A55', 'Samsung A55 silicone guard'])(
    'drops %s for a phone query', async title => {
      const r = await aggregate('گوشی سامسونگ A55', { adapters: [adapter('basalam', async () => [offer({ price: 500_000, title })])] });
      expect(r.offers).toHaveLength(0);
    });
});

describe('accessory words that are not accessories elsewhere', () => {
  it('keeps a touch-screen laptop and an LCD monitor', async () => {
    const r = await aggregate('لپ تاپ لنوو', { adapters: [adapter('torob', async () => [offer({ price: 30_000_000, title: 'لپ تاپ لنوو تاچ 14 اینچ' })])] });
    expect(r.offers).toHaveLength(1);
    const m = await aggregate('مانیتور ال جی', { adapters: [adapter('torob', async () => [offer({ price: 8_000_000, title: 'مانیتور ال جی LCD 24 اینچ' })])] });
    expect(m.offers).toHaveLength(1);
  });
});

describe('variant fallback counts useful offers (round 2)', () => {
  it('tries the second variant when the first returns only accessories', async () => {
    const { expandQuery } = await import('@/lib/query/expand');
    const eq = expandQuery('xiaomi redmi note 13');
    const calls: string[] = [];
    const cases = Array.from({ length: 10 }, (_, i) => offer({ price: 300 + i, title: `قاب گوشی شیائومی ردمی نوت 13 طرح ${i}`, url: `https://b.ir/c${i}` }));
    const r = await aggregate(eq, {
      adapters: [adapter('basalam', async q => {
        calls.push(q);
        return q === eq.variants[0] ? cases : [offer({ price: 9_000_000, title: 'Xiaomi Redmi Note 13 4G 256GB', url: 'https://b.ir/phone' })];
      })],
    });
    expect(calls).toEqual(eq.variants.slice(0, 2));
    expect(r.offers.map(o => o.url)).toEqual(['https://b.ir/phone']);
  });
});

describe('accessory words (round 2, seen live on Basalam)', () => {
  it('battery / disc drive / LCD listings are accessories unless asked for', async () => {
    const { isUnwantedAccessory } = await import('@/lib/aggregate');
    expect(isUnwantedAccessory('شیائومی ردمی نوت 13', 'باتری شیائومی ردمی نوت 13 4 جی BATTERY')).toBe(true);
    expect(isUnwantedAccessory('پلی استیشن 5 اسلیم', 'درایو دیسک برای PS5 Slim Digital')).toBe(true);
    expect(isUnwantedAccessory('تاچ ال سی دی ردمی نوت 13', 'تاچ و ال سی دی شیائومی ردمی نوت 13')).toBe(false);
  });
});
