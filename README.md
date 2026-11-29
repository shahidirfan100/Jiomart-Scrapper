## What does Jiomart Product Scraper do?

Jiomart Product Scraper collects structured product data from JioMart search, category, and tag pages. Enter a keyword or a public JioMart URL, choose a delivery pincode, and receive product titles, brands, prices, discounts, categories, seller information, ratings, availability signals, and product URLs in an Apify dataset.

This JioMart product scraper is useful for price monitoring, catalog research, assortment analysis, seller comparison, procurement, and ecommerce reporting. Results can be downloaded as JSON, CSV, Excel, XML, or connected to other tools through Apify integrations.

## Why use Jiomart Product Scraper?

- **Price monitoring** - Compare current selling prices, MRP values, and calculated discounts across repeated runs.
- **Catalog research** - Build product datasets for selected keywords, categories, departments, or brands.
- **Seller analysis** - Review seller names, seller types, seller IDs, and product availability signals when JioMart provides them.
- **Location-aware results** - Supply an Indian delivery pincode so pricing and sellability fields reflect the selected location when available.
- **Flexible collection** - Run a keyword search, provide a JioMart URL, or combine a URL with pagination and result limits.
- **Automation-ready output** - Schedule runs, send webhooks, use the Apify API, or export the dataset for analysis.

## What data can you extract from JioMart?

The Actor saves one dataset item per product or product variant returned by JioMart. Fields are omitted when the source does not provide a value.

| Field | Type | Description |
|-------|------|-------------|
| `keyword` | String | Search term used for the dataset item |
| `product_id` | String | JioMart product or variant identifier |
| `product_title` | String | Product name shown in the result |
| `brand` | String | Product brand |
| `product_url` | String | Direct JioMart product page URL |
| `image_url` | String | Primary product image URL |
| `image_urls` | Array | Available product image URLs |
| `category_path` | String | Category hierarchy joined into one path |
| `categories` | Array | Product category names |
| `department` | String | Top-level department |
| `l1_category`, `l2_category`, `l3_category` | String | Category levels when available |
| `vertical_code` | String | JioMart business vertical code |
| `seller_name` | String | Primary seller name when available |
| `seller_names` | Array | Seller names associated with the listing |
| `seller_ids` | Array | Seller identifiers associated with the listing |
| `seller_type` | String | JioMart seller type value |
| `selling_price` | Number | Current selling price |
| `mrp` | Number | Maximum retail price |
| `discount_pct` | Number | Discount percentage calculated from price values |
| `currency_code` | String | Currency code, usually `INR` |
| `currency_symbol` | String | Currency symbol when available |
| `payment_tag` | String | Payment or discount promotion label |
| `product_tag` | String | Product promotion label |
| `rating` | Number | Product rating when published |
| `sellable` | Boolean | Whether the item is marked sellable |
| `journey` | String | JioMart fulfillment journey value |
| `sizes` | Array | Available sizes or variants |
| `store_ids` | Array | Store identifiers attached to the listing |
| `country_of_origin` | String | Product country of origin |
| `tags` | Array | JioMart product tags |
| `matching_variant_count` | Number | Number of matching variants |
| `requested_pincode` | String | Pincode supplied in the input |
| `resolved_pincode` | String | Pincode used for the returned data |
| `page_no` | Number | Result page from which the item was collected |

## How to use Jiomart Product Scraper

1. Open Jiomart Product Scraper in Apify Console.
2. Enter a `keyword`, a JioMart `startUrl`, or both.
3. Set the delivery `pincode` and the maximum number of results.
4. Run the Actor and review the dataset preview.
5. Download the results or connect the dataset to your reporting or automation workflow.

If both `keyword` and `startUrl` are provided, the explicit `keyword` is used. When only `startUrl` is provided, the Actor derives a search term from supported JioMart search, category, or tag URL formats.

## Input Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `keyword` | String | No | - | JioMart search keyword. Takes precedence over `startUrl` when supplied. |
| `startUrl` | String | No | `"https://www.jiomart.com/search?q=mobile"` | Public JioMart search, category, or tag URL. Used when no keyword is supplied. |
| `pincode` | String | No | `"400001"` | Six-digit Indian delivery pincode used for location-aware pricing and availability. |
| `results_wanted` | Integer | No | `20` | Maximum number of products to save. Minimum: `1`. |
| `max_pages` | Integer | No | `10` | Maximum pagination depth. Minimum: `1`. |
| `proxyConfiguration` | Object | No | Apify Residential proxy, country `IN` | JioMart answers Akamai "Access Denied" (HTTP 403) to datacenter IPs and to non-Indian IPs, so the default routes through an Indian residential proxy. |

## Output Data

The default dataset view highlights the keyword, product ID, title, brand, prices, discount, seller, category, vertical, product URL, and image URL. Additional fields listed above are included when JioMart provides them.

## Usage Examples

### Basic Keyword Search

Collect up to 20 mobile products for the default delivery location:

```json
{
  "keyword": "mobile",
  "pincode": "400001",
  "results_wanted": 20
}
```

### Search URL Collection

Start from a public JioMart search URL and collect up to 40 smartphone results:

```json
{
  "startUrl": "https://www.jiomart.com/search?q=smartphone",
  "pincode": "560001",
  "results_wanted": 40,
  "max_pages": 5
}
```

### Category Collection with Apify Proxy

Collect a larger electronics category dataset with an explicit proxy configuration:

```json
{
  "startUrl": "https://www.jiomart.com/c/electronics/mobiles-tablets/320",
  "pincode": "400001",
  "results_wanted": 200,
  "max_pages": 20,
  "proxyConfiguration": {
    "useApifyProxy": true,
    "apifyProxyGroups": ["RESIDENTIAL"],
    "apifyProxyCountry": "IN"
  }
}
```

## Sample Output

One dataset item can look like this:

```json
{
  "keyword": "mobile",
  "requested_pincode": "400001",
  "resolved_pincode": "400001",
  "page_no": 1,
  "result_id": "7625831",
  "product_id": "7625831",
  "product_title": "JioBharat V4 4G Keypad Phone, Black",
  "brand": "JIO BHARAT",
  "product_url": "https://www.jiomart.com/product/jiobharat-v4-4g-keypad-phone-7625831",
  "image_url": "https://cdn1.jiomartjcp.com/product-image.jpg",
  "category_path": "Electronics > Mobiles & Tablets > Mobiles",
  "department": "Electronics",
  "vertical_code": "ELECTRONICS",
  "seller_name": "Reliance Retail",
  "seller_type": "1p",
  "selling_price": 799,
  "mrp": 1999,
  "discount_pct": 60.03,
  "currency_code": "INR",
  "item_code": "581107377",
  "sku_code": "581107377",
  "sellable": true,
  "journey": "quickcommerce",
  "rating": 4.2,
  "matching_variant_count": 0
}
```

## Tips for Best Results

- Start with `results_wanted: 20` to confirm the keyword, pincode, and output quality.
- Use focused keywords such as `wireless earbuds`, `washing machine`, or `face wash` for cleaner datasets.
- Use a valid six-digit Indian pincode because JioMart may vary price and availability by delivery location.
- Increase `max_pages` when requesting several hundred products.
- Keep the default `proxyConfiguration` (Indian residential). JioMart answers Akamai "Access Denied" (HTTP 403) for datacenter and non-Indian IPs on every URL, including the search page.
- Check `requested_pincode` and `resolved_pincode` when location-specific results matter. If JioMart rejects the requested pincode, the Actor may use the default fallback `400001`.
- Treat missing values as source-data limitations. Not every listing publishes seller, rating, size, or stock information.
- Schedule repeat runs to compare price, discount, assortment, and availability changes over time.

## Integrations

- **Google Sheets** - Review prices, categories, and seller coverage in a spreadsheet.
- **Airtable** - Maintain a searchable product catalog or competitor database.
- **Webhooks** - Notify another system when a run completes.
- **Make or Zapier** - Send product records into no-code workflows.
- **Apify API** - Start runs and read dataset items from your own application.

### Export Formats

| Format | Suitable for |
|--------|--------------|
| JSON | APIs, applications, and data pipelines |
| CSV | Spreadsheet analysis and bulk imports |
| Excel | Business reporting and review |
| XML | Systems that require XML feeds |

## Frequently Asked Questions

### Can I scrape JioMart by keyword?

Yes. Provide a `keyword` such as `mobile`, `laptop`, or `grocery` and the Actor collects matching product results.

### Can I use a JioMart URL instead of a keyword?

Yes. Provide a public search, category, or tag URL in `startUrl`. The Actor derives a usable keyword when the URL does not include a search query.

### Why does the Actor fail with "Access Denied" (HTTP 403)?
JioMart blocks datacenter IPs and non-Indian IPs, so such an IP gets Akamai's "Access Denied" page on every URL. The default `proxyConfiguration` uses an Indian Apify Residential proxy, which works; keep it, or point the Actor at your own Indian residential proxy.

### Why does the Actor need a pincode?
JioMart uses delivery location to determine product pricing and availability. The `pincode` input helps associate returned fields with a selected Indian delivery area.

### Why is `resolved_pincode` different from `requested_pincode`?

The requested pincode may be rejected or unavailable for a result request. In that case, the Actor can retry with the fallback pincode and records both values so the location change is visible.

### Can I monitor JioMart prices over time?

Yes. Schedule recurring runs and compare `selling_price`, `mrp`, `discount_pct`, `sellable`, and product assortment between datasets.

### Can I export JioMart data to CSV or Excel?

Yes. Apify datasets can be downloaded in CSV, Excel, JSON, XML, and other supported formats.

### Is this Actor suitable for non-technical users?

Yes. You can configure the inputs in Apify Console, run the Actor, preview the dataset, and download the results without writing code.

### Is collecting JioMart data legal?

You are responsible for using collected data lawfully and complying with applicable laws, JioMart terms, privacy requirements, and any restrictions on commercial or automated access. Collect only data you are permitted to use.

## Related Actors

- [Flipkart Product Scraper 🛒](https://apify.com/shahidirfan/flipkart-product-scraper) - Collect product listings, prices, ratings, availability, and catalog metadata from Flipkart.
- [Namshi Product Scraper](https://apify.com/shahidirfan/namshi-product-scraper) - Collect product listings, prices, discounts, ratings, and stock signals from Namshi.
- [iHerb Product Scraper 🌿](https://apify.com/shahidirfan/iherb-product-scraper) - Collect product pricing, images, reviews, and catalog details from iHerb.

## Support

For issues, missing fields, or feature requests, use the Issues tab on the Jiomart Product Scraper page in Apify Console. Include the input JSON, target URL or keyword, pincode, and a sample of the affected output when reporting a problem.

## Legal Notice

This Actor is intended for legitimate product research, monitoring, and data analysis using publicly available information. You are responsible for complying with applicable laws, JioMart terms, privacy rules, and your organization's data governance requirements.
