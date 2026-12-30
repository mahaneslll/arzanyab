// Contract for fuzzy query understanding (swarm 2, 2026-12-30). Do not change without telling the lead.
export interface ExpandedQuery {
  original: string;          // what the user typed
  normalized: string;        // cleaned (Arabic->Persian letters, digits->ASCII, ZWNJ, spacing, lowercase latin)
  corrected: string;         // best guess of what they meant, in the form shops search best (usually Persian words + latin model codes), e.g. "سامسونگ گلکسی A55"
  variants: string[];        // 1–3 queries to send to shops (corrected first, then e.g. English/alternate form), deduped
  didYouMean?: string;       // set only when corrected meaningfully differs from original (shown to user)
  tokens: QueryToken[];      // canonical tokens for matching titles
  modelCodes: string[];      // normalized model codes, e.g. ["a55"], ["13pro"]
}
export interface QueryToken {
  canonical: string;         // canonical Persian form (or latin for codes)
  alts: string[];            // all equivalent spellings incl. english/finglish ("samsung","سامسونگ","samsong")
}
// Implemented in src/lib/query/expand.ts
export type ExpandFn = (q: string) => ExpandedQuery;
