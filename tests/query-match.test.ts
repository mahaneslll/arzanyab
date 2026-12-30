import { describe, it, expect } from 'vitest';
import { scoreTitle, plainQuery, damerauLevenshtein } from '@/lib/query/match';
import type { ExpandedQuery } from '@/lib/query/types';

// Hand-built ExpandedQuery objects (expand.ts is written by another worker).
const samsungA55: ExpandedQuery = {
  original: 'samsong a55',
  normalized: 'samsong a55',
  corrected: 'سامسونگ گلکسی A55',
  variants: ['سامسونگ گلکسی A55', 'samsung galaxy a55'],
  didYouMean: 'سامسونگ گلکسی A55',
  tokens: [
    { canonical: 'سامسونگ', alts: ['سامسونگ', 'samsung', 'samsong'] },
    { canonical: 'گلکسی', alts: ['گلکسی', 'galaxy', 'گالاکسی'] },
    { canonical: 'a55', alts: ['a55'] },
  ],
  modelCodes: ['a55'],
};

const iphone13: ExpandedQuery = {
  original: 'ایفون 13',
  normalized: 'ایفون 13',
  corrected: 'آیفون 13',
  variants: ['آیفون 13', 'iphone 13'],
  tokens: [
    { canonical: 'آیفون', alts: ['آیفون', 'ایفون', 'iphone'] },
    { canonical: '13', alts: ['13'] },
  ],
  modelCodes: ['13'],
};

const laptop: ExpandedQuery = {
  original: 'لپتاپ ایسوس',
  normalized: 'لپتاپ ایسوس',
  corrected: 'لپ تاپ ایسوس',
  variants: ['لپ تاپ ایسوس'],
  tokens: [
    { canonical: 'لپ تاپ', alts: ['لپ تاپ', 'لپتاپ', 'laptop'] },
    { canonical: 'ایسوس', alts: ['ایسوس', 'asus'] },
  ],
  modelCodes: [],
};

describe('damerauLevenshtein', () => {
  it('counts a transposition as one edit', () => {
    expect(damerauLevenshtein('samsung', 'smasung')).toBe(1);
    expect(damerauLevenshtein('abc', 'abc')).toBe(0);
    expect(damerauLevenshtein('kitten', 'sitting')).toBe(3);
  });
});

describe('scoreTitle: model codes', () => {
  it.each([
    'گوشی موبایل سامسونگ Galaxy A55 5G ظرفیت 256 گیگابایت',
    'گوشی سامسونگ گلکسی a 55',
    'گوشی سامسونگ گلکسی ای ۵۵',
    'گوشی سامسونگ گلکسیA55 دو سیم کارت',
    'Samsung Galaxy A55-5G 128GB',
  ])('matches a55 in %s', title => {
    expect(scoreTitle(samsungA55, title)).toBeGreaterThanOrEqual(0.75);
  });

  it.each([
    'گوشی سامسونگ گلکسی A56 5G',
    'گوشی سامسونگ گلکسی A155',
    'گوشی سامسونگ گلکسی A5 5G',
    'گوشی سامسونگ گلکسی S24',
    'گوشی سامسونگ گلکسی A55s',
  ])('rejects other models: %s', title => {
    expect(scoreTitle(samsungA55, title)).toBe(0);
  });

  it('iphone code 13 does not match 130 or 13 inside 2013', () => {
    expect(scoreTitle(iphone13, 'گوشی اپل iPhone 13 ظرفیت 128')).toBeGreaterThanOrEqual(0.75);
    expect(scoreTitle(iphone13, 'آیفون ۱۳ پرو')).toBeGreaterThanOrEqual(0.75);
    expect(scoreTitle(iphone13, 'ساعت iphone 130 mAh')).toBe(0);
    expect(scoreTitle(iphone13, 'iphone 2013 edition')).toBe(0);
  });
});

describe('scoreTitle: typos and scripts', () => {
  it('matches English titles via alts', () => {
    expect(scoreTitle(samsungA55, 'Samsung Galaxy A55 Dual SIM')).toBe(1);
  });
  it('tolerates a typo in the title (fuzzy, distance 1 for len 4-6, 2 for >=7)', () => {
    expect(scoreTitle(samsungA55, 'گوشی سامسنگ گلکسی A55')).toBe(1);   // سامسنگ vs سامسونگ (1 deletion)
    expect(scoreTitle(samsungA55, 'Samsnug Galaxi A55')).toBe(1);       // transposition + substitution
  });
  it('matches multi-word alt with spaces removed or present', () => {
    expect(scoreTitle(laptop, 'لپ‌تاپ ایسوس VivoBook 15')).toBe(1);
    expect(scoreTitle(laptop, 'لپتاپ 15 اینچی ایسوس')).toBe(1);
    expect(scoreTitle(laptop, 'ASUS Laptop X515')).toBe(1);
  });
  it('weights brand/code above generic words', () => {
    // missing only the generic "گلکسی" → still high
    const s1 = scoreTitle(samsungA55, 'گوشی سامسونگ A55');
    expect(s1).toBeGreaterThanOrEqual(0.75);
    expect(s1).toBeLessThan(1);
    // brand missing (code present) → lower than generic missing
    const s2 = scoreTitle(samsungA55, 'گوشی گلکسی A55');
    expect(s2).toBeLessThan(s1);
  });
  it('short words are not fuzzy-matched', () => {
    const q = plainQuery('کیف پول');
    expect(scoreTitle(q, 'کیف پول چرمی')).toBe(1);
    expect(scoreTitle(q, 'کیک پوک')).toBe(0);
  });
  it('unrelated title scores 0', () => {
    expect(scoreTitle(samsungA55, 'هدفون بلوتوثی شیائومی')).toBe(0);
  });
});

describe('plainQuery', () => {
  it('builds a trivial ExpandedQuery from a string', () => {
    const q = plainQuery('گوشي سامسونگ A55');
    expect(q.original).toBe('گوشي سامسونگ A55');
    expect(q.normalized).toBe('گوشی سامسونگ a55');
    expect(q.variants).toEqual(['گوشي سامسونگ A55']);
    expect(q.modelCodes).toEqual(['a55']);
    expect(q.tokens.map(t => t.canonical)).toEqual(['گوشی', 'سامسونگ', 'a55']);
    expect(q.didYouMean).toBeUndefined();
  });
});

describe('scoreTitle: brand conflicts', () => {
  it('rejects a title of a different brand with the same model code', () => {
    expect(scoreTitle(samsungA55, 'تاچ و ال سی دی اوپو آ 55 4جی | LCD Oppo A55 4G')).toBe(0);
    expect(scoreTitle(samsungA55, 'گوشی شیائومی A55')).toBe(0);
  });
  it('keeps titles without any brand, or mentioning the query brand among others', () => {
    expect(scoreTitle(samsungA55, 'گوشی گلکسی A55')).toBeGreaterThan(0);
    expect(scoreTitle(samsungA55, 'گوشی سامسونگ A55 (مشابه اپل)')).toBeGreaterThan(0.5);
  });
  it('plain (unexpanded) query recognises a misspelt brand', () => {
    const q = plainQuery('samsong a55');
    expect(scoreTitle(q, 'LCD Oppo A55 4G')).toBe(0);
    expect(scoreTitle(q, 'Samsung Galaxy A55')).toBe(1);
  });
  it('reads Persian "آ 55" as a55', () => {
    expect(scoreTitle(samsungA55, 'گوشی سامسونگ گلکسی آ ۵۵')).toBeGreaterThanOrEqual(0.75);
  });
});

describe('matching uses expandQuery token alts (round 2)', async () => {
  const { expandQuery } = await import('@/lib/query/expand');
  it('Persian «شیائومی ردمی نوت 13» matches latin title', () => {
    const eq = expandQuery('شیائومی ردمی نوت 13');
    expect(scoreTitle(eq, 'Xiaomi Redmi Note 13 Dual SIM 256GB Ram 8GB')).toBeGreaterThanOrEqual(0.75);
  });
  it('«سامسونک a55» matches Basalam-style titles, rejects other models', () => {
    const eq = expandQuery('سامسونک a55');
    expect(scoreTitle(eq, 'گوشی موبایل سامسونگ مدل Galaxy A55 5G ظرفیت 256 گیگابایت')).toBeGreaterThanOrEqual(0.75);
    expect(scoreTitle(eq, 'گوشی سامسونگ گلکسی ای 55')).toBeGreaterThanOrEqual(0.75);
    expect(scoreTitle(eq, 'Samsung Galaxy A35')).toBe(0);
  });
  it('«پلی استیشن 5» matches PS5 titles', () => {
    const eq = expandQuery('پلی استشن 5');
    expect(scoreTitle(eq, 'کنسول بازی سونی PlayStation 5 Slim')).toBeGreaterThanOrEqual(0.75);
  });
});
