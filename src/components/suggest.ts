// Client-side autocomplete for the search box. Static list, no network.
// Matching: normalize (Arabic→Persian letters, digits→ASCII, ZWNJ→space, lowercase latin),
// map common latin/finglish brand names to Persian, then match every typed word as a
// prefix / substring (with one typo allowed on longer words) of the words of a suggestion.

export const POPULAR_SEARCHES: readonly string[] = [
  // phones
  'گوشی سامسونگ گلکسی A55', 'گوشی سامسونگ گلکسی A35', 'گوشی سامسونگ گلکسی A15', 'گوشی سامسونگ گلکسی A25',
  'گوشی سامسونگ گلکسی A05s', 'گوشی سامسونگ گلکسی S24 اولترا', 'گوشی سامسونگ گلکسی S24', 'گوشی سامسونگ گلکسی S23 FE',
  'گوشی سامسونگ گلکسی Z فلیپ 6', 'گوشی آیفون 16 پرو مکس', 'گوشی آیفون 16', 'گوشی آیفون 15', 'گوشی آیفون 15 پرو',
  'گوشی آیفون 13', 'گوشی آیفون 11', 'گوشی شیائومی ردمی نوت 13', 'گوشی شیائومی ردمی نوت 13 پرو', 'گوشی شیائومی ردمی 13C',
  'گوشی شیائومی پوکو X6 پرو', 'گوشی شیائومی پوکو M6 پرو', 'گوشی شیائومی 14T', 'گوشی نوکیا 105', 'گوشی نوکیا ساده',
  'گوشی هواوی نوا 12', 'گوشی آنر X8b', 'گوشی ریلمی C67', 'گوشی موتورولا G54', 'گوشی ساده دکمه‌ای',
  // phone accessories
  'هندزفری بلوتوثی', 'ایرپاد اپل', 'هدفون بی‌سیم سونی', 'ایربادز سامسونگ گلکسی', 'شارژر سامسونگ 25 وات',
  'شارژر آیفون', 'کابل شارژ تایپ سی', 'پاوربانک شیائومی', 'پاوربانک 20000', 'قاب گوشی', 'گلس گوشی',
  'ساعت هوشمند سامسونگ', 'ساعت هوشمند شیائومی', 'اپل واچ', 'مچ‌بند هوشمند شیائومی', 'اسپیکر بلوتوثی جی بی ال',
  // tablets & laptops & computer
  'تبلت سامسونگ گلکسی تب A9', 'تبلت سامسونگ گلکسی تب S9', 'آیپد اپل', 'تبلت شیائومی پد 6', 'تبلت لنوو',
  'لپ‌تاپ لنوو', 'لپ‌تاپ لنوو آیدیاپد', 'لپ‌تاپ ایسوس', 'لپ‌تاپ ایسوس گیمینگ', 'لپ‌تاپ اچ پی', 'لپ‌تاپ دل',
  'لپ‌تاپ ایسر', 'لپ‌تاپ اپل مک بوک ایر', 'مک بوک پرو', 'لپ‌تاپ دانشجویی', 'لپ‌تاپ گیمینگ', 'کامپیوتر رومیزی',
  'مانیتور سامسونگ', 'مانیتور ال جی', 'مانیتور گیمینگ', 'کیبورد و ماوس بی‌سیم', 'ماوس لاجیتک', 'کیبورد مکانیکال',
  'هارد اکسترنال 1 ترابایت', 'هارد SSD', 'فلش مموری 64 گیگ', 'کارت حافظه 128 گیگ', 'مودم وای فای', 'مودم TP-Link',
  'پرینتر اچ پی', 'پرینتر کانن', 'وب‌کم', 'کارت گرافیک',
  // consoles & gaming
  'کنسول پلی استیشن 5', 'پلی استیشن 5 اسلیم', 'دسته پلی استیشن 5', 'کنسول ایکس باکس سری اس', 'ایکس باکس سری ایکس',
  'نینتندو سوییچ', 'دسته بازی کامپیوتر', 'هدست گیمینگ', 'صندلی گیمینگ',
  // TV & audio & camera
  'تلویزیون سامسونگ 55 اینچ', 'تلویزیون ال جی 55 اینچ', 'تلویزیون اسنوا', 'تلویزیون جی پلاس', 'تلویزیون 43 اینچ',
  'تلویزیون 65 اینچ', 'اندروید باکس', 'ساندبار', 'سینمای خانگی', 'دوربین کانن', 'دوربین سونی', 'دوربین مداربسته',
  // big appliances
  'یخچال ساید بای ساید', 'یخچال فریزر', 'یخچال سامسونگ', 'یخچال ال جی', 'یخچال اسنوا', 'یخچال دوو',
  'ماشین لباسشویی', 'ماشین لباسشویی سامسونگ', 'ماشین لباسشویی ال جی', 'ماشین لباسشویی اسنوا', 'ماشین ظرفشویی',
  'ماشین ظرفشویی بوش', 'کولر گازی', 'کولر گازی گری', 'کولر آبی', 'اجاق گاز', 'اجاق گاز صفحه‌ای', 'هود آشپزخانه',
  'آبگرمکن', 'پکیج دیواری', 'بخاری گازی', 'فریزر',
  // small appliances
  'جاروبرقی', 'جاروبرقی بوش', 'جاروبرقی پارس خزر', 'جارو شارژی', 'جارو رباتیک شیائومی', 'مایکروویو', 'مایکروویو سامسونگ',
  'سرخ کن بدون روغن', 'سرخ کن فیلیپس', 'چای ساز', 'کتری برقی', 'سماور برقی', 'قهوه ساز', 'اسپرسو ساز', 'غذاساز',
  'مخلوط کن', 'آبمیوه گیری', 'گوشت کوب برقی', 'توستر', 'پلوپز', 'پلوپز پارس خزر', 'زودپز', 'اتو بخار', 'اتو بخار فیلیپس',
  'سشوار', 'اتو مو', 'ماشین اصلاح فیلیپس', 'ریش تراش', 'بخور سرد', 'تصفیه آب', 'پنکه', 'هیتر برقی', 'ترازوی آشپزخانه',
  // home & daily
  'روغن سرخ‌کردنی', 'برنج ایرانی', 'چای', 'پوشک بچه', 'شیر خشک', 'دوچرخه', 'کفش ورزشی', 'کوله پشتی',
];

/** Latin / finglish spellings → Persian, applied word by word to what the user types. */
const LATIN_TO_FA: Record<string, string> = {
  samsung: 'سامسونگ', samsong: 'سامسونگ', samsun: 'سامسونگ', galaxy: 'گلکسی', galaxi: 'گلکسی',
  iphone: 'آیفون', ifone: 'آیفون', apple: 'اپل', ipad: 'آیپد', airpods: 'ایرپاد', airpod: 'ایرپاد', macbook: 'مک بوک',
  xiaomi: 'شیائومی', xiomi: 'شیائومی', shiaomi: 'شیائومی', mi: 'شیائومی', redmi: 'ردمی', poco: 'پوکو', note: 'نوت',
  huawei: 'هواوی', honor: 'آنر', nokia: 'نوکیا', realme: 'ریلمی', motorola: 'موتورولا', pro: 'پرو', max: 'مکس', ultra: 'اولترا',
  lenovo: 'لنوو', asus: 'ایسوس', hp: 'اچ پی', dell: 'دل', acer: 'ایسر', laptop: 'لپ‌تاپ', lap: 'لپ‌تاپ', tablet: 'تبلت',
  lg: 'ال جی', sony: 'سونی', snowa: 'اسنوا', bosch: 'بوش', philips: 'فیلیپس', gplus: 'جی پلاس', daewoo: 'دوو', gree: 'گری',
  canon: 'کانن', logitech: 'لاجیتک', jbl: 'جی بی ال', nintendo: 'نینتندو', xbox: 'ایکس باکس',
  playstation: 'پلی استیشن', ps5: 'پلی استیشن 5', ps4: 'پلی استیشن 4', tv: 'تلویزیون', monitor: 'مانیتور',
  phone: 'گوشی', mobile: 'گوشی', gooshi: 'گوشی', goshi: 'گوشی', watch: 'ساعت', speaker: 'اسپیکر',
};

/** Same cleanup the server does, enough for matching. */
export function normalizeFa(s: string): string {
  return s
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u0652\u0640]/g, '') // harakat, tatweel
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u200c\u200f\u200e\-_،,.]/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function words(s: string): string[] {
  return normalizeFa(s).split(' ').filter(Boolean);
}

/** Expand typed words: latin brand → Persian (keeps the original too, for model codes like a55). */
type Alt = { w: string; expanded: boolean };
function queryWords(q: string): Alt[][] {
  return words(q).map((w) => {
    const fa = LATIN_TO_FA[w];
    return [{ w, expanded: false }, ...(fa ? words(fa).map((x) => ({ w: x, expanded: true })) : [])];
  });
}

/** Levenshtein ≤ 1, cheap. */
function withinOne(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (la > lb) i++;
    else if (lb > la) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (la - i) + (lb - j) <= 1;
}

/** Score one typed word against one suggestion word (0 = no match). */
function wordScore(typed: string, target: string, expanded: boolean): number {
  if (target === typed) return 5;
  if (expanded && /^\d+$/.test(typed)) return 0; // ps5 expands to a bare 5, which must not match 55
  if (target.startsWith(typed)) return 4;
  if (target.includes(typed) && typed.length >= 2) return 2;
  if (typed.length >= 4 && (withinOne(typed, target) || withinOne(typed, target.slice(0, typed.length)))) return 1.5;
  return 0;
}

const INDEX = POPULAR_SEARCHES.map((label, order) => ({
  label,
  order,
  words: words(label),
  joined: normalizeFa(label).replace(/ /g, ''), // so a typed word without spaces still finds a spaced one
}));

/** Up to `limit` suggestions for what the user has typed. Empty input → []. */
export function suggest(input: string, limit = 6): string[] {
  const groups = queryWords(input);
  if (!groups.length) return [];
  const norm = normalizeFa(input);
  const scored: { label: string; score: number; order: number }[] = [];
  for (const item of INDEX) {
    let total = 0;
    let ok = true;
    for (const alts of groups) {
      let best = 0;
      for (const alt of alts) for (const w of item.words) best = Math.max(best, wordScore(alt.w, w, alt.expanded));
      if (!best && alts[0].w.length >= 3 && item.joined.includes(alts[0].w)) best = 1;
      if (!best) {
        ok = false;
        break;
      }
      total += best;
    }
    if (!ok) continue;
    if (normalizeFa(item.label) === norm) continue; // already typed exactly
    if (normalizeFa(item.label).startsWith(norm)) total += 3;
    scored.push({ label: item.label, score: total, order: item.order });
  }
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored.slice(0, limit).map((s) => s.label);
}
