// Tiny in-memory LRU cache with TTL. Map keeps insertion order, so the first key is the LRU one.
export class TtlLru<V> {
  private map = new Map<string, { v: V; exp: number }>();
  constructor(private max = 500, private ttlMs = 10 * 60_000, private now: () => number = Date.now) {}

  get(key: string): V | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (e.exp <= this.now()) { this.map.delete(key); return undefined; }
    this.map.delete(key); this.map.set(key, e); // bump recency
    return e.v;
  }

  set(key: string, v: V, ttlMs = this.ttlMs) {
    this.map.delete(key);
    this.map.set(key, { v, exp: this.now() + ttlMs });
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value as string);
  }

  get size() { return this.map.size; }
  clear() { this.map.clear(); }
}
