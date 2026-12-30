// Fuzzy primitives: Damerau-Levenshtein (OSA), Persian confusable "skeleton", SymSpell-style delete index.

/** Optimal-string-alignment Damerau-Levenshtein. Returns max+1 early when distance exceeds max. */
export function damerauLevenshtein(a: string, b: string, max = 3): number {
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  if (la === 0) return lb;
  if (lb === 0) return la;
  let prev2 = new Array<number>(lb + 1).fill(0);
  let prev = new Array<number>(lb + 1);
  let cur = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cb = b.charCodeAt(j - 1);
      const cost = ca === cb ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === cb) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    const t = prev2; prev2 = prev; prev = cur; cur = t;
  }
  return prev[lb];
}

// Letters people confuse when typing Persian (same sound or missing dots).
const SKELETON_MAP: Record<string, string> = {
  'ث': 'س', 'ص': 'س',
  'ذ': 'ز', 'ض': 'ز', 'ظ': 'ز', 'ژ': 'ز',
  'ط': 'ت',
  'ح': 'ه', 'ة': 'ه',
  'غ': 'ق',
  'آ': 'ا', 'أ': 'ا', 'إ': 'ا',
  'ئ': 'ی', 'ي': 'ی', 'ى': 'ی',
  'ؤ': 'و',
  'پ': 'ب', 'چ': 'ج', 'گ': 'ک', 'ك': 'ک',
  'ء': '',
};

/** Fold confusable Persian letters to one representative. Latin is left as is. */
export function skeleton(s: string): string {
  let out = '';
  for (const ch of s) {
    const m = SKELETON_MAP[ch];
    out += m === undefined ? ch : m;
  }
  return out;
}

/** Allowed edit distance for a token of this length. */
export function maxDistFor(len: number): number {
  if (len <= 2) return 0;
  if (len <= 5) return 1; // 5-letter Persian words with d=2 collide too often (زرافه→زنانه)
  return 2;
}

function deletes(word: string, depth: number, out: Set<string>): void {
  if (depth === 0 || word.length <= 1) return;
  for (let i = 0; i < word.length; i++) {
    const d = word.slice(0, i) + word.slice(i + 1);
    if (!out.has(d)) {
      out.add(d);
      deletes(d, depth - 1, out);
    }
  }
}

/** SymSpell-style index: maps each delete-variant of a key to the keys that produce it. */
export class DeleteIndex {
  private map = new Map<string, string[]>();
  private keys = new Set<string>();

  add(key: string): void {
    if (this.keys.has(key)) return;
    this.keys.add(key);
    const set = new Set<string>([key]);
    deletes(key, maxDistFor(key.length), set);
    for (const d of set) {
      const arr = this.map.get(d);
      if (arr) arr.push(key);
      else this.map.set(d, [key]);
    }
  }

  /** Keys within the length-based distance of `q`, best first. */
  lookup(q: string): { key: string; dist: number }[] {
    const maxQ = maxDistFor(q.length);
    if (maxQ === 0) return [];
    const probes = new Set<string>([q]);
    deletes(q, maxQ, probes);
    const seen = new Set<string>();
    const res: { key: string; dist: number }[] = [];
    for (const p of probes) {
      const cands = this.map.get(p);
      if (!cands) continue;
      for (const k of cands) {
        if (seen.has(k)) continue;
        seen.add(k);
        const allowed = Math.min(maxQ, maxDistFor(k.length));
        if (allowed === 0) continue;
        const d = damerauLevenshtein(q, k, allowed);
        if (d <= allowed) res.push({ key: k, dist: d });
      }
    }
    res.sort((x, y) => x.dist - y.dist);
    return res;
  }
}
