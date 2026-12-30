// Title ↔ query matching for fuzzy queries (swarm 2). Pure functions, no I/O.
// Owns Persian normalization so aggregate.ts and expand.ts can share it without an import cycle
// (aggregate.ts re-exports normalizeFa/tokenize for backward compatibility).
import type { ExpandedQuery, QueryToken } from './types';

// ---------- Persian text normalization ----------
const DIGITS: Record<string, string> = {};
'۰۱۲۳۴۵۶۷۸۹'.split('').forEach((d, i) => (DIGITS[d] = String(i)));
'٠١٢٣٤٥٦٧٨٩'.split('').forEach((d, i) => (DIGITS[d] = String(i)));

/** ي→ی, ك→ک, ة→ه, ZWNJ/punctuation→space, Persian/Arabic digits→ASCII, lowercase, diacritics removed. */
export function normalizeFa(s: string): string {
  return s
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه').replace(/[أإ]/g, 'ا').replace(/ؤ/g, 'و')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // harakat + tatweel
    .replace(/[۰-۹٠-٩]/g, d => DIGITS[d])
    .replace(/[\u200c\u200d\u200e\u200f\u00a0]/g, ' ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().replace(/\s+/g, ' ');
}

export function tokenize(s: string): string[] {
  return normalizeFa(s).split(' ').filter(Boolean);
}

/** normalizeFa + a space at every Persian ↔ latin/digit boundary ("گلکسیA55" → "گلکسی a55", "ای۵۵" → "ای 55"). */
function splitScripts(s: string): string {
  return normalizeFa(s)
    .replace(/([\u0600-\u06FF])([a-z0-9])/g, '$1 $2')
    .replace(/([a-z0-9])([\u0600-\u06FF])/g, '$1 $2');
}

// ---------- fuzzy distance ----------
/** Optimal-string-alignment Damerau–Levenshtein distance (adjacent transposition = 1 edit). */
export function damerauLevenshtein(a: string, b: string): number {
  const A = [...a], B = [...b];
  const d: number[][] = Array.from({ length: A.length + 1 }, (_, i) => [i, ...Array(B.length).fill(0)]);
  for (let j = 1; j <= B.length; j++) d[0][j] = j;
  for (let i = 1; i <= A.length; i++) {
    for (let j = 1; j <= B.length; j++) {
      const cost = A[i - 1] === B[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[A.length][B.length];
}

/** Allowed edits by length: <4 → 0, 4–6 → 1, ≥7 → 2. */
const maxEdits = (len: number) => (len >= 7 ? 2 : len >= 4 ? 1 : 0);

// ---------- model codes ----------
/** Persian spellings of latin letters / model suffixes, so "ای ۵۵" reads as "a55" and "۱۳ پرو مکس" as "13promax". */
const SPOKEN_LATIN: Record<string, string> = {
  'ای': 'a', 'بی': 'b', 'سی': 'c', 'دی': 'd', 'اف': 'f', 'جی': 'g', 'اچ': 'h', 'کی': 'k', 'ال': 'l', 'ام': 'm',
  'آ': 'a', 'ان': 'n', 'پی': 'p', 'کیو': 'q', 'آر': 'r', 'اس': 's', 'تی': 't', 'وی': 'v', 'ایکس': 'x', 'وای': 'y', 'زد': 'z',
  'پرو': 'pro', 'مکس': 'max', 'پلاس': 'plus', 'الترا': 'ultra', 'اولترا': 'ultra', 'لایت': 'lite', 'نوت': 'note', 'مینی': 'mini',
};
const codeOf = (s: string) => splitScripts(s).replace(/ /g, '');
const isCodeLike = (s: string) => /\d/.test(s);
/** A model code must be a whole title token or 2–3 adjacent tokens glued ("a 55", "13 pro"), never a substring ("a155", "130", "2013"). */
const MAX_JOIN = 3;

// ---------- weights ----------
/** Brand synonyms (latin, Persian, common misspellings); each line is one brand. */
const BRAND_GROUPS: string[][] = [
  ['samsung', 'سامسونگ', 'سامسونک'], ['apple', 'اپل', 'iphone', 'آیفون', 'ایفون', 'ipad', 'آیپد', 'macbook', 'مک بوک'],
  ['xiaomi', 'شیائومی', 'شیایومی', 'شیاومی', 'redmi', 'ردمی', 'poco', 'پوکو'], ['huawei', 'هواوی'], ['nokia', 'نوکیا'],
  ['motorola', 'موتورولا'], ['honor', 'آنر'], ['realme', 'ریلمی'], ['oneplus', 'وان پلاس'], ['lg', 'ال جی'], ['sony', 'سونی'],
  ['asus', 'ایسوس'], ['lenovo', 'لنوو'], ['hp', 'اچ پی'], ['dell', 'دل'], ['acer', 'ایسر'], ['msi'], ['microsoft', 'مایکروسافت'],
  ['philips', 'فیلیپس'], ['bosch', 'بوش'], ['tefal', 'تفال'], ['panasonic', 'پاناسونیک'], ['snowa', 'اسنوا'], ['pakshoma', 'پاکشوما'],
  ['daewoo', 'دوو'], ['tcl'], ['xvision', 'ایکس ویژن'], ['gplus', 'جی پلاس'], ['anker', 'انکر'], ['jbl'], ['logitech', 'لاجیتک'],
  ['canon', 'کانن'], ['nikon', 'نیکون'], ['nintendo', 'نینتندو'], ['playstation', 'پلی استیشن'], ['xbox', 'ایکس باکس'],
  ['garmin', 'گارمین'], ['amazfit', 'امیزفیت'], ['haylou', 'هایلو'], ['baseus', 'باسئوس'], ['tsco', 'تسکو'], ['google', 'گوگل', 'pixel', 'پیکسل'],
  ['vivo', 'ویوو'], ['oppo', 'اوپو'], ['nothing', 'ناتینگ'], ['tecno', 'تکنو'], ['infinix', 'اینفینیکس'],
];
/** Forms too common as ordinary words to prove a title is of another brand ("دل" = heart, "nothing"). */
const AMBIGUOUS_BRAND_FORMS = new Set(['دل', 'nothing', 'honor', 'بوش', 'pixel'].map(normalizeFa));
const BRAND_OF = new Map<string, number>();
BRAND_GROUPS.forEach((g, i) => g.forEach(f => BRAND_OF.set(normalizeFa(f), i)));
/** Brand group of a query form: exact, or a typo (≥5 letters, one edit) of a latin/Persian brand name. */
function brandOf(form: string): number | undefined {
  const exact = BRAND_OF.get(form);
  if (exact !== undefined || [...form].length < 5 || /\d/.test(form)) return exact;
  for (const [f, g] of BRAND_OF) if ([...f].length >= 5 && Math.abs([...f].length - [...form].length) <= 1 && damerauLevenshtein(f, form) <= 1) return g;
  return undefined;
}
/** Category words shops often leave out of a title ("Samsung Galaxy A55" has no "گوشی"). */
const CATEGORY = new Set(['گوشی', 'موبایل', 'گوشی موبایل', 'phone', 'mobile', 'smartphone', 'تلفن همراه'].map(normalizeFa));
const W_CODE = 3, W_BRAND = 2, W_WORD = 1, W_CATEGORY = 0.5;

// ---------- title preparation ----------
interface PreppedTitle { words: string[]; joined: string; compact: string; codeCandidates: Set<string>; fuzzyPool: string[]; brands: Set<number> }

function prepTitle(title: string): PreppedTitle {
  const words = splitScripts(title).split(' ').filter(Boolean);
  const codeWords = words.map(w => SPOKEN_LATIN[w] ?? w);
  const codeCandidates = new Set<string>();
  const fuzzyPool: string[] = [...words];
  const brands = new Set<number>();
  for (let i = 0; i < words.length; i++) {
    for (const form of [words[i], i + 1 < words.length ? `${words[i]} ${words[i + 1]}` : '']) {
      const g = form && !AMBIGUOUS_BRAND_FORMS.has(form) ? BRAND_OF.get(form) : undefined;
      if (g !== undefined) brands.add(g);
    }
    let acc = '';
    for (let k = 0; k < MAX_JOIN && i + k < words.length; k++) {
      acc += codeWords[i + k];
      codeCandidates.add(acc);
    }
    if (i + 1 < words.length) fuzzyPool.push(words[i] + words[i + 1]);
  }
  return { words, joined: words.join(' '), compact: words.join(''), codeCandidates, fuzzyPool, brands };
}

function altMatches(altRaw: string, t: PreppedTitle): boolean {
  const alt = splitScripts(altRaw);
  if (!alt) return false;
  const altCompact = alt.replace(/ /g, '');
  // anything with a digit (model codes, "256", "13") is matched as a whole token / glued tokens only
  if (isCodeLike(altCompact)) return t.codeCandidates.has(altCompact);
  if (altCompact.length >= 3) {
    if (t.joined.includes(alt) || t.compact.includes(altCompact)) return true;
  } else if (` ${t.joined} `.includes(` ${alt} `)) return true;
  const k = maxEdits([...altCompact].length);
  if (!k) return false;
  const L = [...altCompact].length;
  return t.fuzzyPool.some(w => Math.abs([...w].length - L) <= k && damerauLevenshtein(altCompact, w) <= k);
}

function tokenWeight(tok: QueryToken, codes: Set<string>): number {
  const forms = [tok.canonical, ...tok.alts].map(normalizeFa);
  const c = codeOf(tok.canonical);
  if (codes.has(c) || (/\p{L}/u.test(c) && /\d/.test(c))) return W_CODE;
  if (forms.some(f => brandOf(f) !== undefined)) return W_BRAND;
  if (forms.some(f => CATEGORY.has(f))) return W_CATEGORY;
  return W_WORD;
}

/**
 * How well a shop title matches the query, 0..1.
 *  - every model code (eq.modelCodes, plus any letter+digit token) is mandatory: missing → 0;
 *  - otherwise weighted share of matched tokens: model code 3, brand 2, ordinary word 1, category word (گوشی/موبایل) 0.5;
 *  - a token matches when any alt appears in the normalized title (substring for ≥3 letters, whole word for shorter,
 *    also with spaces removed), or fuzzily (Damerau–Levenshtein ≤1 for length 4–6, ≤2 for ≥7) against a title word
 *    or two adjacent words glued; codes and numbers only match whole tokens ("a 55", "ای ۵۵", "A55-5G" → a55; never a155/a56/130).
 */
export function scoreTitle(eq: ExpandedQuery, title: string): number {
  const t = prepTitle(title ?? '');
  const codes = new Set(eq.modelCodes.map(codeOf).filter(Boolean));
  const tokens: QueryToken[] = [...eq.tokens];
  for (const c of codes) if (!tokens.some(tok => codeOf(tok.canonical) === c)) tokens.push({ canonical: c, alts: [c] });
  if (!tokens.length) return 0;

  for (const c of codes) if (!t.codeCandidates.has(c)) return 0;

  // a title that names only other brands is another product ("LCD Oppo A55" for "samsung a55")
  const queryBrands = new Set<number>();
  for (const tok of tokens) for (const f of [tok.canonical, ...tok.alts]) { const g = brandOf(normalizeFa(f)); if (g !== undefined) queryBrands.add(g); }
  if (queryBrands.size && t.brands.size && ![...t.brands].some(g => queryBrands.has(g))) return 0;

  let total = 0, got = 0;
  for (const tok of tokens) {
    const w = tokenWeight(tok, codes);
    total += w;
    const alts = [tok.canonical, ...tok.alts];
    const matched = alts.some(a => altMatches(a, t));
    if (!matched && w === W_CODE) return 0; // letter+digit tokens are mandatory too
    if (matched) got += w;
  }
  return Math.round((got / total) * 1000) / 1000;
}

/** Trivial ExpandedQuery for a plain string (no correction): used for backward compatibility and `exact=1`. */
export function plainQuery(q: string): ExpandedQuery {
  const toks = tokenize(q);
  return {
    original: q,
    normalized: normalizeFa(q),
    corrected: q,
    variants: [q],
    tokens: toks.map(t => ({ canonical: t, alts: [t] })),
    modelCodes: toks.filter(t => /\p{L}/u.test(t) && /\d/.test(t)),
  };
}
