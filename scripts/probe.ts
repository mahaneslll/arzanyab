// Usage: npm run probe -- "گوشی سامسونگ A55"        (add --exact to skip typo/Finglish correction)
// Prints the corrected query + variants, per-source status and the top 10 offers. Honors SCRAPER_PROXY.
import { aggregate } from '../src/lib/aggregate';
import { adapters } from '../src/lib/adapters';
import { plainQuery } from '../src/lib/query/match';
import type { ExpandedQuery } from '../src/lib/query/types';

const args = process.argv.slice(2);
const exact = args.includes('--exact');
const q = args.filter(a => a !== '--exact').join(' ').trim();
if (q.length < 2) { console.error('usage: npm run probe -- "<query>"'); process.exit(1); }

const fmt = (n: number) => n.toLocaleString('en-US');
const pad = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n));

let eq: ExpandedQuery = plainQuery(q);
if (!exact) {
  try { eq = (await import('../src/lib/query/expand')).expandQuery(q); }
  catch (err) { console.warn(`(query expander unavailable, searching the plain string: ${err instanceof Error ? err.message : err})`); }
}
const r = await aggregate(eq, { adapters, perSourceTimeoutMs: 7000, deadlineMs: 9000 });
console.log(`\nquery: ${r.query}   took ${r.tookMs}ms   proxy: ${process.env.SCRAPER_PROXY ? 'yes' : 'no'}${exact ? '   (exact)' : ''}`);
console.log(`corrected: ${r.correctedQuery ?? '(unchanged)'}${r.didYouMean ? `   did you mean: ${r.didYouMean}` : ''}`);
console.log(`variants: ${r.queryVariants.map(v => JSON.stringify(v)).join('  |  ')}`);
console.log(`model codes: ${eq.modelCodes.join(', ') || '-'}   tokens: ${eq.tokens.map(t => t.canonical).join(' · ')}\n`);
console.log(pad('source', 12) + pad('status', 10) + pad('count', 7) + pad('ms', 7) + 'message');
for (const s of r.sources) console.log(pad(s.id, 12) + pad(s.status, 10) + pad(String(s.count), 7) + pad(String(s.ms), 7) + (s.message ?? ''));
console.log(`\ntop ${Math.min(10, r.offers.length)} of ${r.offers.length} offers (Toman)   cheapest: ${r.cheapest ? `${fmt(r.cheapest.price)} ${r.cheapest.source}` : '-'}`);
r.offers.slice(0, 10).forEach((o, i) =>
  console.log(`${String(i + 1).padStart(2)}. ${pad(fmt(o.price), 13)} ${pad(o.source, 10)} ${pad(o.shopName ?? '-', 18)} ${o.inStock ? ' ' : '✗'} ${pad(o.title, 60)} ${o.url}`));
if (r.bestStores.length) {
  console.log('\nbest stores:');
  r.bestStores.forEach((s, i) => console.log(`${i + 1}. ${s.name}  min ${fmt(s.minPrice)}  offers ${s.offerCount}  rating ${s.rating ?? '-'}  score ${s.score}`));
}
