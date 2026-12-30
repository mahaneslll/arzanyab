// Evaluate query understanding (src/lib/query/expand.ts) on tests/fixtures/messy-queries.json.
//
//   npx tsx scripts/eval-queries.ts                 offline: accuracy per kind, failures, latency
//   npx tsx scripts/eval-queries.ts --live          + run aggregate() on 10 sampled queries with real adapters
//   options: --live-n=10  --sources=torob,basalam (default for --live; sandbox IPs outside Iran are blocked by the rest)
//            --wait=600   seconds to poll for expand.ts if it does not exist yet (default 0)
//            --expand=<path> evaluate a different module exporting expandQuery
//            --json       print machine-readable summary at the end
//            --min=0.8    exit 1 if overall accuracy is below this (CI gate; default: never fail on accuracy)
//
// A query passes when ONE of [corrected, ...variants] contains every expectedTokens entry and NONE of them contains a
// mustNotContain entry. Entries may be "a|b" (either form counts). Matching is done on normalizeFa() text with آ folded to ا;
// Persian words must start at a word start (so glued "گوشیسامسونگ" fails; list "لپ تاپ|لپتاپ" when both are fine); latin/digit codes must match a whole code
// ("a55" does not match "a550", "a 55" counts as "a55").
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { normalizeFa } from '../src/lib/aggregate';
import type { ExpandedQuery, ExpandFn } from '../src/lib/query/types';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const FIXTURE = join(ROOT, 'tests/fixtures/messy-queries.json');

type Kind = 'typo' | 'english' | 'finglish' | 'wrong_layout' | 'mixed' | 'spacing' | 'persian_digits' | 'clean';
interface Case { input: string; kind: Kind; expectedTokens: string[]; mustNotContain?: string[]; intended?: string }

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string, d: string) => args.find(a => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const LIVE = flag('live');
const LIVE_N = Number(opt('live-n', '10'));
const SOURCES = opt('sources', 'torob,basalam').split(',').map(s => s.trim()).filter(Boolean);
const WAIT_S = Number(opt('wait', '0'));
const MIN = opt('min', '');
const EXPAND_PATH = opt('expand', '') || join(ROOT, 'src/lib/query/expand.ts'); // --expand=<file> to eval another implementation

// ---------- ISIRI 9147 keyboard (Windows "Persian (Standard)", https://kbdlayout.info/00050429) ----------
// Used only to self-check the wrong_layout fixtures: the input re-typed on the Persian layout must give `intended`.
const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,";
const FA = 'ضصثقفغعهخحجچشسیبلاتنمکگظطزرذدپو';
const EN2FA: Record<string, string> = { H: 'آ', S: 'ئ', C: 'ژ', M: 'ء' };
[...EN].forEach((c, i) => (EN2FA[c] = FA[i]));
const retypeOnPersian = (s: string) => [...s].map(c => EN2FA[c] ?? c).join('');

// ---------- matching ----------
const fold = (s: string) => normalizeFa(s).replace(/آ/g, 'ا').replace(/([a-z])\s+(\d)/g, '$1$2');
const isCode = (t: string) => /^[a-z0-9 ]+$/.test(t);
function contains(text: string, token: string): boolean {
  const t = fold(text), k = fold(token);
  if (!k) return true;
  if (isCode(k)) {
    const code = k.replace(/ /g, '');
    const esc = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // whole code: not glued to other latin letters/digits (Persian letters around it are fine)
    return new RegExp(`(^|[^a-z0-9])${esc}($|[^a-z0-9])`).test(t);
  }
  // Persian word/phrase: must start at a word start (suffixes like ها/های allowed), so glued "گوشیسامسونگ" does not pass
  return ` ${t}`.includes(` ${k}`);
}
const hasAlt = (text: string, entry: string) => entry.split('|').some(alt => contains(text, alt));
const hasNot = (text: string, entry: string) => {
  // forbidden entries are matched as whole tokens / phrases so "14" does not hit "1400"
  const t = ` ${fold(text)} `;
  return entry.split('|').some(alt => t.includes(` ${fold(alt)} `));
};

interface Result { c: Case; ok: boolean; okCorrected: boolean; ms: number; out?: ExpandedQuery; error?: string; missing: string[]; forbidden: string[] }

function judge(c: Case, out: ExpandedQuery): Omit<Result, 'c' | 'ms' | 'out'> {
  const cands = [out.corrected, ...(out.variants ?? [])].filter((s): s is string => typeof s === 'string' && s.length > 0);
  const full = (s: string) => c.expectedTokens.every(e => hasAlt(s, e));
  const forbidden = (c.mustNotContain ?? []).filter(e => cands.some(s => hasNot(s, e)));
  const best = cands.find(full);
  const missing = best ? [] : c.expectedTokens.filter(e => !hasAlt(out.corrected ?? '', e));
  return { ok: !!best && !forbidden.length, okCorrected: full(out.corrected ?? '') && !forbidden.length, missing, forbidden };
}

const p = (xs: number[], q: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
};
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}%` : '-');
const pad = (s: string | number, n: number) => String(s).padEnd(n);

async function loadExpand(): Promise<ExpandFn> {
  const deadline = Date.now() + WAIT_S * 1000;
  while (!existsSync(EXPAND_PATH)) {
    if (Date.now() >= deadline) {
      console.error(`\n✗ ${EXPAND_PATH.replace(ROOT + '/', '')} does not exist yet.\n` +
        `  The query-correction module (export function expandQuery(q: string): ExpandedQuery) has not been written.\n` +
        `  Re-run when it exists, or pass --wait=600 to poll for it.\n`);
      process.exit(2);
    }
    console.error(`… waiting for src/lib/query/expand.ts (${Math.round((deadline - Date.now()) / 1000)}s left)`);
    await new Promise(r => setTimeout(r, 60_000));
  }
  const mod = await import(pathToFileURL(EXPAND_PATH).href);
  const fn = (mod.expandQuery ?? mod.default) as ExpandFn | undefined;
  if (typeof fn !== 'function') { console.error('✗ src/lib/query/expand.ts does not export expandQuery'); process.exit(2); }
  return fn;
}

async function main() {
  const { queries: cases } = JSON.parse(readFileSync(FIXTURE, 'utf8')) as { queries: Case[] };

  // fixture self-check
  const badLayout = cases.filter(c => c.kind === 'wrong_layout' && c.intended && retypeOnPersian(c.input) !== c.intended);
  if (badLayout.length) {
    console.error('✗ wrong_layout fixtures do not round-trip through the ISIRI 9147 map:');
    badLayout.forEach(c => console.error(`  ${c.input} → ${retypeOnPersian(c.input)} (expected ${c.intended})`));
    process.exit(2);
  }

  const expandQuery = await loadExpand();
  try { expandQuery('warmup'); } catch { /* first call may build indexes */ }

  const results: Result[] = cases.map(c => {
    const t0 = performance.now();
    try {
      const out = expandQuery(c.input);
      const ms = performance.now() - t0;
      return { c, ms, out, ...judge(c, out) };
    } catch (e) {
      return { c, ms: performance.now() - t0, ok: false, okCorrected: false, error: (e as Error).message, missing: c.expectedTokens, forbidden: [] };
    }
  });

  // per-kind table
  const kinds = [...new Set(cases.map(c => c.kind))];
  console.log(`\nQuery understanding eval — ${cases.length} queries (tests/fixtures/messy-queries.json)\n`);
  console.log(pad('kind', 16) + pad('n', 5) + pad('pass', 7) + pad('acc', 7) + 'corrected-only');
  for (const k of kinds) {
    const r = results.filter(x => x.c.kind === k);
    const ok = r.filter(x => x.ok).length, okc = r.filter(x => x.okCorrected).length;
    console.log(pad(k, 16) + pad(r.length, 5) + pad(ok, 7) + pad(pct(ok, r.length), 7) + pct(okc, r.length));
  }
  const okAll = results.filter(x => x.ok).length;
  const okC = results.filter(x => x.okCorrected).length;
  console.log(pad('TOTAL', 16) + pad(results.length, 5) + pad(okAll, 7) + pad(pct(okAll, results.length), 7) + pct(okC, results.length));
  const lat = results.map(r => r.ms);
  console.log(`\nlatency per expandQuery: p50 ${p(lat, 0.5).toFixed(2)}ms  p95 ${p(lat, 0.95).toFixed(2)}ms  max ${Math.max(...lat).toFixed(2)}ms`);
  const dym = results.filter(r => r.out?.didYouMean).length;
  console.log(`didYouMean set on ${dym}/${results.length} (clean queries with didYouMean: ${results.filter(r => r.c.kind === 'clean' && r.out?.didYouMean).length})`);

  const fails = results.filter(r => !r.ok);
  if (fails.length) {
    console.log(`\nfailures (${fails.length}):`);
    for (const f of fails) {
      const why = f.error ? `THREW ${f.error}`
        : [f.missing.length ? `missing ${f.missing.join(', ')}` : '', f.forbidden.length ? `forbidden ${f.forbidden.join(', ')}` : ''].filter(Boolean).join('; ');
      console.log(`  [${f.c.kind}] ${JSON.stringify(f.c.input)}${f.c.intended ? ` (meant ${f.c.intended})` : ''}\n` +
        `      → corrected ${JSON.stringify(f.out?.corrected)}  variants ${JSON.stringify(f.out?.variants ?? [])}\n      ✗ ${why}`);
    }
  }

  let live: unknown[] = [];
  if (LIVE) live = await runLive(results);

  if (flag('json')) console.log(JSON.stringify({ total: results.length, pass: okAll, passCorrected: okC, p95ms: p(lat, 0.95),
    byKind: Object.fromEntries(kinds.map(k => { const r = results.filter(x => x.c.kind === k); return [k, { n: r.length, pass: r.filter(x => x.ok).length }]; })),
    failures: fails.map(f => ({ input: f.c.input, kind: f.c.kind, corrected: f.out?.corrected, variants: f.out?.variants, missing: f.missing, forbidden: f.forbidden })),
    live }, null, 1));

  if (MIN && okAll / results.length < Number(MIN)) process.exit(1);
}

async function runLive(results: Result[]) {
  const { aggregate } = await import('../src/lib/aggregate');
  const { adapters } = await import('../src/lib/adapters');
  const use = adapters.filter(a => SOURCES.includes(a.id));
  // deterministic sample: spread over kinds, skip clean
  const pool = results.filter(r => r.c.kind !== 'clean' && r.out);
  const step = Math.max(1, Math.floor(pool.length / LIVE_N));
  const sample = pool.filter((_, i) => i % step === 0).slice(0, LIVE_N);
  console.log(`\nlive: aggregate() with [${use.map(a => a.id).join(', ')}] on ${sample.length} queries (raw input vs corrected)\n`);
  console.log(pad('input', 28) + pad('corrected', 30) + pad('raw', 6) + pad('fixed', 7) + pad('topRel', 8) + 'top title (fixed)');
  const rows = [];
  for (const r of sample) {
    const run = async (q: string | import('../src/lib/query/types').ExpandedQuery) => {
      try { return await aggregate(q, { adapters: use, perSourceTimeoutMs: 8000, deadlineMs: 10000 }); } catch { return null; }
    };
    const raw = await run(r.c.input);
    const fixed = await run(r.out!); // full ExpandedQuery (variants + tokens), exactly like /api/search
    const top = fixed?.offers[0]?.title ?? '';
    // relevance of the top title = share of expectedTokens present in it
    const rel = top ? r.c.expectedTokens.filter(e => hasAlt(top, e)).length / r.c.expectedTokens.length : 0;
    const srcs = fixed?.sources.map(s => `${s.id}:${s.status}${s.status === 'ok' ? s.count : ''}`).join(' ') ?? 'error';
    console.log(pad(r.c.input.slice(0, 26), 28) + pad(r.out!.corrected.slice(0, 28), 30) + pad(raw?.offers.length ?? 'err', 6) +
      pad(fixed?.offers.length ?? 'err', 7) + pad(rel.toFixed(2), 8) + top.slice(0, 60) + `   [${srcs}]`);
    rows.push({ input: r.c.input, corrected: r.out!.corrected, rawOffers: raw?.offers.length ?? null, fixedOffers: fixed?.offers.length ?? null, topRel: rel, top, sources: srcs });
  }
  const withOffers = rows.filter(x => (x.fixedOffers ?? 0) > 0);
  console.log(`\nlive summary: ${withOffers.length}/${rows.length} corrected queries found offers (raw input: ${rows.filter(x => (x.rawOffers ?? 0) > 0).length}/${rows.length}); ` +
    `mean top-title relevance ${(withOffers.reduce((s, x) => s + x.topRel, 0) / Math.max(1, withOffers.length)).toFixed(2)}`);
  return rows;
}

main().catch(e => { console.error(e); process.exit(1); });
