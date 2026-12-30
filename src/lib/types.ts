// Shared contract. DO NOT change without updating every adapter.
export type SourceId = 'torob' | 'digikala' | 'emalls' | 'basalam' | 'snappshop';

export interface Offer {
  source: SourceId;          // which adapter produced it
  sourceName: string;        // Persian display name of the source, e.g. 'دیجی‌کالا'
  title: string;             // product title as shown by the source
  price: number;             // current price, integer TOMAN (convert from Rial: /10)
  originalPrice?: number;    // pre-discount price in Toman, if shown
  shopName?: string;         // seller / shop name (for aggregators like Torob/Emalls: the actual store)
  shopCity?: string;
  shopRating?: number;       // normalized 0..5 when the source gives a rating
  url: string;               // absolute URL the user opens to buy
  image?: string;            // absolute image URL
  inStock: boolean;
  productKey?: string;       // source's product id, for grouping/dedup
}

export interface SearchOptions {
  signal: AbortSignal;
  limit: number;             // max offers to return
}

export interface SourceAdapter {
  id: SourceId;
  name: string;              // Persian display name
  homepage: string;
  search(query: string, opts: SearchOptions): Promise<Offer[]>;
}

export class SourceBlockedError extends Error {
  constructor(public source: SourceId, public status: number, msg?: string) {
    super(msg ?? `${source} blocked request (HTTP ${status})`);
  }
}
