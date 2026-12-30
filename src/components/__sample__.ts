// Sample response for `?demo=1` so the UI can be developed and screenshotted offline.
// Prices are illustrative, not live data.
import type { Offer } from '@/lib/types';
import type { SearchResponse } from './api-types';

const offers: Offer[] = [
  { source: 'torob', sourceName: 'ترب', title: 'گوشی موبایل سامسونگ Galaxy A55 5G ظرفیت ۲۵۶ گیگابایت رم ۸ گیگابایت', price: 31_450_000, originalPrice: 33_900_000, shopName: 'موبایل آرتین', shopCity: 'تهران', shopRating: 4.6, url: 'https://torob.com/', inStock: true, productKey: 'a55-256' },
  { source: 'digikala', sourceName: 'دیجی‌کالا', title: 'گوشی موبایل سامسونگ مدل Galaxy A55 5G دو سیم کارت ظرفیت ۲۵۶ گیگابایت', price: 32_199_000, originalPrice: 34_500_000, shopName: 'دیجی‌کالا', shopRating: 4.4, url: 'https://www.digikala.com/', inStock: true, productKey: 'dkp-1' },
  { source: 'emalls', sourceName: 'ایمالز', title: 'سامسونگ A55 حافظه ۲۵۶ رم ۸ - ویتنام', price: 31_890_000, shopName: 'همراه شاپ', shopCity: 'مشهد', shopRating: 4.1, url: 'https://emalls.ir/', inStock: true },
  { source: 'torob', sourceName: 'ترب', title: 'Samsung Galaxy A55 5G 256GB 8GB RAM', price: 31_700_000, shopName: 'تکنولایف', shopCity: 'تهران', shopRating: 4.5, url: 'https://torob.com/', inStock: true },
  { source: 'basalam', sourceName: 'باسلام', title: 'گوشی سامسونگ A55 پک اصلی ۲۵۶ گیگ', price: 32_600_000, shopName: 'غرفه دیجی‌تک', shopCity: 'اصفهان', shopRating: 4.8, url: 'https://basalam.com/', inStock: true },
  { source: 'emalls', sourceName: 'ایمالز', title: 'گوشی سامسونگ Galaxy A55 ظرفیت ۱۲۸ گیگابایت', price: 27_950_000, shopName: 'کاج موبایل', shopCity: 'تهران', shopRating: 3.9, url: 'https://emalls.ir/', inStock: false },
  { source: 'digikala', sourceName: 'دیجی‌کالا', title: 'قاب محافظ سیلیکونی مناسب Galaxy A55', price: 189_000, shopName: 'لوازم جانبی پارسا', shopRating: 4.2, url: 'https://www.digikala.com/', inStock: true },
  { source: 'torob', sourceName: 'ترب', title: 'گوشی سامسونگ Galaxy A55 5G ۲۵۶ گیگ - رجیستر شده', price: 33_250_000, shopName: 'موبایل سیب', shopCity: 'شیراز', url: 'https://torob.com/', inStock: true },
];

export const SAMPLE_RESPONSE: SearchResponse = {
  query: 'گوشی سامسونگ A55',
  offers,
  cheapest: offers[0],
  bestStores: [
    { shopName: 'موبایل آرتین', source: 'torob', minPrice: 31_450_000, rating: 4.6, offerCount: 3, url: 'https://torob.com/' },
    { shopName: 'تکنولایف', source: 'torob', minPrice: 31_700_000, rating: 4.5, offerCount: 2, url: 'https://torob.com/' },
    { shopName: 'همراه شاپ', source: 'emalls', minPrice: 31_890_000, rating: 4.1, offerCount: 1, url: 'https://emalls.ir/' },
    { shopName: 'دیجی‌کالا', source: 'digikala', minPrice: 32_199_000, rating: 4.4, offerCount: 4, url: 'https://www.digikala.com/' },
  ],
  sources: [
    { id: 'torob', name: 'ترب', status: 'ok', count: 12, ms: 840 },
    { id: 'digikala', name: 'دیجی‌کالا', status: 'ok', count: 9, ms: 1210 },
    { id: 'emalls', name: 'ایمالز', status: 'ok', count: 6, ms: 990 },
    { id: 'basalam', name: 'باسلام', status: 'ok', count: 4, ms: 1530 },
    { id: 'snappshop', name: 'اسنپ‌شاپ', status: 'blocked', count: 0, ms: 410 },
  ],
};

export const SAMPLE_EMPTY: SearchResponse = {
  query: '',
  offers: [],
  cheapest: null,
  bestStores: [],
  sources: SAMPLE_RESPONSE.sources.map((s) => ({ ...s, count: 0 })),
};

// Demo-only "did you mean" so `?demo=1&q=samsong%20a55` shows the correction line offline.
// The real corrections come from src/lib/query/expand.ts on the server.
const DEMO_CORRECTIONS: Record<string, string> = {
  'samsong a55': 'سامسونگ گلکسی A55',
  'samsung a55': 'سامسونگ گلکسی A55',
  'سامسونک a55': 'سامسونگ گلکسی A55',
  'ایفون 15': 'آیفون 15',
  'iphone 15': 'آیفون 15',
};

/** Build the demo response for a query, mimicking the API's correction fields. */
export function sampleFor(q: string, exact: boolean): SearchResponse {
  const key = q.trim().toLowerCase().replace(/\s+/g, ' ');
  const fixed = exact ? undefined : DEMO_CORRECTIONS[key];
  return {
    ...SAMPLE_RESPONSE,
    query: q,
    correctedQuery: fixed ?? q,
    didYouMean: fixed,
    queryVariants: fixed ? [fixed, 'Samsung Galaxy A55'] : [q],
  };
}
