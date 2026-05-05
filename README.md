# Jiomart Product Scraper

Extract comprehensive product search data from Jiomart at scale. Collect pricing, brand, seller, category, and product link data for thousands of items with configurable result limits. Ideal for market research, catalog monitoring, pricing intelligence, and product trend analysis.

---

## Features

- **Keyword-Based Product Search** — Collect product listings using any search keyword.
- **Search URL Support** — Start from a Jiomart search URL and capture matching product data.
- **Rich Product Fields** — Export pricing, discount, seller, category, and media fields.
- **Large-Scale Collection** — Paginate through large result sets with configurable limits.
- **Clean Dataset Output** — Saves structured records with non-empty fields for easier analysis.

---

## Use Cases

### Pricing Intelligence
Track product prices and discounts for specific categories or brands. Monitor shifts in pricing strategy and identify competitive opportunities.

### Assortment Monitoring
Analyze category and brand coverage across search results. Understand how product assortment evolves over time for targeted keywords.

### Seller Analysis
Compare seller presence for the same keyword or product type. Discover top sellers and evaluate seller concentration in key categories.

### Product Research
Build data-backed product research workflows for procurement, merchandising, and catalog planning.

---

## Input Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `keyword` | String | No | `"mobile"` | Search keyword to query products (optional when `startUrl` is provided) |
| `startUrl` | String | No | `"https://www.jiomart.com/search?q=mobile"` | Optional Jiomart search/category/tag URL |
| `pincode` | String | No | `"400001"` | Six-digit Indian pincode used by Jiomart to resolve pricing and availability |
| `results_wanted` | Integer | No | `20` | Maximum number of products to save |
| `max_pages` | Integer | No | `10` | Safety cap for pagination depth |
| `proxyConfiguration` | Object | No | Residential proxy preset | Proxy setup for reliable data collection |

---

## Output Data

Each item in the dataset can include:

| Field | Type | Description |
|-------|------|-------------|
| `keyword` | String | Input keyword used for the result |
| `result_id` | String | Result identifier |
| `product_id` | String | Product or variant ID |
| `product_title` | String | Product title |
| `requested_pincode` | String | Pincode requested in the actor input |
| `resolved_pincode` | String | Pincode actually used after Jiomart validation and fallback handling |
| `brand` | String | Brand name |
| `product_url` | String | Product page URL |
| `slug` | String | Jiomart product slug |
| `image_url` | String | Primary image URL |
| `image_urls` | Array | All available image URLs |
| `category_path` | String | Product category hierarchy |
| `categories` | Array | Category list |
| `department` | String | Top-level Jiomart department |
| `l1_category` | String | Level 1 category |
| `l2_category` | String | Level 2 category |
| `l3_category` | String | Level 3 category |
| `vertical_code` | String | Business vertical code |
| `seller_name` | String | Seller name when available in listing data |
| `seller_type` | String | Jiomart seller type code |
| `selling_price` | Number | Current selling price |
| `mrp` | Number | Maximum retail price |
| `discount_pct` | Number | Discount percentage |
| `currency_code` | String | Price currency code |
| `currency_symbol` | String | Price currency symbol |
| `payment_tag` | String | Listing discount or payment-related promotional tag |
| `product_tag` | String | Product promotional tag |
| `popularity` | Number | Popularity score |
| `item_code` | String | Jiomart item code |
| `sku_code` | String | Jiomart SKU code |
| `sellable` | Boolean | Whether Jiomart marks the item sellable |
| `journey` | String | Jiomart fulfillment journey identifier |
| `sizes` | Array | Available sizes or variants |
| `store_ids` | Array | Store IDs attached to the listing |
| `country_of_origin` | String | Country of origin |
| `rating` | Number | Product rating |
| `tags` | Array | Jiomart tags |
| `matching_variant_count` | Number | Number of variants in the listing payload |

---

## Usage Examples

### Basic Keyword Search

```json
{
	"keyword": "mobile",
	"pincode": "400001",
	"results_wanted": 20
}
```

### Start from Search URL

```json
{
	"startUrl": "https://www.jiomart.com/search?q=smartphone",
	"pincode": "400001",
	"results_wanted": 40
}
```

### Category or Tag URL Collection

```json
{
	"startUrl": "https://www.jiomart.com/c/electronics/mobiles-tablets/320",
	"pincode": "400001",
	"results_wanted": 200,
	"max_pages": 20,
	"proxyConfiguration": {
		"useApifyProxy": true,
		"apifyProxyGroups": ["RESIDENTIAL"]
	}
}
```

---

## Sample Output

```json
{
	"keyword": "mobile",
	"requested_pincode": "400001",
	"resolved_pincode": "400001",
	"result_id": 7625831,
	"product_id": 7625831,
	"product_title": "JioBharat V4 4G Keypad Phone with Safety Shield Feature, JioTV, JioHotstar, JioSaavn, JioPay (UPI & SoundPay), LED Torch, Digital Camera, 1000 mAh Battery, Black, Locked for Jio Network",
	"brand": "JIO BHARAT",
	"product_url": "https://www.jiomart.com/product/jiobharat-v4-4g-keypad-phone-with-jiotv-jiocinema-jiosaavn-jiopay-upi-jiochat-jiophotos-powerful-battery-1000-mah-led-torch-digital-camera-black-locked-for-jionetwork-mfqiiq-7625831",
	"image_url": "https://cdn1.jiomartjcp.com/v2/catalog-cloud/ccprod/original/organization/b004e6cd-8750-4da8-a438-923562b19e57/bulk-asset/unzip/b004e6cd-8750-4da8-a438-923562b19e57/581107377/A17/oT-AP4mor-JioBharat-MP-581107377-i-1.jpg",
	"category_path": "Electronics > Mobiles & Tablets > Mobiles > Feature Phones",
	"vertical_code": "ELECTRONICS",
	"seller_type": "1p",
	"selling_price": 799,
	"mrp": 1999,
	"discount_pct": 60.03,
	"currency_code": "INR",
	"item_code": "581107377",
	"journey": "quickcommerce",
	"matching_variant_count": 0
}
```

---

## Tips for Best Results

### Start with Lower Limits
- Begin with `results_wanted: 20` for quick validation.
- Increase limits after confirming output quality.

### Use Relevant Keywords
- Use focused keywords for cleaner datasets.
- Avoid overly broad terms when you need niche product groups.

### Use Proxies for Stability
- Residential proxies provide the most consistent performance.
- Increase `max_pages` when collecting large result sets like 200 items.

### Always Set a Valid Pincode
- Jiomart search now requires a delivery pincode to resolve product availability and pricing.
- If the requested pincode is rejected, the actor retries with the QA-safe fallback `400001` and records both values in the dataset.

---

## Integrations

Connect dataset output with:

- **Google Sheets** — Build pricing and category dashboards
- **Airtable** — Create searchable product intelligence bases
- **Looker Studio** — Visualize trends and seller distribution
- **Webhooks** — Send fresh data to internal systems
- **Make** — Automate multi-step workflows
- **Zapier** — Trigger downstream business actions

### Export Formats

- **JSON** — API and engineering workflows
- **CSV** — Spreadsheet and BI workflows
- **Excel** — Stakeholder reporting
- **XML** — Legacy system integrations

---

## Frequently Asked Questions

### How many products can I collect?
You can collect large result sets across multiple pages. The practical limit depends on keyword depth, chosen limits, and runtime settings.

### Can I scrape by URL instead of keyword?
Yes. Provide a Jiomart search URL in `startUrl`. The actor can use the query from that URL.

### Why are some fields missing in some records?
Some products simply do not publish every field. The output keeps only non-empty values for cleaner datasets.

### Why does Jiomart need a pincode?
Jiomart now personalizes product availability and pricing by delivery location. The actor uses the provided `pincode` to match the live site behavior.

### Is this suitable for scheduled monitoring?
Yes. This actor is suitable for scheduled runs to track pricing and assortment changes over time.

---

## Support

For issues or feature requests, use the Apify Console issue flow for this actor.

### Resources

- [Apify Documentation](https://docs.apify.com/)
- [Apify API Reference](https://docs.apify.com/api/v2)
- [Scheduling Runs](https://docs.apify.com/platform/schedules)

---

## Legal Notice

This actor is designed for legitimate data collection and analysis use cases. You are responsible for complying with applicable laws, platform terms, and internal data governance requirements when using collected data.
