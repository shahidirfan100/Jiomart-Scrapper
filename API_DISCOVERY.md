# API Discovery

## Target
- Website: `https://www.jiomart.com/search?q=mobile`
- Goal: Extract Jiomart search results from the current production API without relying on brittle HTML scraping.

## Existing Actor Audit
- The actor was already keyword-driven and URL-driven, but it depended on `POST https://www.jiomart.com/trex/search`.
- As of May 5, 2026, that endpoint returns `404`, which caused successful runs with `0` saved items.

## Selected API
- Primary endpoint: `GET https://www.jiomart.com/service/application/catalog/v1.0/products`
- Fallback endpoint: `GET https://www.jiomart.com/ext/vertex/application/api/v1.0/products`
- Search params:
  - `q`
  - `page_no`
  - `page_size`
- Required headers:
  - `Accept: application/json,text/plain,*/*`
  - `Origin: https://www.jiomart.com`
  - `Referer: https://www.jiomart.com/search?q=<keyword>`
  - `User-Agent: <browser-like>`
  - `x-location-detail: {"pincode":"<6-digit-pincode>","country":"IN"}`
- Auth:
  - No `Authorization` header is required for these web-origin endpoints.
- Pagination:
  - Response includes `page.has_next` and `page.next_id`
  - `page_no` is the reliable control for advancing pages in direct calls
- Verified response shape:
  - `items[]`
  - `page.has_next`
  - `page.next_id`
  - `filters[]`
  - `meta`

## Why This API Wins
- It is the current live Jiomart search contract.
- It returns rich product records directly in JSON.
- It works with plain HTTP requests once the location header is supplied.
- It exposes more useful fields than the old `trex` payload now available to this actor.

## Response Fields Observed
- `items[].uid`
- `items[].name`
- `items[].slug`
- `items[].brand.name`
- `items[].medias[].url`
- `items[].price.effective`
- `items[].price.marked`
- `items[].attributes`
- `items[].hierarchy`
- `items[].categories`
- `items[].sizes`
- `items[].store_ids`
- `items[].tags`
- `items[].country_of_origin`

## Rejected Candidates

### Candidate A
- Endpoint: `POST https://www.jiomart.com/trex/search`
- Result: `404`
- Reason rejected: endpoint is no longer live.

### Candidate B
- Endpoint: `GET https://api.jiomartjcp.com/service/application/catalog/v1.0/products`
- Result: `404`
- Reason rejected: the public site now fronts the catalog API through the web origin instead of the bare API host.

### Candidate C
- Source: raw HTML / SSR page content
- Result: insufficient product records in server-rendered markup
- Reason rejected: lower reliability and lower field coverage than the live JSON API.

## Auto-Healing Notes
- The actor now retries across two working endpoint candidates.
- It normalizes the pincode and retries with the QA-safe fallback pincode `400001` if Jiomart rejects the requested one.
- It logs endpoint and schema drift clearly instead of silently finishing with an empty dataset.
