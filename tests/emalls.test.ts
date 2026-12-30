import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { emallsAdapter, isEmallsChallenge, EMALLS_DISABLED_REASON } from '../src/lib/adapters/emalls';
import { SourceBlockedError } from '../src/lib/types';

const fx = (f: string) => readFileSync(new URL(`../src/lib/adapters/__fixtures__/emalls/${f}`, import.meta.url), 'utf8');

describe('emalls adapter', () => {
  it('has the contract metadata', () => {
    expect(emallsAdapter.id).toBe('emalls');
    expect(emallsAdapter.name).toBe('ایمالز');
    expect(emallsAdapter.homepage).toBe('https://emalls.ir/');
  });
  it('detects the real Emalls bot-challenge page', () => {
    expect(isEmallsChallenge(429, fx('challenge-429.html'))).toBe(true);
    expect(isEmallsChallenge(200, '<html><title>ایمالز</title></html>')).toBe(false);
  });
  it('robots.txt fixture really disallows search and the internal API', () => {
    const r = fx('robots.txt');
    expect(r).toMatch(/Disallow: \/\*~skey~/);
    expect(r).toMatch(/Disallow: \/swservice\//);
  });
  it('search is disabled: rejects with SourceBlockedError and makes no request', async () => {
    const err = await emallsAdapter.search('گوشی سامسونگ A55', { signal: new AbortController().signal, limit: 10 }).catch(e => e);
    expect(err).toBeInstanceOf(SourceBlockedError);
    expect(err.source).toBe('emalls');
    expect(err.message).toBe(EMALLS_DISABLED_REASON);
  });
});
