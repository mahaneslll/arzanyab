import { SourceBlockedError, type Offer, type SearchOptions, type SourceAdapter } from '../types';

/**
 * Emalls (emalls.ir) — DISABLED on purpose.
 *
 * Checked live on 2026-12-30:
 *  - https://emalls.ir/robots.txt disallows search results (/*~skey~) and the internal
 *    API (/swservice/) for EVERY user agent, including user-triggered fetchers.
 *  - Requests get an HTTP 429 browser-verification page (proof-of-work + automation
 *    detection posting to /__emalls-verify). Passing it from a server means solving the
 *    PoW and sending spoofed browser signals, i.e. circumventing a bot-protection control.
 *
 * So this adapter makes no network request and always rejects with SourceBlockedError;
 * the aggregator should treat that like any other blocked source.
 * Re-enable only with Emalls' permission or an official partner/API feed.
 */
export const EMALLS_DISABLED_REASON =
  'emalls disabled: robots.txt disallows automated search (/*~skey~, /swservice/) and the site serves a bot challenge';

/** True when a response is Emalls' "در حال بررسی مرورگر" bot-challenge page. */
export function isEmallsChallenge(status: number, html: string): boolean {
  return status === 429 || html.includes('/__emalls-verify') || html.includes('در حال بررسی امنیتی مرورگر');
}

export const emallsAdapter: SourceAdapter = {
  id: 'emalls',
  name: 'ایمالز',
  homepage: 'https://emalls.ir/',
  async search(_query: string, _opts: SearchOptions): Promise<Offer[]> {
    throw new SourceBlockedError('emalls', 451, EMALLS_DISABLED_REASON);
  },
};
