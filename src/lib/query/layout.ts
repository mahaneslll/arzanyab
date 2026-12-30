// Wrong-keyboard-layout repair for the standard Persian keyboard (ISIRI 9147, Windows "Persian (Standard)").
// Same physical key -> latin char (US QWERTY) <-> Persian char.

const PAIRS: [string, string][] = [
  // top row
  ['q', 'ض'], ['w', 'ص'], ['e', 'ث'], ['r', 'ق'], ['t', 'ف'], ['y', 'غ'], ['u', 'ع'], ['i', 'ه'], ['o', 'خ'], ['p', 'ح'], ['[', 'ج'], [']', 'چ'],
  // home row
  ['a', 'ش'], ['s', 'س'], ['d', 'ی'], ['f', 'ب'], ['g', 'ل'], ['h', 'ا'], ['j', 'ت'], ['k', 'ن'], ['l', 'م'], [';', 'ک'], ["'", 'گ'],
  // bottom row
  ['z', 'ظ'], ['x', 'ط'], ['c', 'ز'], ['v', 'ر'], ['b', 'ذ'], ['n', 'د'], ['m', 'پ'], [',', 'و'], ['.', '.'], ['/', '/'],
  // shifted keys (kbdlayout.info/00050429): Shift+S ئ, Shift+A ؤ, Shift+B ZWNJ, Shift+V a diacritic (dropped)
  ['H', 'آ'], ['C', 'ژ'], ['M', 'ء'], ['S', 'ئ'], ['A', 'ؤ'], ['B', '\u200C'], ['V', ''], ['?', '؟'], ['<', '>'], ['>', '<'],
];
// Legacy Windows "Persian" layout differences (extra latin->fa only).
const LEGACY_EXTRA: [string, string][] = [['\\', 'پ'], ['`', 'ژ']];

export const LATIN_TO_FA: Readonly<Record<string, string>> = (() => {
  const m: Record<string, string> = {};
  for (const [l, f] of PAIRS) m[l] = f;
  for (const [l, f] of LEGACY_EXTRA) if (!(l in m)) m[l] = f;
  // uppercase latin that has no shifted meaning: treat as lowercase key (caps lock on)
  for (const [l, f] of PAIRS) if (/[a-z]/.test(l) && !(l.toUpperCase() in m)) m[l.toUpperCase()] = f;
  return m;
})();

export const FA_TO_LATIN: Readonly<Record<string, string>> = (() => {
  const m: Record<string, string> = {};
  for (const [l, f] of PAIRS) if (f && f !== '\u200C' && !(f in m)) m[f] = l.toLowerCase();
  m['ي'] = 'd'; m['ك'] = ';'; m['ئ'] = 'm'; // legacy layout had ئ on m
  return m;
})();

export function latinToFa(s: string): string {
  let o = '';
  for (const ch of s) o += LATIN_TO_FA[ch] ?? ch;
  return o;
}

export function faToLatin(s: string): string {
  let o = '';
  for (const ch of s) o += FA_TO_LATIN[ch] ?? ch;
  return o;
}

/** Latin chars that only show up in words typed on the wrong layout. */
const LAYOUT_PUNCT = /[,;'\[\]\\`]/;

/** Heuristic: does a latin token look like Persian typed with an English layout? */
export function looksLikeLayoutGibberish(tok: string): boolean {
  if (!/[a-z]/i.test(tok)) return false;
  if (LAYOUT_PUNCT.test(tok.replace(/[,;]$/, ''))) return true;
  const letters = tok.toLowerCase().replace(/[^a-z]/g, '');
  if (letters.length < 3) return false;
  const vowels = (letters.match(/[aeiouy]/g) || []).length;
  if (vowels / letters.length < 0.15) return true;
  return /[^aeiouy]{5,}/.test(letters);
}

export function isLatinToken(s: string): boolean {
  return /[a-z]/i.test(s) && !/[\u0600-\u06FF]/.test(s);
}

export function isPersianToken(s: string): boolean {
  return /[\u0600-\u06FF]/.test(s) && !/[a-z]/i.test(s);
}
