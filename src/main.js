import { Actor, log } from 'apify';
import { gotScraping } from 'got-scraping';

const SEARCH_ENDPOINT = 'https://www.jiomart.com/trex/search';
const MAX_API_PAGE_SIZE = 50;
const INTERNAL_PAGE_SIZE = 20;
const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:147.0) Gecko/20100101 Firefox/147.0',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 15.7; rv:147.0) Gecko/20100101 Firefox/147.0',
    'Mozilla/5.0 (X11; Linux x86_64; rv:147.0) Gecko/20100101 Firefox/147.0',
];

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

const attrText = (attrs, key) => attrs?.[key]?.text?.[0];
const attrTexts = (attrs, key) => attrs?.[key]?.text;
const attrNumber = (attrs, key) => attrs?.[key]?.numbers?.[0];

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

        const ignoreSegments = new Set(['search', 'c', 'cat', 'category', 'tag', 'tags', 'p']);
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

const createVisitorId = () => `jm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const getRandomUserAgent = () => USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];

const mapResult = ({ result, keyword }) => {
    const product = result?.product || {};
    const variant = product?.variants?.[0] || {};
    const attributes = variant?.attributes || {};

    const record = {
        keyword,
        result_id: result?.id,
        product_id: variant?.id || product?.attributes?.variant_info?.text?.[0],
        product_title: variant?.title || product?.title,
        brand: variant?.brands?.[0],
        product_url: variant?.uri,
        image_url: variant?.images?.[0]?.uri,
        image_urls: variant?.images?.map((img) => img?.uri).filter(Boolean),
        category_path: product?.categories?.[0],
        categories: product?.categories,
        vertical_code: attrText(attributes, 'vertical_code'),
        seller_name: attrTexts(attributes, 'seller_names')?.[0],
        seller_names: attrTexts(attributes, 'seller_names'),
        seller_ids: attrTexts(attributes, 'seller_ids'),
        selling_price: attrNumber(attributes, 'avg_selling_price'),
        mrp: attrNumber(attributes, 'mrp'),
        discount_pct: attrNumber(attributes, 'avg_discount_pct'),
        payment_tag: attrText(attributes, 'payment_tag'),
        product_tag: attrText(attributes, 'tag'),
        popularity: attrNumber(attributes, 'popularity'),
        is_tradein: attrText(attributes, 'is_tradein'),
        available_at_3p_seller: attrText(attributes, 'available_at_3p_seller'),
        alternate_product_code: attrText(attributes, 'alternate_product_code'),
        matching_variant_count: result?.matchingVariantCount,
    };

    return cleanObject(record);
};

await Actor.init();

try {
    const input = (await Actor.getInput()) || {};
    const {
        keyword: inputKeyword,
        startUrl,
        results_wanted: resultsWantedInput = 20,
        max_pages: maxPagesInput = 10,
        proxyConfiguration: proxyConfig,
    } = input;

    const keyword = String(inputKeyword || parseKeywordFromStartUrl(startUrl) || '').trim();
    if (!keyword) {
        throw new Error('Missing required input. Provide keyword or a parseable startUrl (search/category/tag URL).');
    }

    const resultsWanted = Math.max(1, Number(resultsWantedInput) || 20);
    const maxPages = Math.max(1, Number(maxPagesInput) || 10);
    let visitorId = createVisitorId();

    const proxyConfiguration = proxyConfig
        ? await Actor.createProxyConfiguration(proxyConfig)
        : undefined;

    const searchReferer = `https://www.jiomart.com/search?q=${encodeURIComponent(keyword)}`;
    const refererCandidates = [searchReferer, startUrl, 'https://www.jiomart.com/'].filter(Boolean);

    const requestWithRetry = async ({ payload, proxyUrl }) => {
        let lastResponse;

        for (let attempt = 0; attempt < 3; attempt++) {
            const referer = refererCandidates[attempt % refererCandidates.length];
            const headers = {
                'User-Agent': getRandomUserAgent(),
                Accept: 'application/json,text/plain,*/*',
                'Accept-Language': 'en-US,en;q=0.9',
                'Content-Type': 'application/json',
                Origin: 'https://www.jiomart.com',
                Referer: referer,
            };

            const response = await gotScraping.post(SEARCH_ENDPOINT, {
                headers,
                proxyUrl,
                body: JSON.stringify({ ...payload, visitorId }),
                timeout: { request: 30000 },
            });

            lastResponse = response;
            if (response.statusCode === 200) return response;

            if (response.statusCode === 403 || response.statusCode === 429) {
                visitorId = createVisitorId();
            }

            if (![403, 429, 502].includes(response.statusCode)) {
                return response;
            }
        }

        return lastResponse;
    };

    let savedCount = 0;
    let currentPage = 1;
    let pageToken;
    const seenProductIds = new Set();

    while (savedCount < resultsWanted && currentPage <= maxPages) {
        const remaining = resultsWanted - savedCount;
        const currentPageSize = Math.min(MAX_API_PAGE_SIZE, INTERNAL_PAGE_SIZE, remaining);
        const payload = {
            query: keyword,
            pageSize: currentPageSize,
        };

        if (pageToken) payload.pageToken = pageToken;

        const proxyUrl = proxyConfiguration ? await proxyConfiguration.newUrl() : undefined;

        const response = await requestWithRetry({ payload, proxyUrl });

        if (response.statusCode !== 200) {
            log.warning(`Non-200 response on page ${currentPage}: ${response.statusCode}`);
            break;
        }

        let parsed;
        try {
            parsed = JSON.parse(response.body);
        } catch {
            log.warning(`Invalid JSON response on page ${currentPage}.`);
            break;
        }

        const results = parsed?.results || [];
        if (!results.length) {
            log.info(`No results returned on page ${currentPage}. Stopping.`);
            break;
        }

        const mappedItems = [];
        for (const result of results) {
            const mapped = mapResult({ result, keyword });
            const dedupeKey = mapped?.product_id || mapped?.result_id;

            if (dedupeKey && seenProductIds.has(dedupeKey)) continue;
            if (dedupeKey) seenProductIds.add(dedupeKey);

            if (mapped) mappedItems.push(mapped);
            if (mappedItems.length >= remaining) break;
        }

        if (mappedItems.length) {
            await Actor.pushData(mappedItems);
            savedCount += mappedItems.length;
        }

        log.info(`Page ${currentPage} processed: ${mappedItems.length} items saved, total ${savedCount}/${resultsWanted}.`);

        pageToken = parsed?.nextPageToken;
        if (!pageToken) {
            log.info('No nextPageToken found. Reached the last page.');
            break;
        }

        currentPage++;
    }

    log.info(`Finished. Total saved items: ${savedCount}.`);
} finally {
    await Actor.exit();
}
