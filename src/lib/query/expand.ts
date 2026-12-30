// Offline, deterministic query understanding: normalization, wrong-layout repair, typo correction,
// model-code extraction. See types.ts for the contract.
import type { ExpandFn, ExpandedQuery, QueryToken } from './types';
import { normalizeText, compactKey, lookupExact, lookupFuzzy, termAlts, type Hit, type Term } from './lexicon';
import { latinToFa, faToLatin, looksLikeLayoutGibberish, isLatinToken, isPersianToken } from './layout';

// Persian spelling of latin letters, used only right before digits ("اس ۲۴" -> s24).
const SPELLED: Record<string, string> = {
  'آ': 'a', 'ای': 'a', 'اِی': 'a', 'بی': 'b', 'سی': 'c', 'دی': 'd', 'ایی': 'e', 'اف': 'f', 'جی': 'g', 'اچ': 'h',
  'آی': 'i', 'جِی': 'j', 'کی': 'k', 'ال': 'l', 'ام': 'm', 'ان': 'n', 'او': 'o', 'پی': 'p', 'کیو': 'q', 'آر': 'r',
  'ار': 'r', 'اس': 's', 'تی': 't', 'یو': 'u', 'وی': 'v', 'دبلیو': 'w', 'ایکس': 'x', 'اکس': 'x', 'وای': 'y', 'زد': 'z', 'زی': 'z',
};

// Very common short words that must never be fuzzed into a different word (ساز→سبز, پلی→پلاس).
const PROTECTED = new Set(['سیم', 'ساز', 'پلی', 'بی', 'saz', 'sim', 'bi', 'play']);

// ---------- 1. wrong keyboard layout ----------
type LayoutState = 'keep' | 'convert' | 'pending';

function scoreLatin(tok: string): { state: LayoutState; out: string } {
  const k = compactKey(tok);
  if (!k || /\d/.test(tok) || k.length < 2) return { state: 'keep', out: tok };
  if (lookupExact(k)) return { state: 'keep', out: tok };
  const fa = normalizeText(latinToFa(tok));
  const fk = fa.replace(/ /g, '');
  const punct = /[,;'\[\]\\`]/.test(tok.replace(/[,;.]$/, ''));
  if (fk.length >= 3 || punct) {
    if (lookupExact(fk)) return { state: 'convert', out: fa };
  }
  const lf = lookupFuzzy(k);
  if (lf && lf.dist <= 1 && !punct) return { state: 'keep', out: tok };
  const ff = fk.length >= 4 ? lookupFuzzy(fk) : undefined;
  if (ff && ff.dist <= 1) return { state: 'convert', out: fa };
  if (lf && !punct) return { state: 'keep', out: tok };
  if (looksLikeLayoutGibberish(tok)) return { state: 'pending', out: fa };
  return { state: 'keep', out: tok };
}

function scorePersian(tok: string): { state: LayoutState; out: string } {
  const n = normalizeText(tok);
  const k = n.replace(/ /g, '');
  if (!k || /\d/.test(k) || k.length < 3) return { state: 'keep', out: tok };
  if (lookupExact(k)) return { state: 'keep', out: tok };
  const lat = compactKey(faToLatin(n));
  if (lat.length >= 3 && /^[a-z]+$/.test(lat) && lookupExact(lat)) return { state: 'convert', out: lat };
  const pf = lookupFuzzy(k);
  if (pf && pf.dist <= 1) return { state: 'keep', out: tok };
  if (lat.length >= 4 && /^[a-z]+$/.test(lat)) {
    const lf = lookupFuzzy(lat);
    if (lf && lf.dist <= 1) return { state: 'convert', out: lat };
  }
  return { state: 'keep', out: tok };
}

function fixLayout(raw: string): { text: string; changed: boolean } {
  const toks = raw.split(/\s+/).filter(Boolean);
  const res = toks.map((t) => (isLatinToken(t) || (/^[,;'\[\]\\`a-z.]+$/i.test(t) && /[,;'\[\]]/.test(t))
    ? { ...scoreLatin(t), lat: true }
    : isPersianToken(t) ? { ...scorePersian(t), lat: false } : { state: 'keep' as LayoutState, out: t, lat: false }));
  // multi-word terms typed on the wrong layout ("gm jhm" -> "لپ تاپ")
  for (let i = 0; i < res.length - 1; i++) {
    if (!res[i].lat || res[i].state === 'convert') continue;
    for (let len = Math.min(3, res.length - i); len >= 2; len--) {
      const span = toks.slice(i, i + len);
      if (!res.slice(i, i + len).every((r) => r.lat && r.state !== 'convert')) continue;
      if (span.some((s) => lookupExact(compactKey(s)))) continue;
      const fa = normalizeText(latinToFa(span.join(' ')));
      if (lookupExact(fa.replace(/ /g, ''))) {
        for (let j = 0; j < len; j++) res[i + j] = { state: 'convert', out: j === 0 ? fa : '', lat: true };
        break;
      }
    }
  }
  const anyConverted = res.some((r) => r.state === 'convert');
  let changed = false;
  const out = res.map((r, i) => {
    if (r.state === 'convert' || (r.state === 'pending' && anyConverted)) { changed = true; return r.out; }
    return toks[i];
  });
  return { text: out.filter(Boolean).join(' '), changed };
}

/** Share (0..1) of non-numeric segments covered by exact lexicon spans. */
function exactCoverage(text: string): number {
  const segs = segment(normalizeText(text));
  const words = segs.filter((x) => x.type !== 'num').length;
  if (!words) return 0;
  let covered = 0;
  for (let i = 0; i < segs.length;) {
    if (segs[i].type === 'num') { i++; continue; }
    let len = Math.min(4, segs.length - i);
    for (; len >= 1; len--) {
      const span = segs.slice(i, i + len);
      if (span[span.length - 1].type === 'num') continue;
      if (lookupExact(span.map((x) => x.text).join(''))) break;
    }
    if (len >= 1) { covered += segs.slice(i, i + len).filter((x) => x.type !== 'num').length; i += len; } else i++;
  }
  return covered / words;
}

/** Whole-string layout retry: convert the full latin input; accept when most resulting words are known
 *  and it explains more of the query than the per-token repair ("mgd hsjdak 5" -> "پلی استیشن 5"). */
function wholeLayout(raw: string): { text: string; changed: boolean } | undefined {
  if (/[\u0600-\u06FF]/.test(raw) || !/[a-z]/i.test(raw)) return undefined;
  if (raw.replace(/[^a-z,;'\[\]]/gi, '').length < 4) return undefined;
  const fa = latinToFa(raw);
  const whole = exactCoverage(fa);
  if (whole < 0.6) return undefined;
  const perToken = fixLayout(raw);
  if (whole <= exactCoverage(perToken.text)) return undefined;
  return { text: fa, changed: true };
}

// ---------- 2. segmentation ----------
type SegType = 'lat' | 'num' | 'fa';
interface Seg { text: string; type: SegType; glued: boolean }

function segment(norm: string): Seg[] {
  const segs: Seg[] = [];
  for (const word of norm.split(' ')) {
    if (!word) continue;
    let first = true;
    for (const m of word.matchAll(/[a-z+]+|\d+|[^a-z\d+]+/g)) {
      const t = m[0];
      const type: SegType = /^\d/.test(t) ? 'num' : /^[a-z+]/.test(t) ? 'lat' : 'fa';
      segs.push({ text: t, type, glued: !first });
      first = false;
    }
  }
  return segs;
}

// ---------- 3. interpretation ----------
type Item =
  | { kind: 'term'; term: Term; spelling: string; typo: boolean; fromLatin: boolean }
  | { kind: 'code'; code: string; fromTerm?: boolean }
  | { kind: 'num'; text: string }
  | { kind: 'raw'; text: string };

function termItem(h: Hit, seg: string, fromLatin: boolean, forceTypo = false): Item {
  return { kind: 'term', term: h.term, spelling: h.typo || fromLatin ? h.term.fa : (h.spelling ?? h.term.fa), typo: h.typo || forceTypo, fromLatin };
}

function wordBreak(s: string, latin: boolean): Item[] | undefined {
  if (s.length < 5) return undefined;
  const tries: [boolean, boolean][] = [[true, true], [true, false], [false, true]];
  for (const [le, re] of tries) {
    for (let k = s.length - 2; k >= 2; k--) {
      const l = s.slice(0, k), r = s.slice(k);
      const lh = le ? lookupExact(l) : l.length >= 4 ? lookupFuzzy(l) : undefined;
      if (!lh) continue;
      const rh = re ? lookupExact(r) : r.length >= 4 ? lookupFuzzy(r) : undefined;
      if (!rh) continue;
      return [termItem(lh, l, latin, true), termItem(rh, r, latin, true)];
    }
  }
  return undefined;
}

function interpret(segs: Seg[]): { items: Item[]; typo: boolean } {
  const items: Item[] = [];
  let typo = false;
  let i = 0;
  while (i < segs.length) {
    const s = segs[i];
    const next = segs[i + 1];

    // a) Persian-spelled latin letter right before digits: "اس ۲۴", "آ۵۵"
    if (s.type === 'fa' && next?.type === 'num' && SPELLED[s.text]) {
      items.push({ kind: 'code', code: SPELLED[s.text] + next.text });
      i += 2;
      continue;
    }
    // a2) 1–2 Persian letters glued to digits that are not spelled letters: layout slip ("ش55" -> a55)
    if (s.type === 'fa' && next?.type === 'num' && next.glued && s.text.length <= 2 && !lookupExact(s.text)) {
      const lat = faToLatin(s.text);
      if (/^[a-z]+$/.test(lat)) { items.push({ kind: 'code', code: lat + next.text }); typo = true; i += 2; continue; }
    }

    // b) longest exact lexicon span (compact, so spacing does not matter)
    let matched = false;
    for (let len = Math.min(4, segs.length - i); len >= 1; len--) {
      const span = segs.slice(i, i + len);
      // a span may not end in the middle of a glued word that continues with digits (keeps "s24" a code)
      const key = span.map((x) => x.text).join('');
      const h = lookupExact(key);
      if (!h) continue;
      if (len === 1 && s.type === 'lat' && s.text.length <= 3 && next?.type === 'num' && h.term.kind === 'unit') continue;
      const fromLatin = span.some((x) => x.type === 'lat');
      items.push(termItem(h, key, fromLatin));
      if (h.typo) typo = true;
      if (h.term.code) items.push({ kind: 'code', code: h.term.code, fromTerm: true });
      i += len;
      matched = true;
      break;
    }
    if (matched) continue;

    // c) short latin letters + digits: "a55", "a 55", "rtx 4090", "sm a556"
    if (s.type === 'lat' && s.text.length <= 3 && next?.type === 'num') {
      let code = s.text + next.text;
      let j = i + 2;
      const after = segs[j];
      if (after && after.glued && after.type === 'lat' && after.text.length <= 2 && !lookupExact(after.text)) { code += after.text; j++; }
      items.push({ kind: 'code', code });
      i = j;
      continue;
    }

    // d) numbers: unit follows -> plain number; else a model code ("13", "5g")
    if (s.type === 'num') {
      const unitAhead = next && [1, 2].some((len) => {
        const h = lookupExact(segs.slice(i + 1, i + 1 + len).map((x) => x.text).join(''));
        return h?.term.kind === 'unit';
      });
      if (unitAhead || s.text.length > 5) { items.push({ kind: 'num', text: s.text }); i++; continue; }
      if (next && next.glued && next.type === 'lat' && next.text.length <= 2 && !lookupExact(next.text)) {
        items.push({ kind: 'code', code: s.text + next.text });
        i += 2;
        continue;
      }
      items.push({ kind: 'code', code: s.text });
      i++;
      continue;
    }

    // e0) protected common words stay as typed
    if (PROTECTED.has(s.text)) { items.push({ kind: 'raw', text: s.text }); i++; continue; }

    // e1) multi-word phrase with a typo ("پلی استشن"), tried before single-word fuzzy
    const latin = s.type === 'lat';
    let phrase = false;
    for (let len = Math.min(3, segs.length - i); len >= 2 && !phrase; len--) {
      const span = segs.slice(i, i + len);
      if (!span.every((x) => x.type === s.type)) continue;
      const key = span.map((x) => x.text).join('');
      if (key.length < 6) continue;
      const h = lookupFuzzy(key);
      if (!h || h.dist > 1 || !/ /.test(normalizeText(h.term.fa))) continue;
      items.push(termItem(h, key, latin, true));
      if (h.term.code) items.push({ kind: 'code', code: h.term.code, fromTerm: true });
      typo = true; i += len; phrase = true;
    }
    if (phrase) continue;

    // e) fuzzy single segment, f) word break
    const fz = lookupFuzzy(s.text);
    if (fz && fz.dist <= 1) { items.push(termItem(fz, s.text, latin, true)); typo = true; i++; continue; }
    const wb = wordBreak(s.text, latin);
    if (wb) { items.push(...wb); typo = true; i++; continue; }
    if (fz) { items.push(termItem(fz, s.text, latin, true)); typo = true; i++; continue; }

    items.push({ kind: 'raw', text: s.text });
    i++;
  }
  return { items, typo };
}

// ---------- 4. rendering ----------
const upperCode = (c: string) => c.toUpperCase();

function render(items: Item[], mode: 'fa' | 'latin' | 'mixed'): string {
  const parts: string[] = [];
  for (const it of items) {
    if (it.kind === 'term') {
      if (it.term.code && mode !== 'fa') { parts.push(it.term.code); continue; }
      if (mode === 'latin' || (mode === 'mixed' && it.term.kind === 'brand')) parts.push(it.term.en ?? it.spelling);
      else parts.push(it.spelling);
    } else if (it.kind === 'code') {
      // term with its own code (ps5) already rendered the code
      const prev = parts.length ? items[items.indexOf(it) - 1] : undefined;
      if (prev && prev.kind === 'term' && prev.term.code === it.code) continue;
      parts.push(mode === 'fa' ? upperCode(it.code) : it.code);
    } else parts.push(it.text);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function tokensOf(items: Item[]): QueryToken[] {
  // a code that came from a term (ps5) is already carried by that term's alts ("playstation 5", "ps5")
  return items.filter((it) => !(it.kind === 'code' && it.fromTerm)).map((it) => {
    if (it.kind === 'term') return { canonical: it.term.fa, alts: termAlts(it.term) };
    if (it.kind === 'code') {
      const m = it.code.match(/^([a-z]+)(\d+)([a-z]*)$/);
      const alts = new Set([it.code, upperCode(it.code)]);
      if (m) { alts.add(`${m[1]} ${m[2]}${m[3]}`); alts.add(`${m[1]}-${m[2]}${m[3]}`); }
      return { canonical: it.code, alts: [...alts] };
    }
    return { canonical: it.text, alts: [it.text] };
  });
}

export const expandQuery: ExpandFn = (q: string): ExpandedQuery => {
  const original = typeof q === 'string' ? q : '';
  const normalized = normalizeText(original);
  if (!normalized) return { original, normalized: '', corrected: '', variants: [], tokens: [], modelCodes: [] };

  const layout = wholeLayout(original.normalize('NFKC')) ?? fixLayout(original.normalize('NFKC'));
  const working = normalizeText(layout.text);
  const { items, typo } = interpret(segment(working));
  const stretched = /(\p{L})\1{2,}/u.test(original.normalize('NFKC'));

  const corrected = render(items, 'fa');
  const typedLatin = items.some((it) => it.kind === 'term' && it.fromLatin && !layout.changed);
  const hasBrand = items.some((it) => it.kind === 'term' && it.term.kind === 'brand' && it.term.en);
  const variants: string[] = [corrected];
  if (typedLatin) variants.push(render(items, 'latin'));
  else if (hasBrand) variants.push(render(items, 'mixed'));
  const fixedSomething = typo || layout.changed || stretched;
  if (!fixedSomething && !layout.changed) variants.push(normalized);
  const uniq = [...new Set(variants.filter(Boolean))].slice(0, 3);

  const modelCodes = [...new Set(items.filter((it): it is Extract<Item, { kind: 'code' }> => it.kind === 'code' && !it.fromTerm).map((it) => it.code))];
  const didYouMean = fixedSomething && compactKey(corrected) !== compactKey(normalized) ? corrected : undefined;

  const out: ExpandedQuery = { original, normalized, corrected, variants: uniq, tokens: tokensOf(items), modelCodes };
  if (didYouMean) out.didYouMean = didYouMean;
  return out;
};

export default expandQuery;
