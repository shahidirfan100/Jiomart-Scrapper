import { Actor, log } from 'apify';
import { Impit } from 'impit';

const PRIMARY_SEARCH_ENDPOINT = 'https://www.jiomart.com/service/application/catalog/v1.0/products';
const FALLBACK_SEARCH_ENDPOINT = 'https://www.jiomart.com/ext/vertex/application/api/v1.0/products';
const SEARCH_ENDPOINTS = [PRIMARY_SEARCH_ENDPOINT, FALLBACK_SEARCH_ENDPOINT];
const DEFAULT_PINCODE = '400001';
const PAGE_SIZE = 30;
// JioMart answers Akamai "Access Denied" (403) to datacenter IPs and to non-Indian residential IPs on this account.
// Mirrors the schema default: Apify Residential, country IN.
const DEFAULT_PROXY_CONFIG = {
    useApifyProxy: true,
    apifyProxyGroups: ['RESIDENTIAL'],
    apifyProxyCountry: 'IN',
};
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

const cleanObject = (value) => {
    if (Array.isArray(value)) {
        const cleaned = value
            .map((item) => cleanObject(item))
            .filter((item) => item !== undefined && item !== null && item !== '');
        return cleaned.length ? cleaned : undefined;
    }

    if (value && typeof value === 'object') {
        const entries = Object.entries(value)
            .map(([key, val]) => [key, cleanObject(val)])
            .filter(([, val]) => val !== undefined && val !== null && val !== '');
        return entries.length ? Object.fromEntries(entries) : undefined;
    }

    return value;
};

const slugToKeyword = (value) => decodeURIComponent(value || '')
    .replace(/\.html?$/i, '')
    .replace(/[+_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const parseKeywordFromStartUrl = (startUrl) => {
    if (!startUrl) return '';

    try {
        const parsed = new URL(startUrl);
        const queryParamKeyword = (
            parsed.searchParams.get('q')
            || parsed.searchParams.get('query')
            || parsed.searchParams.get('search')
            || parsed.searchParams.get('keyword')
            || parsed.searchParams.get('term')
            || ''
        ).trim();

        if (queryParamKeyword) return queryParamKeyword;

        const segments = parsed.pathname
            .split('/')
            .map((segment) => segment.trim())
            .filter(Boolean)
            .filter((segment) => !/^\d+$/.test(segment));

        const ignoreSegments = new Set(['search', 'c', 'cat', 'category', 'tag', 'tags', 'p', 'product']);
        for (let i = segments.length - 1; i >= 0; i--) {
            const segment = segments[i].toLowerCase();
            if (ignoreSegments.has(segment)) continue;
            const keyword = slugToKeyword(segments[i]);
            if (keyword && keyword.length > 1) return keyword;
        }

        return '';
    } catch {
        return '';
    }
};

const normalizePincode = (value) => String(value || '').replace(/\D+/g, '').slice(0, 6);

const buildLocationHeader = (pincode) => JSON.stringify({
    pincode,
    country: 'IN',
});

const buildCategoryPath = (item) => {
    const hierarchy = item?.hierarchy || {};
    const names = [
        hierarchy?.department?.name,
        hierarchy?.l1_category?.name,
        hierarchy?.l2_category?.name,
        hierarchy?.l3_category?.name,
    ].filter(Boolean);

    if (names.length) return names.join(' > ');

    return item?.categories?.map((category) => category?.name).filter(Boolean).join(' > ');
};

const toPriceValue = (value) => {
    if (value === undefined || value === null) return undefined;
    if (typeof value === 'number') return value;
    if (typeof value === 'object') {
        return value?.min ?? value?.max;
    }

    return undefined;
};

const toDiscountPct = (item) => {
    const effective = toPriceValue(item?.price?.effective);
    const marked = toPriceValue(item?.price?.marked);
    if (!effective || !marked || marked <= 0 || marked <= effective) return undefined;
    return Number((((marked - effective) / marked) * 100).toFixed(2));
};

const mapResult = ({ item, keyword, requestedPincode, resolvedPincode, pageNo }) => {
    const hierarchy = item?.hierarchy || {};
    const attributes = item?.attributes || {};
    const productPath = item?.slug ? `/product/${item.slug}` : undefined;

    const record = {
        keyword,
        requested_pincode: requestedPincode,
        resolved_pincode: resolvedPincode,
        page_no: pageNo,
        result_id: item?.uid,
        product_id: item?.uid || attributes?.item_id || item?.item_code || item?.sku_code,
        product_title: item?.name,
        brand: item?.brand?.name,
        product_url: productPath ? `https://www.jiomart.com${productPath}` : undefined,
        slug: item?.slug,
        image_url: item?.medias?.[0]?.url,
        image_urls: item?.medias?.map((media) => media?.url).filter(Boolean),
        category_path: buildCategoryPath(item),
        categories: item?.categories?.map((category) => category?.name).filter(Boolean),
        department: hierarchy?.department?.name,
        l1_category: hierarchy?.l1_category?.name,
        l2_category: hierarchy?.l2_category?.name,
        l3_category: hierarchy?.l3_category?.name,
        vertical_code: attributes['vertical-code'],
        seller_name: item?.seller?.name,
        seller_names: item?.sellers?.map((seller) => seller?.name).filter(Boolean),
        seller_ids: item?.sellers?.map((seller) => seller?.uid).filter(Boolean),
        seller_type: attributes['seller-type'],
        selling_price: toPriceValue(item?.price?.effective),
        mrp: toPriceValue(item?.price?.marked),
        discount_pct: toDiscountPct(item),
        currency_code: item?.price?.currency_code,
        currency_symbol: item?.price?.currency_symbol,
        payment_tag: item?.discount,
        product_tag: item?.teaser_tag,
        popularity: attributes.popularity,
        item_id: attributes.item_id,
        item_code: item?.item_code,
        sku_code: item?.sku_code,
        item_type: item?.item_type,
        sellable: item?.sellable,
        journey: item?.journey,
        sizes: item?.sizes,
        store_ids: item?.store_ids,
        country_of_origin: item?.country_of_origin,
        rating: item?.rating,
        rating_bucket: item?.rating_bucket,
        tags: item?.tags,
        matching_variant_count: Array.isArray(item?.variants) ? item.variants.length : undefined,
        in_stock_variant_count: Array.isArray(item?.instock_variants) ? item.instock_variants.length : undefined,
    };

    return cleanObject(record);
};

// Only endpoint-required headers; impit supplies a coherent browser profile (UA, sec-ch-ua, accept-*).
const buildHeaders = ({ keyword, pincode }) => ({
    Accept: 'application/json',
    Origin: 'https://www.jiomart.com',
    Referer: `https://www.jiomart.com/search?q=${encodeURIComponent(keyword)}`,
    'x-location-detail': buildLocationHeader(pincode),
});

const requestSearchPage = async (client, { endpoint, keyword, pageNo, pincode }) => {
    const url = new URL(endpoint);
    url.searchParams.set('q', keyword);
    url.searchParams.set('page_no', String(pageNo));
    url.searchParams.set('page_size', String(PAGE_SIZE));

    const response = await client.fetch(url, {
        headers: buildHeaders({ keyword, pincode }),
        timeout: 30000,
    });

    return {
        statusCode: response.status,
        headers: response.headers,
        body: await response.text(),
    };
};

// One bounded retry for transient statuses only; 4xx contract errors are never retried.
const requestSearchPageWithRetry = async (client, args) => {
    let response = await requestSearchPage(client, args);
    if (!RETRYABLE_STATUS_CODES.has(response.statusCode)) return response;

    const retryAfter = Number(response.headers?.get?.('retry-after'));
    const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 10000) : 2000;
    log.warning(`HTTP ${response.statusCode} on page ${args.pageNo}; retrying in ${waitMs} ms.`);
    await sleep(waitMs);

    response = await requestSearchPage(client, args);
    return response;
};

const extractItems = (payload) => payload?.items || payload?.products || payload?.results || [];

await Actor.init();

let runFailed = false;

try {
    const input = (await Actor.getInput()) || {};
    const {
        keyword: inputKeyword,
        startUrl,
        pincode: inputPincode = DEFAULT_PINCODE,
        results_wanted: resultsWantedInput = 20,
        max_pages: maxPagesInput = 10,
        proxyConfiguration: proxyConfig,
    } = input;

    const keyword = String(inputKeyword || parseKeywordFromStartUrl(startUrl) || '').trim();
    if (!keyword) {
        throw new Error('Missing required input. Provide keyword or a parseable startUrl (search/category/tag URL).');
    }

    const requestedPincode = normalizePincode(inputPincode) || DEFAULT_PINCODE;
    const pincodeCandidates = requestedPincode === DEFAULT_PINCODE
        ? [DEFAULT_PINCODE]
        : [requestedPincode, DEFAULT_PINCODE];

    const resultsWanted = Math.max(1, Number(resultsWantedInput) || 20);
    const maxPages = Math.max(1, Number(maxPagesInput) || 10);

    let proxyConfiguration;
    try {
        proxyConfiguration = await Actor.createProxyConfiguration(
            proxyConfig && Object.keys(proxyConfig).length ? proxyConfig : DEFAULT_PROXY_CONFIG,
        );
    } catch (error) {
        log.warning(`Apify Proxy is unavailable, running without a proxy: ${error.message}`);
    }

    // One client and one proxy session for the whole run, so TLS/profile and IP stay consistent across pages.
    const proxyUrl = proxyConfiguration ? await proxyConfiguration.newUrl() : undefined;
    const client = new Impit({
        browser: 'chrome',
        ...(proxyUrl ? { proxyUrl } : {}),
    });

    let savedCount = 0;
    let currentPage = 1;
    let resolvedPincode = requestedPincode;
    let usingFallbackPincode = false;
    let blockedReason;
    const seenProductIds = new Set();

    while (savedCount < resultsWanted && currentPage <= maxPages) {
        const remaining = resultsWanted - savedCount;

        let parsed;
        let responseStatus;
        let selectedEndpoint;
        let pageResolvedPincode;

        for (const candidatePincode of pincodeCandidates) {
            for (const endpoint of SEARCH_ENDPOINTS) {
                const response = await requestSearchPageWithRetry(client, {
                    endpoint,
                    keyword,
                    pageNo: currentPage,
                    pincode: candidatePincode,
                });

                responseStatus = response.statusCode;

                if (response.statusCode === 404) {
                    log.warning(`Endpoint returned 404 on page ${currentPage}: ${endpoint}`);
                    continue;
                }

                if (response.statusCode !== 200) {
                    const body = String(response.body || '');
                    if (body.includes('invalid pincode')) {
                        log.warning(`Endpoint rejected pincode ${candidatePincode} on page ${currentPage}: ${endpoint}`);
                        break;
                    }

                    if (response.statusCode === 403 && /Access Denied/i.test(body)) {
                        blockedReason = 'JioMart returned Akamai "Access Denied" (HTTP 403). JioMart blocks datacenter IPs and non-Indian IPs, so the request needs an Indian residential proxy. Keep the default proxyConfiguration (Apify RESIDENTIAL, country IN) or supply your own Indian residential proxy.';
                        log.warning(`Access denied on page ${currentPage}: ${endpoint} (egress IP rejected by Akamai)`);
                        continue;
                    }

                    log.warning(`Endpoint returned ${response.statusCode} on page ${currentPage}: ${endpoint}`);
                    continue;
                }

                let payload;
                try {
                    payload = JSON.parse(response.body);
                } catch {
                    log.warning(`Invalid JSON response on page ${currentPage}: ${endpoint}`);
                    continue;
                }

                const items = extractItems(payload);
                if (!Array.isArray(items)) {
                    const keys = Object.keys(payload || {});
                    log.warning(`Unexpected response shape on page ${currentPage}: ${endpoint}. Keys: ${keys.join(', ')}`);
                    continue;
                }

                parsed = payload;
                selectedEndpoint = endpoint;
                pageResolvedPincode = candidatePincode;
                break;
            }

            if (parsed) break;
        }

        if (!parsed) {
            if (blockedReason) throw new Error(blockedReason);

            if (savedCount === 0) {
                throw new Error(`JioMart returned no usable response (page ${currentPage}, last status ${responseStatus ?? 'n/a'}). Check the request contract in API_DISCOVERY.md.`);
            }

            log.warning(`No usable response on page ${currentPage}. Last status: ${responseStatus ?? 'n/a'}`);
            break;
        }

        if (pageResolvedPincode !== requestedPincode && !usingFallbackPincode) {
            usingFallbackPincode = true;
            log.warning(`Requested pincode ${requestedPincode} was not accepted. Falling back to ${pageResolvedPincode}.`);
        }

        resolvedPincode = pageResolvedPincode;
        const items = extractItems(parsed);
        if (!items.length) {
            log.info(`No results returned on page ${currentPage}. Stopping.`);
            break;
        }

        const mappedItems = [];
        for (const item of items) {
            const mapped = mapResult({
                item,
                keyword,
                requestedPincode,
                resolvedPincode,
                pageNo: currentPage,
            });
            const dedupeKey = mapped?.product_id || mapped?.result_id || item?.slug;

            if (dedupeKey && seenProductIds.has(dedupeKey)) continue;
            if (dedupeKey) seenProductIds.add(dedupeKey);

            if (mapped) mappedItems.push(mapped);
            if (mappedItems.length >= remaining) break;
        }

        if (!mappedItems.length) {
            log.info(`Only duplicate items were returned on page ${currentPage}. Stopping.`);
            break;
        }

        await Actor.pushData(mappedItems);
        savedCount += mappedItems.length;

        log.info(
            `Page ${currentPage} processed via ${selectedEndpoint}: ${mappedItems.length} items saved, total ${savedCount}/${resultsWanted}.`,
        );

        const nextPage = Number(parsed?.page?.next_id || currentPage + 1);
        const hasNextPage = Boolean(parsed?.page?.has_next);
        if (!hasNextPage || !Number.isFinite(nextPage) || nextPage <= currentPage) {
            log.info('No further pages reported by Jiomart. Reached the last page.');
            break;
        }

        currentPage = nextPage;
    }

    log.info(`Finished. Total saved items: ${savedCount}. Resolved pincode: ${resolvedPincode}.`);
} catch (error) {
    runFailed = true;
    log.error(`Run failed: ${error.message}`);
    throw error;
} finally {
    await Actor.exit({ exitCode: runFailed ? 1 : 0 });
}
