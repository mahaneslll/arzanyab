'use client';

import { useMemo, useState } from 'react';
import type { Offer, SourceId } from '@/lib/types';
import { discountPercent, faDigits, faNumber } from './fa';
import { SOURCE_META } from './sources';
import { SourceChip } from './SourceChip';

type Sort = 'cheap' | 'relevant';

export function OfferList({ offers }: { offers: Offer[] }) {
  const [sort, setSort] = useState<Sort>('cheap');
  const [only, setOnly] = useState<SourceId | 'all'>('all');

  const sourcesPresent = useMemo(() => {
    const counts = new Map<SourceId, number>();
    for (const o of offers) counts.set(o.source, (counts.get(o.source) ?? 0) + 1);
    return [...counts.entries()];
  }, [offers]);

  const shown = useMemo(() => {
    const list = offers.filter((o) => only === 'all' || o.source === only);
    if (sort === 'cheap') {
      return [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.price - b.price);
    }
    return list;
  }, [offers, sort, only]);

  if (!offers.length) return null;

  return (
    <section className="block" aria-labelledby="offers-h">
      <h2 id="offers-h" className="block__h">
        همه قیمت‌ها <span className="block__count">({faDigits(offers.length)} مورد)</span>
      </h2>

      <div className="controls">
        <fieldset className="seg">
          <legend className="sr-only">ترتیب نمایش</legend>
          <label className={`seg__opt${sort === 'cheap' ? ' is-on' : ''}`}>
            <input type="radio" name="sort" value="cheap" checked={sort === 'cheap'} onChange={() => setSort('cheap')} />
            ارزان‌ترین اول
          </label>
          <label className={`seg__opt${sort === 'relevant' ? ' is-on' : ''}`}>
            <input type="radio" name="sort" value="relevant" checked={sort === 'relevant'} onChange={() => setSort('relevant')} />
            مرتبط‌ترین اول
          </label>
        </fieldset>

        {sourcesPresent.length > 1 && (
          <div className="filters" role="group" aria-label="فقط نتایج این سایت">
            <button type="button" className="filter" aria-pressed={only === 'all'} onClick={() => setOnly('all')}>
              همه سایت‌ها
            </button>
            {sourcesPresent.map(([id, n]) => (
              <button key={id} type="button" className="filter" aria-pressed={only === id} onClick={() => setOnly(id)}>
                {SOURCE_META[id]?.name ?? id} <span className="filter__n">{faDigits(n)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <ul className="offers">
        {shown.map((o, i) => {
          const off = discountPercent(o.price, o.originalPrice);
          return (
            <li key={`${o.source}-${o.url}-${i}`} className={`offer${o.inStock ? '' : ' is-out'}`}>
              <div className="offer__thumb" aria-hidden="true">
                {o.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={o.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
                ) : (
                  <svg viewBox="0 0 24 24" width="30" height="30">
                    <path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Zm0 0L12 12m0 0 8.5-4.5M12 12v9" />
                  </svg>
                )}
              </div>
              <div className="offer__body">
                <p className="offer__title">{o.title}</p>
                <div className="offer__meta">
                  {o.shopName && <span className="offer__shop">{o.shopName}</span>}
                  {o.shopCity && <span>{o.shopCity}</span>}
                  <SourceChip source={o.source} label={o.sourceName} />
                  {!o.inStock && <span className="badge-out">ناموجود</span>}
                </div>
              </div>
              <div className="offer__side">
                <p className="offer__price">
                  {faNumber(o.price)} <span className="offer__unit">تومان</span>
                </p>
                {off && <p className="offer__off">{faDigits(off)}٪ تخفیف</p>}
                <a className="offer__go" href={o.url} target="_blank" rel="noopener noreferrer">
                  دیدن و خرید<span className="sr-only">: {o.title}</span>
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
