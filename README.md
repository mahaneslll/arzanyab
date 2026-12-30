<div dir="rtl">

**فارسی** | [English](#arzanyab-english)

# ارزان‌یاب 🛒

**ارزان‌ترین قیمت یک کالا را هم‌زمان از چند فروشگاه اینترنتی ایران پیدا کنید.**
یک کادر جستجو، نوشته‌های درشت، و ارزان‌ترین پیشنهاد در بالای صفحه — طوری ساخته شده که پدر و مادرها هم راحت از آن استفاده کنند.

![نمای برنامه](docs/screenshot.png)

## ویژگی‌ها

- جستجوی هم‌زمان در **ترب، دیجی‌کالا، باسلام و اسنپ‌شاپ** (ایمالز به‌خاطر robots.txt/شرایط استفاده فعلاً غیرفعال است؛ آداپتورش در کد هست ولی درخواستی نمی‌فرستد)
- نمایش **ارزان‌ترین پیشنهاد موجود** و **بهترین فروشگاه‌ها** (بر اساس قیمت، امتیاز، موجودی و تعداد پیشنهاد)
- رابط فارسی و راست‌به‌چپ، با متن درشت و ساده
- یکسان‌سازی متن فارسی (ي/ی، ك/ک، نیم‌فاصله، ارقام فارسی و عربی) برای تطبیق بهتر
- حذف نتایج نامربوط و لوازم جانبی ارزان (مثلاً قاب گوشی وقتی دنبال خود گوشی هستید)
- نمایش وضعیت هر منبع (موفق / مسدود / خطا / تمام شدن زمان)
- کش ۱۰ دقیقه‌ای و محدودیت تعداد درخواست برای هر IP
- **بدون نیاز به هیچ کلید API**؛ همه چیز سمت سرور انجام می‌شود
- اجرای ساده با Docker

## چطور کار می‌کند

```mermaid
flowchart LR
  U[کاربر / مرورگر] -->|GET /api/search?q=| R[Route سرور Next.js]
  R --> C{کش ۱۰ دقیقه‌ای}
  C -->|موجود| U
  C -->|نبود| A[aggregate]
  A -->|موازی، حداکثر ۷ ثانیه| T[ترب]
  A --> D[دیجی‌کالا]
  A --> E[ایمالز]
  A --> B[باسلام]
  A --> S[اسنپ‌شاپ]
  T & D & E & B & S --> F[فیلتر ارتباط + حذف قیمت‌های پرت + حذف تکراری]
  F --> O[مرتب‌سازی بر اساس قیمت + رتبه‌بندی فروشگاه‌ها]
  O --> U
```

هر فروشگاه یک «آداپتور» دارد که نتایج را به قالب مشترک `Offer` (قیمت به **تومان**) تبدیل می‌کند. اگر منبعی کند باشد یا مسدود کند، بقیه منتظر نمی‌مانند و نتیجه با منابع موفق نمایش داده می‌شود.

## اجرا روی کامپیوتر خودتان

پیش‌نیاز: Node.js نسخه ۲۲ یا بالاتر

```bash
git clone https://github.com/mahaneslll/arzanyab.git
cd arzanyab
npm install
cp .env.example .env      # اگر خارج از ایران هستید SCRAPER_PROXY را پر کنید
npm run dev               # http://localhost:3000
```

آزمایش سریع منابع از خط فرمان:

```bash
npm run probe -- "گوشی سامسونگ A55"
```

اجرای تست‌ها: `npm test`

## اجرا با Docker

```bash
cp .env.example .env
docker compose up -d --build
# http://localhost:3000
```

## راه‌اندازی روی سرور

فروشگاه‌های ایرانی معمولاً درخواست‌هایی را که از **IP خارج از ایران** می‌آیند مسدود می‌کنند (مثلاً ترب صفحهٔ ضدربات برمی‌گرداند و اسنپ‌شاپ پیام «دسترسی محدود» می‌دهد). دو راه دارید:

1. **سرور مجازی (VPS) داخل ایران** — مثل ابرآروان (ArvanCloud) یا پارس‌پک (ParsPack). Docker را نصب کنید، مخزن را clone کنید و `docker compose up -d --build` بزنید. برای HTTPS یک Nginx یا Caddy جلوی پورت ۳۰۰۰ بگذارید.
2. **سرور خارج از ایران + پراکسی ایرانی** — متغیر `SCRAPER_PROXY` را در `.env` تنظیم کنید:
   `SCRAPER_PROXY=http://user:pass@host:port`
   فقط درخواست‌های سمت سرور به فروشگاه‌ها از این پراکسی عبور می‌کنند.

## نکتهٔ حقوقی و اخلاقی

- این پروژه فقط برای مقایسهٔ قیمت شخصی و آموزشی است و با هیچ‌کدام از فروشگاه‌ها ارتباط رسمی ندارد.
- لطفاً **قوانین استفاده (ToS) و robots.txt** هر سایت را رعایت کنید.
- برنامه با **کش ۱۰ دقیقه‌ای**، محدودیت درخواست برای هر IP و تعداد کم درخواست طراحی شده تا باری روی فروشگاه‌ها نگذارد. این محدودیت‌ها را برای استخراج انبوه داده برندارید.
- قیمت‌ها ممکن است با سایت اصلی اختلاف داشته باشند؛ پیش از خرید، قیمت نهایی را در خود فروشگاه بررسی کنید.

## افزودن یک فروشگاه جدید

۱. شناسهٔ منبع را به `SourceId` در `src/lib/types.ts` اضافه کنید.
۲. فایل `src/lib/adapters/<id>.ts` بسازید که `export const <id>Adapter: SourceAdapter` را صادر کند:

```ts
import type { SourceAdapter, Offer } from '../types';
import { SourceBlockedError } from '../types';
import { httpGet } from '../http';

export const myshopAdapter: SourceAdapter = {
  id: 'myshop', name: 'فروشگاه من', homepage: 'https://myshop.ir',
  async search(query, { signal, limit }) {
    const res = await httpGet(`https://myshop.ir/api/search?q=${encodeURIComponent(query)}`, { signal });
    if (res.status === 403 || res.status === 490) throw new SourceBlockedError('myshop', res.status);
    const data = JSON.parse(res.text);
    return data.items.slice(0, limit).map((it: any): Offer => ({
      source: 'myshop', sourceName: 'فروشگاه من', title: it.title,
      price: Math.round(it.price_rial / 10),   // همیشه تومان
      url: it.url, image: it.image, inStock: it.available,
    }));
  },
};
```

۳. آن را در `src/lib/adapters/index.ts` به آرایهٔ `adapters` اضافه کنید.
۴. یک نمونه پاسخ واقعی در `src/lib/adapters/__fixtures__/<id>/` ذخیره کنید و تست `tests/<id>.test.ts` بنویسید که بدون اینترنت آن را تجزیه کند.

قواعد: قیمت عدد صحیح به تومان؛ آدرس‌ها کامل (absolute)؛ هنگام مسدود شدن `SourceBlockedError` پرتاب کنید؛ به `signal` احترام بگذارید.

## نقشهٔ راه

- [ ] منابع بیشتر (بانی‌مد، تکنولایف، …)
- [ ] گروه‌بندی پیشنهادهای یک کالا از فروشگاه‌های مختلف
- [ ] نمودار تاریخچهٔ قیمت و هشدار کاهش قیمت
- [ ] کش مشترک (Redis) برای چند نسخه از سرور
- [ ] نسخهٔ PWA قابل نصب روی گوشی

## مجوز

MIT — فایل [LICENSE](LICENSE) را ببینید.

</div>

---

# Arzanyab (English)

[فارسی](#) | **English**

**Find the cheapest price for a product across Iranian online stores at once.**
One search box, large text, and the cheapest offer at the top — designed to be usable by non-technical and older users.

![Screenshot](docs/screenshot.png)

## Features

- Parallel search across **Torob, Digikala, Basalam and SnappShop** (Emalls is currently disabled for robots.txt/ToS reasons; its adapter stays in the code but makes no requests)
- Shows the **cheapest in-stock offer** and **best stores** (scored by price, rating, stock and offer count)
- Persian RTL UI with large, simple typography
- Persian text normalization (ي→ی, ك→ک, ZWNJ, Persian/Arabic digits) for matching
- Drops irrelevant results and cheap accessory outliers (e.g. a phone case when you searched for the phone)
- Per-source status (ok / blocked / error / timeout)
- 10-minute in-memory cache and per-IP rate limiting
- **No API keys required** — everything runs server-side
- One-command Docker deployment

## How it works

```mermaid
flowchart LR
  U[Browser] -->|GET /api/search?q=| R[Next.js route handler]
  R --> C{10-min LRU cache}
  C -->|hit| U
  C -->|miss| A[aggregate]
  A -->|parallel, 7s per source| T[Torob]
  A --> D[Digikala]
  A --> E[Emalls]
  A --> B[Basalam]
  A --> S[SnappShop]
  T & D & E & B & S --> F[relevance filter + outlier drop + dedup]
  F --> O[sort by price + rank stores]
  O --> U
```

Each store has an **adapter** that maps its response to the shared `Offer` shape (prices in integer **Toman**). Adapters run with `Promise.allSettled`, a per-source timeout (7 s) and an overall deadline (9 s); a slow or blocked source never holds up the others.

**Filtering** (`src/lib/aggregate.ts`, deliberately simple):
1. drop offers with price ≤ 0 or no URL;
2. keep offers whose normalized title contains at least 50% of the query tokens, and every model-code token (letters+digits, e.g. `a55`);
3. drop accessory listings (titles containing قاب, کاور, کیف, گلس, شارژر, case, cover… — list in `ACCESSORY_WORDS`) unless the query itself contains such a word;
4. with ≥ 3 offers, drop prices below 25% of the median.

Offers are deduplicated by source + canonical URL (tracking params stripped), then sorted in-stock first, price ascending.
Store score = 0.5 × (cheapest overall / store min price) + 0.2 × rating/5 (unknown = 0.6) + 0.2 × in stock + 0.1 × min(offers, 3)/3.

### API

`GET /api/search?q=<2–80 chars>` →
`{ query, offers[], cheapest, bestStores[], sources: [{ id, name, status, count, ms }], tookMs, cached }`
Errors: `400` invalid query, `429` rate limited (with `Retry-After`). Responses carry `Cache-Control: s-maxage=300`.

## Run locally

Requires Node.js 22+.

```bash
git clone https://github.com/mahaneslll/arzanyab.git
cd arzanyab
npm install
cp .env.example .env      # set SCRAPER_PROXY if you are outside Iran
npm run dev               # http://localhost:3000
npm test                  # unit tests (offline fixtures)
npm run probe -- "گوشی سامسونگ A55"   # live per-source status table + top 10 offers
```

## Docker

```bash
cp .env.example .env
docker compose up -d --build   # http://localhost:3000
```

The image is a multi-stage `node:22-alpine` build using Next.js `output: 'standalone'`, running as a non-root user.

## Deploying

Iranian shops typically block **non-Iranian IPs** (Torob serves a bot page, SnappShop returns 403 "restricted access", Digikala's API returns empty redirects). Either:

1. **Deploy on an Iranian VPS** (e.g. ArvanCloud, ParsPack): install Docker, clone, `docker compose up -d --build`, put Nginx/Caddy in front for HTTPS; or
2. **Deploy anywhere and set `SCRAPER_PROXY`** to an Iranian HTTP(S) egress proxy: `SCRAPER_PROXY=http://user:pass@host:port`. Only server-side requests to the shops go through it.

## Legal & ethics

- For personal/educational price comparison. Not affiliated with any of the stores.
- Respect each site's **Terms of Service and robots.txt**.
- Built to be gentle: 10-minute caching, per-IP rate limiting, low request volume, one request per source per search. Don't remove these to bulk-scrape.
- Prices may differ from the store; always confirm the final price on the store's site before buying.

## Adding a new source

1. Add the id to `SourceId` in `src/lib/types.ts`.
2. Create `src/lib/adapters/<id>.ts` exporting `export const <id>Adapter: SourceAdapter` (see the Persian section above for a full example). Contract:
   - `search(query, { signal, limit })` returns `Offer[]` with integer **Toman** prices (divide Rial by 10) and absolute URLs;
   - throw `SourceBlockedError(id, status)` on bot/geo blocks (403, 490, captcha pages) so the UI shows "blocked";
   - honor `signal` (use `httpGet`/`httpPostJson` from `src/lib/http.ts`, which also apply `SCRAPER_PROXY`).
3. Register it in `src/lib/adapters/index.ts`.
4. Save a real response under `src/lib/adapters/__fixtures__/<id>/` and add an offline parser test `tests/<id>.test.ts`.

## Roadmap

- [ ] More sources (Banimode, Technolife, …)
- [ ] Group offers for the same product across stores
- [ ] Price history chart and price-drop alerts
- [ ] Shared cache (Redis) for multi-instance deployments
- [ ] Installable PWA

## License

MIT — see [LICENSE](LICENSE).


> **Rate limiting / `TRUST_PROXY`:** `x-forwarded-for` is only trusted when `TRUST_PROXY=1` — set it only behind a reverse proxy (nginx/Caddy/Cloudflare) that sets the header itself; otherwise clients could spoof it to bypass the per-IP limit.
