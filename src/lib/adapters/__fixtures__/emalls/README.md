Real responses captured live from the sandbox on 2026-12-30:
- challenge-429.html: GET https://emalls.ir/ -> HTTP 429 browser-verification page (proof-of-work + automation detection, POST /__emalls-verify).
- robots.txt: https://emalls.ir/robots.txt. Disallows /*~skey~ (search results) and /swservice/ (internal API) for every user agent.
No search-result fixture exists: the adapter deliberately does not fetch Emalls search (see emalls.ts).
