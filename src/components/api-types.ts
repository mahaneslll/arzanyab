import type { Offer, SourceId } from '@/lib/types';

export type SourceStatusKind = 'ok' | 'blocked' | 'error' | 'timeout';

export interface BestStore {
  shopName: string;
  source: SourceId;
  minPrice: number;
  rating?: number;
  offerCount: number;
  url: string;
}

export interface SourceReport {
  id: SourceId;
  name: string;
  status: SourceStatusKind;
  count: number;
  ms: number;
}

/** Shape returned by GET /api/search?q=... (owned by core). */
export interface SearchResponse {
  query: string;
  offers: Offer[];
  cheapest: Offer | null;
  bestStores: BestStore[];
  sources: SourceReport[];
  /** Best guess of what the user meant (from query expansion). */
  correctedQuery?: string;
  /** Set only when the correction meaningfully differs from what was typed; shown to the user. */
  didYouMean?: string;
  /** Queries actually sent to the shops (corrected first). Optional for older servers. */
  queryVariants?: string[];
}
