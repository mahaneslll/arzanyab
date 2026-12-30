import type { Offer } from '@/lib/types';
import { discountPercent, faDigits, faNumber, faRating } from './fa';
import { SourceChip } from './SourceChip';

export function CheapestCard({ offer }: { offer: Offer }) {
  const off = discountPercent(offer.price, offer.originalPrice);
  const shop = offer.shopName ?? offer.sourceName;
  return (
    <section className="tag" aria-labelledby="cheapest-h">
      <span className="tag__hole" aria-hidden="true" />
      <h2 id="cheapest-h" className="tag__kicker">
        ارزان‌ترین قیمت
      </h2>
      <p className="tag__price">
        <span className="tag__amount">{faNumber(offer.price)}</span>
        <span className="tag__unit">تومان</span>
      </p>
      {off && offer.originalPrice && (
        <p className="tag__was">
          قیمت قبل <s>{faNumber(offer.originalPrice)}</s>، {faDigits(off)}٪ تخفیف
        </p>
      )}
      <p className="tag__title">{offer.title}</p>
      <div className="tag__shop">
        <span className="tag__shopname">{shop}</span>
        {offer.shopCity && <span className="tag__meta">{offer.shopCity}</span>}
        {typeof offer.shopRating === 'number' && (
          <span className="tag__meta" aria-label={`امتیاز ${faRating(offer.shopRating)} از ۵`}>
            ★ {faRating(offer.shopRating)}
          </span>
        )}
        <SourceChip source={offer.source} label={`از ${offer.sourceName}`} />
      </div>
      <a className="tag__buy" href={offer.url} target="_blank" rel="noopener noreferrer">
        خرید از این فروشگاه
        <span className="sr-only"> (در صفحه جدید باز می‌شود)</span>
      </a>
    </section>
  );
}
