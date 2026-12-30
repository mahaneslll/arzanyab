'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { SearchResponse } from './api-types';
import { SAMPLE_EMPTY, sampleFor } from './__sample__';
import { BestStores } from './BestStores';
import { CheapestCard } from './CheapestCard';
import { faDigits, faTomanWords } from './fa';
import { OfferList } from './OfferList';
import { SearchBox } from './SearchBox';
import { ResultsSkeleton } from './Skeleton';
import { SourceStatus } from './SourceStatus';
import { ThemeToggle } from './ThemeToggle';

const POPULAR = ['گوشی سامسونگ A55', 'یخچال ساید بای ساید', 'لپ‌تاپ لنوو', 'روغن سرخ‌کردنی', 'هندزفری بلوتوثی', 'جاروبرقی'];
const RECENT_KEY = 'arzanyab:recent';
const MAX_RECENT = 6;

type State =
  | { kind: 'idle' }
  | { kind: 'loading'; q: string }
  | { kind: 'done'; q: string; data: SearchResponse }
  | { kind: 'error'; q: string; message: string };

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

async function fetchResults(q: string, exact: boolean, demo: string | null, signal: AbortSignal): Promise<SearchResponse> {
  if (demo) {
    await new Promise((r) => setTimeout(r, 500));
    if (signal.aborted) throw new DOMException('aborted', 'AbortError');
    if (demo === 'error') throw new Error('demo');
    if (demo === 'empty') return { ...SAMPLE_EMPTY, query: q };
    return sampleFor(q, exact);
  }
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}${exact ? '&exact=1' : ''}`, { signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as SearchResponse;
}

export function SearchApp() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlQ = params.get('q')?.trim() ?? '';
  const demo = params.get('demo');
  const exact = params.get('exact') === '1';

  const [state, setState] = useState<State>({ kind: 'idle' });
  const [recent, setRecent] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => setRecent(readRecent()), []);

  const remember = useCallback((q: string) => {
    setRecent((prev) => {
      const next = [q, ...prev.filter((x) => x !== q)].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const run = useCallback(
    async (q: string) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setState({ kind: 'loading', q });
      try {
        const data = await fetchResults(q, exact, demo, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setState({ kind: 'done', q, data });
        remember(q);
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        setState({ kind: 'error', q, message: (e as Error).message });
      }
    },
    [demo, exact, remember],
  );

  // The URL is the source of truth: ?q=... triggers a search (shareable links, back button).
  useEffect(() => {
    if (urlQ) run(urlQ);
    else {
      abortRef.current?.abort();
      setState({ kind: 'idle' });
    }
  }, [urlQ, run]);

  const search = useCallback(
    (q: string) => {
      const sp = new URLSearchParams(params.toString());
      sp.set('q', q);
      sp.delete('exact'); // a new search from the box always gets the spelling help again
      if (q === urlQ && !exact) run(q);
      else router.push(`${pathname}?${sp.toString()}`, { scroll: false });
    },
    [params, pathname, router, run, urlQ, exact],
  );

  const exactHref = (q: string) => {
    const sp = new URLSearchParams(params.toString());
    sp.set('q', q);
    sp.set('exact', '1');
    return `${pathname}?${sp.toString()}`;
  };

  const goHome = () => {
    const sp = new URLSearchParams(params.toString());
    sp.delete('q');
    const s = sp.toString();
    router.push(s ? `${pathname}?${s}` : pathname);
  };

  function clearRecent() {
    setRecent([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {}
  }

  const busy = state.kind === 'loading';
  const hasQuery = state.kind !== 'idle';

  let announce = '';
  if (state.kind === 'loading') announce = `در حال جستجوی «${state.q}» در فروشگاه‌ها`;
  const didYouMean = state.kind === 'done' && !exact ? state.data.didYouMean?.trim() || '' : '';
  if (state.kind === 'done')
    announce = (didYouMean ? `نتیجه برای ${didYouMean}. ` : '') + (state.data.cheapest
      ? `${faDigits(state.data.offers.length)} قیمت پیدا شد. ارزان‌ترین ${faTomanWords(state.data.cheapest.price)}`
      : `برای «${state.q}» قیمتی پیدا نشد`);
  if (state.kind === 'error') announce = 'جستجو انجام نشد';

  return (
    <div className={`app${hasQuery ? ' has-query' : ''}`}>
      <a href="#q" className="skip">
        رفتن به جعبه جستجو
      </a>
      <header className="top">
        <button type="button" className="brand" onClick={goHome} aria-label="ارزان‌یاب، صفحه اول">
          <svg className="brand__mark" viewBox="0 0 48 48" aria-hidden="true">
            <path d="M6 8h18l18 18-16 16L8 24V8Z" fill="var(--tag)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="16" cy="18" r="3.5" fill="var(--bg)" stroke="var(--ink)" strokeWidth="3" />
          </svg>
          <span className="brand__name">ارزان‌یاب</span>
        </button>
        <ThemeToggle />
      </header>

      <main id="main">
        <div className="intro">
          {!hasQuery && (
            <>
              <h1 className="intro__h">ارزان‌ترین قیمت را پیدا کنید</h1>
              <p className="intro__p">یک بار بنویسید؛ ما قیمت را در ترب، دیجی‌کالا، باسلام و اسنپ‌شاپ می‌گردیم. (ایمالز فعلاً غیرفعال است.)</p>
            </>
          )}
          {hasQuery && <h1 className="sr-only">نتیجه جستجوی {didYouMean || state.q}</h1>}
          <SearchBox initial={urlQ} busy={busy} onSearch={search} />

          {!hasQuery && (
            <div className="suggest">
              {recent.length > 0 && (
                <div className="suggest__group">
                  <div className="suggest__head">
                    <h2 className="suggest__h">جستجوهای اخیر شما</h2>
                    <button type="button" className="linkbtn" onClick={clearRecent}>
                      پاک کردن
                    </button>
                  </div>
                  <ul className="chips">
                    {recent.map((r) => (
                      <li key={r}>
                        <button type="button" className="chip chip--recent" onClick={() => search(r)}>
                          {r}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="suggest__group">
                <h2 className="suggest__h">پرجستجوها</h2>
                <ul className="chips">
                  {POPULAR.map((p) => (
                    <li key={p}>
                      <button type="button" className="chip" onClick={() => search(p)}>
                        {p}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        <p className="sr-only" aria-live="polite" role="status">
          {announce}
        </p>

        <div ref={resultsRef} className="results" aria-busy={busy}>
          {state.kind === 'loading' && (
            <>
              <p className="loading-note">در حال گشتن در فروشگاه‌ها… چند ثانیه صبر کنید.</p>
              <ResultsSkeleton />
            </>
          )}

          {state.kind === 'error' && (
            <div className="notice notice--error">
              <h2 className="notice__h">جستجو انجام نشد</h2>
              <p>به سرور ارزان‌یاب وصل نشدیم. اینترنت را بررسی کنید و دوباره دکمه را بزنید.</p>
              <button type="button" className="notice__btn" onClick={() => run(state.q)}>
                دوباره جستجو کن
              </button>
            </div>
          )}

          {didYouMean && state.kind === 'done' && (
            <div className="dym">
              <p className="dym__main">
                نتیجه برای: <b><bdi>{didYouMean}</bdi></b>
              </p>
              <p className="dym__sub">
                <a
                  className="dym__link"
                  href={exactHref(state.q)}
                  onClick={(e) => {
                    e.preventDefault();
                    router.push(exactHref(state.q), { scroll: false });
                  }}
                >
                  جستجوی دقیق <bdi>«{state.q}»</bdi>
                </a>
              </p>
            </div>
          )}

          {state.kind === 'done' && !state.data.offers.length && (
            <div className="notice">
              <h2 className="notice__h">برای «{state.q}» قیمتی پیدا نشد</h2>
              <p>اسم کالا را کوتاه‌تر یا ساده‌تر بنویسید، مثلاً فقط «سامسونگ A55» به جای اسم کامل.</p>
              <SourceStatus sources={state.data.sources} />
            </div>
          )}

          {state.kind === 'done' && state.data.offers.length > 0 && (
            <>
              {!didYouMean && (
                <p className="results__for">
                  {exact ? 'نتیجه دقیق برای' : 'نتیجه برای'} <strong><bdi>«{state.q}»</bdi></strong>
                </p>
              )}
              {state.data.cheapest && <CheapestCard offer={state.data.cheapest} />}
              <BestStores stores={state.data.bestStores} />
              <OfferList offers={state.data.offers} />
              <SourceStatus sources={state.data.sources} />
            </>
          )}
        </div>
      </main>

      <footer className="foot">
        <p>قیمت‌ها از خود فروشگاه‌ها خوانده می‌شود و ممکن است تا لحظه خرید تغییر کند. قبل از پرداخت، قیمت را در صفحه فروشگاه ببینید.</p>
        {demo && <p className="foot__demo">حالت نمایشی: داده‌ها نمونه هستند.</p>}
      </footer>
    </div>
  );
}
