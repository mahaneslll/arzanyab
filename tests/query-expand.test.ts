import { describe, it, expect } from 'vitest';
import { expandQuery } from '@/lib/query/expand';
import { latinToFa, faToLatin } from '@/lib/query/layout';
import { damerauLevenshtein, skeleton } from '@/lib/query/fuzzy';
import { normalizeText, TERMS } from '@/lib/query/lexicon';

const c = (q: string) => expandQuery(q).corrected;

describe('normalization', () => {
  it('maps Arabic letters, digits, ZWNJ and latin case', () => {
    expect(normalizeText('يخچال  كيف ٣٢ ۱۲۸')).toBe('یخچال کیف 32 128');
    expect(normalizeText('لپ\u200cتاپ ASUS')).toBe('لپ تاپ asus');
  });
  it('collapses stretched letters and presentation forms', () => {
    expect(normalizeText('سامسوووونگ')).toBe('سامسونگ');
    expect(normalizeText('شیاﺋومی')).toBe('شیائومی');
  });
  it('normalized field is filled', () => {
    expect(expandQuery('  SAMSUNG   A55 ').normalized).toBe('samsung a55');
  });
});

describe('layout maps (ISIRI 9147)', () => {
  it('converts both directions', () => {
    expect(latinToFa("shls,k'")).toBe('سامسونگ');
    expect(latinToFa('do]hg')).toBe('یخچال');
    expect(latinToFa("',ad")).toBe('گوشی');
    expect(faToLatin('سشپسعدل')).toBe('samsung');
    expect(faToLatin('هحاخدث')).toBe('iphone');
  });
});

describe('fuzzy primitives', () => {
  it('damerau-levenshtein with transposition', () => {
    expect(damerauLevenshtein('samsung', 'samsnug', 3)).toBe(1);
    expect(damerauLevenshtein('abc', 'abc', 2)).toBe(0);
    expect(damerauLevenshtein('kitten', 'sitting', 5)).toBe(3);
  });
  it('skeleton folds Persian confusable letters', () => {
    expect(skeleton('صابون')).toBe(skeleton('سابون'));
    expect(skeleton('آیفون')).toBe(skeleton('ایفون'));
    expect(skeleton('ذرت')).toBe(skeleton('زرط'));
  });
});

describe('lexicon', () => {
  it('has 400+ terms', () => {
    expect(TERMS.length).toBeGreaterThanOrEqual(400);
  });
});

describe('expandQuery — brands & models', () => {
  it('samsung a55 (latin)', () => {
    const r = expandQuery('samsung a55');
    expect(r.corrected).toBe('سامسونگ A55');
    expect(r.variants).toContain('samsung a55');
    expect(r.modelCodes).toEqual(['a55']);
    expect(r.didYouMean).toBeUndefined();
  });
  it('سامسونگ آ۵۵', () => {
    const r = expandQuery('سامسونگ آ۵۵');
    expect(r.corrected).toBe('سامسونگ A55');
    expect(r.modelCodes).toEqual(['a55']);
    expect(r.didYouMean).toBeUndefined();
  });
  it('samsong galaxi a 55 → typo fixed', () => {
    const r = expandQuery('samsong galaxi a 55');
    expect(r.corrected).toBe('سامسونگ گلکسی A55');
    expect(r.variants).toContain('samsung galaxy a55');
    expect(r.didYouMean).toBe('سامسونگ گلکسی A55');
  });
  it('سامسوگ a55', () => {
    const r = expandQuery('سامسوگ a55');
    expect(r.corrected).toBe('سامسونگ A55');
    expect(r.didYouMean).toBeDefined();
  });
  it('a-55 / ای ۵۵ / A 55 all become a55', () => {
    expect(expandQuery('galaxy a-55').modelCodes).toEqual(['a55']);
    expect(expandQuery('سامسونگ ای ۵۵').modelCodes).toEqual(['a55']);
    expect(expandQuery('Samsung A 55').modelCodes).toEqual(['a55']);
  });
  it('اس ۲۴ الترا', () => {
    const r = expandQuery('سامسونگ اس ۲۴ الترا');
    expect(r.corrected).toBe('سامسونگ S24 الترا');
    expect(r.modelCodes).toEqual(['s24']);
  });
  it('s24ultra glued', () => {
    const r = expandQuery('s24ultra');
    expect(r.modelCodes).toEqual(['s24']);
    expect(r.corrected).toBe('S24 الترا');
  });
  it('iphone 13 pro max', () => {
    const r = expandQuery('iphone 13 pro max');
    expect(r.corrected).toBe('آیفون 13 پرو مکس');
    expect(r.variants).toContain('iphone 13 pro max');
    expect(r.modelCodes).toEqual(['13']);
    expect(r.didYouMean).toBeUndefined();
  });
  it('iphone13pro glued', () => {
    const r = expandQuery('iphone13pro');
    expect(r.corrected).toBe('آیفون 13 پرو');
    expect(r.modelCodes).toEqual(['13']);
  });
  it('ایفون ۱۳ پرومکس', () => {
    const r = expandQuery('ایفون ۱۳ پرومکس');
    expect(r.corrected).toBe('آیفون 13 پرو مکس');
    expect(r.didYouMean).toBe('آیفون 13 پرو مکس');
  });
  it('stretched سامسوووونگ', () => {
    expect(c('گوشی سامسوووونگ')).toBe('گوشی سامسونگ');
  });
  it('xiaomi spellings', () => {
    expect(c('شیاﺋومی')).toBe('شیائومی');
    expect(c('xiaomi redmi note 13')).toBe('شیائومی ردمی نوت 13');
    expect(c('شیامی')).toBe('شیائومی');
  });
  it('model code with letters prefix like rtx4090 kept', () => {
    expect(expandQuery('rtx 4090').modelCodes).toEqual(['rtx4090']);
  });
});

describe('expandQuery — categories', () => {
  it('laptop asus', () => {
    const r = expandQuery('laptop asus');
    expect(r.corrected).toBe('لپ تاپ ایسوس');
    expect(r.variants).toContain('laptop asus');
  });
  it('لبتاپ ایسوس', () => {
    const r = expandQuery('لبتاپ ایسوس');
    expect(r.corrected).toBe('لپ تاپ ایسوس');
    expect(r.didYouMean).toBe('لپ تاپ ایسوس');
  });
  it('لپتاپ (missing space)', () => {
    expect(c('لپتاپ لنوو')).toBe('لپ تاپ لنوو');
  });
  it('yakhchal (finglish)', () => {
    expect(c('yakhchal')).toBe('یخچال');
  });
  it('یخچالساید (glued)', () => {
    const r = expandQuery('یخچالساید');
    expect(r.corrected).toBe('یخچال ساید بای ساید');
    expect(r.didYouMean).toBeDefined();
  });
  it('یخچالفریزر', () => {
    expect(c('یخچالفریزر اسنوا')).toBe('یخچال فریزر اسنوا');
  });
  it('air fryer / ایرفرایر', () => {
    expect(c('air fryer')).toBe('سرخ کن بدون روغن');
    expect(c('ایرفرایر فیلیپس')).toBe('سرخ کن بدون روغن فیلیپس');
  });
  it('هندزفری شیامی', () => {
    const r = expandQuery('هندزفری شیامی');
    expect(r.corrected).toBe('هندزفری شیائومی');
    expect(r.didYouMean).toBe('هندزفری شیائومی');
  });
  it('ps5 and پلی استیشن ۵', () => {
    expect(c('ps5')).toBe('پلی استیشن 5');
    expect(c('پلی استیشن ۵')).toBe('پلی استیشن 5');
    expect(expandQuery('ps5').variants.some((v) => /ps5/i.test(v))).toBe(true);
  });
  it('washing machine / لباسشویی ال جی', () => {
    expect(c('washing machine lg')).toBe('ماشین لباسشویی ال جی');
    expect(c('لباسشویی ال جی')).toBe('لباسشویی ال جی');
  });
  it('typo in persian category (تلوزیون)', () => {
    expect(c('تلوزیون سونی')).toBe('تلویزیون سونی');
  });
  it('confusable letters (جاروبرغی)', () => {
    expect(c('جاروبرغی بوش')).toBe('جاروبرقی بوش');
  });
  it('capacity units', () => {
    const r = expandQuery('ssd 512gb');
    expect(r.corrected).toBe('اس اس دی 512 گیگ');
    expect(r.modelCodes).toEqual([]);
    expect(c('تلویزیون ۵۵ اینچ')).toBe('تلویزیون 55 اینچ');
  });
  it('gplus and x.vision brands', () => {
    expect(c('tv x.vision')).toBe('تلویزیون ایکس ویژن');
    expect(c('gplus')).toBe('جی پلاس');
  });
});

describe('expandQuery — wrong keyboard layout', () => {
  it("shls,k' → سامسونگ", () => {
    const r = expandQuery("shls,k'");
    expect(r.corrected).toBe('سامسونگ');
    expect(r.didYouMean).toBe('سامسونگ');
  });
  it('do]hg → یخچال', () => {
    expect(c('do]hg')).toBe('یخچال');
  });
  it("',ad shls,k' a55 → گوشی سامسونگ A55", () => {
    expect(c("',ad shls,k' a55")).toBe('گوشی سامسونگ A55');
  });
  it('dowhg (near-miss on layout) → یخچال', () => {
    expect(c('dowhg')).toBe('یخچال');
  });
  it('Persian typed while meaning latin: سشپسعدل → samsung', () => {
    expect(c('سشپسعدل')).toBe('سامسونگ');
    expect(c('هحاخدث 13')).toBe('آیفون 13');
  });
  it('real english words are not layout-converted', () => {
    expect(c('dell')).toBe('دل');
    expect(c('hp')).toBe('اچ پی');
  });
});

describe('expandQuery — robustness', () => {
  it('empty & whitespace', () => {
    const r = expandQuery('');
    expect(r.corrected).toBe('');
    expect(r.variants).toEqual([]);
    expect(r.tokens).toEqual([]);
    expect(expandQuery('   ').corrected).toBe('');
  });
  it('garbage does not crash', () => {
    for (const g of ['!!!@@@###', '؟؟؟', '\u200c\u200c', 'ـــ', '🙂🙂', 'a'.repeat(500), '1234567890', 'x y z']) {
      const r = expandQuery(g);
      expect(Array.isArray(r.variants)).toBe(true);
      expect(r.variants.length).toBeLessThanOrEqual(3);
    }
  });
  it('already-correct Persian unchanged, no didYouMean', () => {
    for (const q of ['گوشی سامسونگ', 'یخچال فریزر', 'لپ تاپ ایسوس', 'هدفون سونی', 'کفش نایکی']) {
      const r = expandQuery(q);
      expect(r.corrected).toBe(q);
      expect(r.didYouMean).toBeUndefined();
      expect(r.variants[0]).toBe(q);
    }
  });
  it('unknown words are kept, not force-corrected', () => {
    expect(c('کفش ورزشی مردانه')).toBe('کفش ورزشی مردانه');
    expect(c('کیف چرم')).toBe('کیف چرم');
    expect(c('گوشی زرافه')).toBe('گوشی زرافه');
  });
  it('tokens carry alts', () => {
    const r = expandQuery('samsung');
    expect(r.tokens[0].canonical).toBe('سامسونگ');
    expect(r.tokens[0].alts).toEqual(expect.arrayContaining(['samsung', 'سامسونگ']));
  });
  it('variants deduped, max 3, corrected first', () => {
    for (const q of ['samsung a55', 'لپ تاپ', 'iphone 15', 'یخچال ساید']) {
      const r = expandQuery(q);
      expect(r.variants[0]).toBe(r.corrected);
      expect(new Set(r.variants).size).toBe(r.variants.length);
      expect(r.variants.length).toBeLessThanOrEqual(3);
    }
  });
  it('performance: 1000 queries < 2s', () => {
    const qs = ['samsong galaxi a 55', 'لبتاپ ایسوس', "shls,k'", 'ایفون ۱۳ پرومکس', 'یخچالساید', 'هندزفری شیامی', 'air fryer philips', 'کیف چرم زنانه'];
    expandQuery('warmup');
    const t = performance.now();
    for (let i = 0; i < 1000; i++) expandQuery(qs[i % qs.length] + (i % 7 ? '' : ' ' + i));
    expect(performance.now() - t).toBeLessThan(2000);
  });
});

describe('round 2 fixes (eval failures)', () => {
  const has = (q: string, s: string) => expect(expandQuery(q).variants.join(' | ')).toContain(s);
  it('finglish bisim / bi sim → بی سیم, hooshmand/hoshmand → هوشمند', () => {
    has('hedfon bisim', 'بی سیم');
    has('hedfon bi sim', 'بی سیم');
    has('saat hooshmand', 'هوشمند');
    has('saat hoshmand', 'هوشمند');
  });
  it('multi-word phrases win over single-word fuzzy: ghahve saz, پلی استیشن typos, هدفون بی سیم', () => {
    expect(c('ghahve saz delonghi')).toBe('قهوه ساز دلونگی');
    expect(c('پلی استشن 5')).toBe('پلی استیشن 5');
    expect(c('پلی‌استیشن 5')).toBe('پلی استیشن 5');
    expect(c('پلےاستیشن 5')).toBe('پلی استیشن 5');
    expect(c('پلی استشن')).toBe('پلی استیشن');
    expect(c('هدفون بی سیم سونی')).toBe('هدفون بی سیم سونی');
  });
  it('fashion brands: zara, lc waikiki, mango; adidas/puma/nike exist', () => {
    expect(c('مانتو zara')).toBe('مانتو زارا');
    expect(c('lc waikiki')).toBe('ال سی وایکیکی');
    expect(c('mango')).toBe('منگو');
    for (const [en, fa] of [['adidas', 'آدیداس'], ['puma', 'پوما'], ['nike', 'نایکی']]) expect(c(en)).toBe(fa);
  });
  it('protected short words are never fuzzed into other words', () => {
    for (const w of ['سیم', 'ساز', 'پلی', 'بی']) expect(c(`کیف ${w}`)).toBe(`کیف ${w}`);
    expect(c('پلی')).toBe('پلی');
    expect(c('ساز')).toBe('ساز');
    expect(c('saz')).not.toBe('سبز');
  });
  it('keeps word order and unknown words in place', () => {
    expect(c('کفش ورزشی نایک')).toBe('کفش ورزشی نایکی');
    const r = expandQuery('nike running shoes');
    expect(r.corrected).toBe('نایکی running کفش');
    expect(r.variants).toContain('nike running shoes');
  });
  it('ISIRI 9147 shifted keys: S→ئ, A→ؤ, B→ZWNJ, V dropped', () => {
    expect(latinToFa('S')).toBe('ئ');
    expect(latinToFa('A')).toBe('ؤ');
    expect(latinToFa('mgdBhsjdak')).toBe('پلی\u200cاستیشن');
    expect(latinToFa('hVl')).toBe('ام');
  });
  it('whole-string layout retry: mgd hsjdak 5, int,k fd sdl', () => {
    expect(c('mgd hsjdak 5')).toBe('پلی استیشن 5');
    expect(c('int,k fd sdl')).toBe('هدفون بی سیم');
    // english stays english
    expect(c('nike running shoes')).toBe('نایکی running کفش');
  });
});
