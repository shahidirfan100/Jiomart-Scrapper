# API Discovery

## Target
- Website: https://www.jiomart.com/search?q=mobile
- Goal: Replace HTML parsing with direct JSON API extraction.

## Existing Actor Audit
- Existing actor extracted remote job fields (`title`, `company`, `location`, `date_posted`, `description_html`, `description_text`, `url`).
- Existing implementation was for Remote.co, not Jiomart, and relied on HTML parsing.

## Candidate APIs

### Candidate A (Selected)
- Endpoint: `https://www.jiomart.com/trex/search`
- Method: `POST`
- Auth: No auth token required
- Required body fields: `query`, `visitorId`
- Optional pagination fields: `pageToken`, `pageSize`
- Required headers for stable access:
  - `User-Agent` (real browser-like)
  - `Accept: application/json,text/plain,*/*`
  - `Content-Type: application/json`
  - `Origin: https://www.jiomart.com`
  - `Referer: https://www.jiomart.com/search?q=<keyword>`
- Pagination behavior:
  - Response includes `nextPageToken`
  - Send `pageToken` in next request to fetch following page
- Verified response fields include:
  - `results[].id`
  - `results[].product.title`
  - `results[].product.categories[]`
  - `results[].product.variants[].id`
  - `results[].product.variants[].title`
  - `results[].product.variants[].uri`
  - `results[].product.variants[].brands[]`
  - `results[].product.variants[].images[]`
  - `results[].product.variants[].attributes.*`
  - top-level `totalSize`, `attributionToken`, `nextPageToken`
- Field count: 30+ useful fields after flattening/mapping.

Scoring:
- Returns JSON directly: +30
- Has >15 unique fields: +25
- No auth required: +20
- Has pagination support: +15
- Extends old fields: +10
- Total: 100/100

### Candidate B (Rejected)
- Endpoint: `https://www.jiomart.com/lcat/rest/v1/vertex/search-products`
- Method: GET/POST
- Result: GET returned `403 Access Denied`; POST returned `502 Server Error` in direct calls.
- Reason rejected: not reliably callable via plain HTTP in this environment.

### Candidate C (Rejected)
- Source: HTML parsing and JSON-LD from search pages.
- Reason rejected: less reliable and lower data richness than trex JSON results.

## Why Candidate A Wins
- Stable direct JSON responses with rich product/variant payload.
- Supports pagination tokens for large result sets.
- Works without browser rendering.
- Enables null-free mapped output by selecting only non-empty values.

## Implementation Notes
- Use API-first flow via direct HTTP calls.
- Keep optional Playwright fallback out of default path.
- Remove null/undefined/empty-string fields from each dataset item before push.
