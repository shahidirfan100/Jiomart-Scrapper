# Jiomart API Discovery

## Target
- Website: `https://www.jiomart.com/search?q=mobile`
- Goal: extract Jiomart search results from the live JSON API instead of scraping HTML.

## Access requirement (read this first)
JioMart sits behind Akamai and **only accepts Indian residential IPs**. Everything else gets `403` with an HTML body titled `Access Denied` and an `errors.edgesuite.net` reference, on every URL including the HTML search page. That makes it an egress-IP requirement, not a header or fingerprint problem.

Measured 2026-11-29 from the actor owner's Apify account:

| Egress | Result |
|---|---|
| No proxy / this repo's machine (Pakistan ISP) | 403 Access Denied |
| Apify datacenter proxy, `countryCode: IN` | proxy tunnel fails, no response |
| Apify RESIDENTIAL, no country pin | 403 Access Denied (3 of 3 runs) |
| Apify RESIDENTIAL, `countryCode: US` | 403 Access Denied |
| Apify RESIDENTIAL, `countryCode: IN` | 200 with `items[]` |

Delivery location comes from the `x-location-detail` pincode header, not from the IP, so the Indian exit IP does not change the prices returned for the requested pincode.

## Selected API
- Primary endpoint: `GET https://www.jiomart.com/service/application/catalog/v1.0/products`
- Fallback endpoint: `GET https://www.jiomart.com/ext/vertex/application/api/v1.0/products`
- Search params: `q`, `page_no`, `page_size` (30 requested; the server may return fewer items per page)
- Required headers:
  - `Accept: application/json`
  - `Origin: https://www.jiomart.com`
  - `Referer: https://www.jiomart.com/search?q=<keyword>`
  - `x-location-detail: {"pincode":"<6-digit-pincode>","country":"IN"}`
- Auth: no `Authorization` header for these web-origin endpoints.
- Browser-fingerprint headers (`User-Agent`, `sec-ch-ua*`, `Accept-Language`) are left to the HTTP client so TLS/profile and headers stay coherent.

## Flow and single points of failure
1. Resolve input: keyword (wins) else keyword parsed from `startUrl`; pincode normalized; proxy built.
2. Create one proxy session and one HTTP client for the whole run (impit, `browser: 'chrome'`).
3. Request page 1 from the primary endpoint, then the fallback endpoint, for the requested pincode, then for the fallback pincode `400001`.
4. Parse `items[]`, map and push the batch, read `page.has_next` / `page.next_id`.
5. Repeat until `results_wanted` or `max_pages` is reached, or `has_next` is false.

Single points of failure:
- **Egress country** - a datacenter or non-Indian IP fails everything; no header change helps.
- **`x-location-detail`** - without it the catalog answers without location-specific pricing.
- **Endpoint path** - both paths are Jiomart-internal and can disappear; a 404 on both is a contract drift signal.
- **`page.next_id`** - pagination follows it; if it repeats or goes backwards the loop stops.

## Verified response shape
- `items[]`, `page.has_next`, `page.next_id`, `filters[]`, `meta`
- Item fields used: `uid`, `name`, `slug`, `brand.name`, `medias[].url`, `price.effective`, `price.marked`, `attributes`, `hierarchy`, `categories`, `sizes`, `store_ids`, `tags`, `country_of_origin`

## Failure protocol
1. `403` + `Access Denied` body -> report the Indian-residential-proxy requirement and fail the run. Never retry it.
2. `404` on both endpoints -> endpoint contract changed; re-discover with `search-api` and update this file.
3. `429` / `5xx` -> one bounded retry honoring `Retry-After` (capped at 10 s), then continue.
4. `200` with unparseable body or no `items` array -> log the keys received; fail the run if no item was saved yet.
5. Non-200 pincode rejection with `invalid pincode` in the body -> retry once with `400001`.

## Failure log

### 2026-11-29 - run `U6GwJSqZzZGVqi52m`: 0 items, SUCCEEDED
- Log: both endpoints `403` on page 1, then "Finished. Total saved items: 0."
- Cause: no proxy configured, run egress was not in India. Akamai geo block.
- Also a reporting bug: the actor finished with status SUCCEEDED and an empty dataset.
- Fix: default `proxyConfiguration` is Apify RESIDENTIAL in India; `403 Access Denied` now fails the run with an actionable message and non-zero exit code. Later pages that fail after items were saved still keep the partial dataset.

### 2026-05-05 - legacy `POST /trex/search`
- Result: `404`. Replaced by the catalog endpoints above.

### Rejected candidates
- `GET https://api.jiomartjcp.com/service/application/catalog/v1.0/products` - `404`; the site fronts the catalog through the web origin.
- Raw HTML / SSR page content - insufficient product records and lower field coverage than the JSON API.
