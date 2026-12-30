// In-memory token bucket per key (IP). Fine for a single instance; use a shared store behind a load balancer.
export class TokenBucket {
  private buckets = new Map<string, { tokens: number; ts: number }>();
  constructor(private capacity = 10, private refillPerSec = 0.5, private now: () => number = Date.now) {}

  take(key: string): { ok: boolean; retryAfterSec: number } {
    const t = this.now();
    const b = this.buckets.get(key) ?? { tokens: this.capacity, ts: t };
    b.tokens = Math.min(this.capacity, b.tokens + ((t - b.ts) / 1000) * this.refillPerSec);
    b.ts = t;
    let ok = false;
    if (b.tokens >= 1) { b.tokens -= 1; ok = true; }
    this.buckets.set(key, b);
    if (this.buckets.size > 10_000) this.sweep();
    return { ok, retryAfterSec: ok ? 0 : Math.ceil((1 - b.tokens) / this.refillPerSec) };
  }

  private sweep() {
    const full = (this.capacity / this.refillPerSec) * 1000;
    for (const [k, b] of this.buckets) if (this.now() - b.ts > full) this.buckets.delete(k);
  }
}
