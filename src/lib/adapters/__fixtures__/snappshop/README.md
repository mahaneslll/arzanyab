# SnappShop fixtures
- `search-headphone.json` — NOT captured by us (SnappShop 403s our US egress). Copied verbatim from the
  open-source project sepehr071/snappshop-mcp (tests/fixtures/search.json, MIT), whose author recorded it from
  `POST https://apix.snappshop.ir/search/v1` in Nov 2026. Treat as third-party/reconstructed. Prices are Toman
  per that project ("prices in Toman, as the site shows them").
- `blocked-403.html` — LIVE capture 2026-12-30 of apix.snappshop.ir answering our US IP with HTTP 403.
