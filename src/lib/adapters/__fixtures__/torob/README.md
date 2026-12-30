# Torob fixtures — provenance

| file | source | notes |
|---|---|---|
| `search-samsung.json` | real response of `GET https://api.torob.com/v4/base-product/search/` captured by github.com/sepehr071/torob-mcp (`tests/fixtures/search_mapper.json`) | 2 results, unmodified |
| `search-iphone.json` | real response `GET /v4/base-product/search/?q=iphone&page=0&size=5` captured from an Iranian IP by github.com/siamak/torob-mcp (`fixtures/search.json`, `data` field unwrapped) | trimmed to 5 results upstream |
| `sellers-iphone13pro.json` | real response `GET /v4/base-product/sellers/?prk=57ea65ae-…&list_type=products_info` from github.com/siamak/torob-mcp (`fixtures/product_sellers.json`, `data` unwrapped) | 69 rows trimmed to 3 upstream |
| `bot-page-490.html` | captured live from this sandbox (US egress) on 2026-12-30: HTTP 490, `text/html`, title «آیا شما یک ربات هستید؟‌ \| ترب» (ArCaptcha) | |
| `search-live-headphones.json` | captured live from this sandbox 2026-12-30 via `httpGet` (undici, DEFAULT_HEADERS Chrome UA): `GET /v4/base-product/search/?q=هدفون بلوتوثی&size=10` → HTTP 200 | only `results`, `count`, `next` kept |

Price unit: Toman (`price: 113000000` ↔ `price_text: "از ۱۱۳٫۰۰۰٫۰۰۰ تومان"`). No conversion.
