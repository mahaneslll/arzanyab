import type { BestStore } from './api-types';
import { faDigits, faNumber, faRating } from './fa';
import { SourceChip } from './SourceChip';

export function BestStores({ stores }: { stores: BestStore[] }) {
  if (!stores.length) return null;
  return (
    <section className="block" aria-labelledby="stores-h">
      <h2 id="stores-h" className="block__h">
        بهترین فروشگاه‌ها
      </h2>
      <p className="block__sub">فروشگاه‌هایی که این کالا را ارزان‌تر می‌فروشند</p>
      <ol className="stores">
        {stores.map((s, i) => (
          <li key={`${s.source}-${s.shopName}`} className="store">
            <span className="store__rank" aria-hidden="true">
              {faDigits(i + 1)}
            </span>
            <div className="store__body">
              <a className="store__name" href={s.url} target="_blank" rel="noopener noreferrer">
                {s.shopName}
              </a>
              <div className="store__meta">
                <SourceChip source={s.source} />
                {typeof s.rating === 'number' && <span>★ {faRating(s.rating)}</span>}
                <span>{faDigits(s.offerCount)} پیشنهاد</span>
              </div>
            </div>
            <div className="store__price">
              <span className="store__from">از</span>
              <span className="store__amount">{faNumber(s.minPrice)}</span>
              <span className="store__unit">تومان</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
