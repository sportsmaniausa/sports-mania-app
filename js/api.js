// Data layer: Shopify Storefront API (GraphQL). Read-only catalog calls plus the buyer's own cart.
// The app never talks to the Admin API and never writes product data.
import { CONFIG } from './config.js';

const ENDPOINT = `https://${CONFIG.shopDomain}/api/${CONFIG.apiVersion}/graphql.json`;
const cache = new Map();

export class ApiError extends Error {
  constructor(message, { offline = false } = {}) {
    super(message);
    this.offline = offline;
  }
}

async function request(query, variables, attempt = 0) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  let res;
  try {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (CONFIG.storefrontToken) headers['X-Shopify-Storefront-Access-Token'] = CONFIG.storefrontToken;
    res = await fetch(ENDPOINT, { method: 'POST', headers, body: JSON.stringify({ query, variables }), signal: ctrl.signal });
  } catch (err) {
    throw new ApiError(navigator.onLine === false ? "You're offline." : "Can't reach the store right now.", { offline: true });
  } finally {
    clearTimeout(timer);
  }
  if ((res.status === 429 || res.status >= 500) && attempt < 2) {
    await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    return request(query, variables, attempt + 1);
  }
  if (!res.ok) throw new ApiError(`The store returned an error (${res.status}).`);
  const json = await res.json();
  if (json.errors?.length && !json.data) {
    if (json.errors.some((e) => e.extensions?.code === 'THROTTLED') && attempt < 2) {
      await new Promise((r) => setTimeout(r, 1000));
      return request(query, variables, attempt + 1);
    }
    throw new ApiError(json.errors[0].message || 'The store returned an error.');
  }
  return json.data;
}

// ttl > 0 caches the response in memory so going back to a screen is instant.
export function gql(query, variables = {}, ttl = 0) {
  if (!ttl) return request(query, variables);
  const key = query + JSON.stringify(variables);
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.promise;
  const promise = request(query, variables);
  cache.set(key, { exp: Date.now() + ttl, promise });
  promise.catch(() => cache.delete(key));
  return promise;
}

const MIN = 60 * 1000;
const safeHandle = (h) => String(h).toLowerCase().replace(/[^a-z0-9-]/g, '');

const CARD = `fragment Card on Product {
  id handle title vendor productType availableForSale publishedAt
  featuredImage { url altText }
  priceRange { minVariantPrice { amount } maxVariantPrice { amount } }
  compareAtPriceRange { maxVariantPrice { amount } }
}`;

export const SORTS = {
  featured: { label: 'Featured', sortKey: 'COLLECTION_DEFAULT', reverse: false },
  best: { label: 'Best selling', sortKey: 'BEST_SELLING', reverse: false },
  new: { label: 'Newest', sortKey: 'CREATED', reverse: true },
  'price-asc': { label: 'Price: low to high', sortKey: 'PRICE', reverse: false },
  'price-desc': { label: 'Price: high to low', sortKey: 'PRICE', reverse: true },
};

export async function getCollection(handle, { after = null, sort = 'featured', filters = [], first = CONFIG.pageSize } = {}) {
  const s = SORTS[sort] || SORTS.featured;
  const data = await gql(
    `query Collection($handle: String!, $first: Int!, $after: String, $sortKey: ProductCollectionSortKeys, $reverse: Boolean, $filters: [ProductFilter!]) {
      collection(handle: $handle) {
        id handle title description
        products(first: $first, after: $after, sortKey: $sortKey, reverse: $reverse, filters: $filters) {
          pageInfo { hasNextPage endCursor }
          filters { id label type values { id label count input } }
          nodes { ...Card }
        }
      }
    } ${CARD}`,
    { handle, first, after, sortKey: s.sortKey, reverse: s.reverse, filters },
    5 * MIN,
  );
  return data.collection;
}

// A short, in-stock product row for the home screen.
export async function getRail(handle, { sort = 'new', first = 12 } = {}) {
  const c = await getCollection(handle, { sort, first, filters: [{ available: true }] });
  return c ? c.products.nodes : [];
}

export async function getProduct(handle) {
  const data = await gql(
    `query Product($handle: String!) {
      product(handle: $handle) {
        id handle title vendor productType descriptionHtml availableForSale publishedAt onlineStoreUrl
        featuredImage { url altText }
        priceRange { minVariantPrice { amount } maxVariantPrice { amount } }
        compareAtPriceRange { maxVariantPrice { amount } }
        options { name optionValues { name } }
        images(first: 12) { nodes { url altText width height } }
        variants(first: 100) {
          nodes { id title sku availableForSale price { amount } compareAtPrice { amount } image { url } selectedOptions { name value } }
        }
        collections(first: 30) { nodes { handle } }
      }
    }`,
    { handle },
    5 * MIN,
  );
  return data.product;
}

export async function getRecommendations(handle) {
  try {
    const data = await gql(
      `query Recs($handle: String!) { productRecommendations(productHandle: $handle) { ...Card } } ${CARD}`,
      { handle },
      10 * MIN,
    );
    return (data.productRecommendations || []).filter((p) => p.availableForSale).slice(0, 12);
  } catch {
    return [];
  }
}

export async function predictive(query) {
  const data = await gql(
    `query Predictive($q: String!) {
      predictiveSearch(query: $q, limit: 6, limitScope: EACH, types: [PRODUCT, COLLECTION, QUERY]) {
        queries { text }
        collections { handle title }
        products { ...Card }
      }
    } ${CARD}`,
    { q: query },
    2 * MIN,
  );
  return data.predictiveSearch;
}

export const SEARCH_SORTS = {
  relevance: { label: 'Best match', sortKey: 'RELEVANCE', reverse: false },
  'price-asc': { label: 'Price: low to high', sortKey: 'PRICE', reverse: false },
  'price-desc': { label: 'Price: high to low', sortKey: 'PRICE', reverse: true },
};

export async function searchProducts(query, { after = null, sort = 'relevance', filters = [], first = CONFIG.pageSize } = {}) {
  const s = SEARCH_SORTS[sort] || SEARCH_SORTS.relevance;
  const data = await gql(
    `query Search($q: String!, $first: Int!, $after: String, $sortKey: SearchSortKeys, $reverse: Boolean, $filters: [ProductFilter!]) {
      search(query: $q, first: $first, after: $after, types: [PRODUCT], sortKey: $sortKey, reverse: $reverse, productFilters: $filters, unavailableProducts: LAST) {
        totalCount
        pageInfo { hasNextPage endCursor }
        productFilters { id label type values { id label count input } }
        nodes { ... on Product { ...Card } }
      }
    } ${CARD}`,
    { q: query, first, after, sortKey: s.sortKey, reverse: s.reverse, filters },
    5 * MIN,
  );
  return data.search;
}

// Fresh price and stock for saved favorites. One request for up to 60 products.
export async function getProductsByHandles(handles) {
  const list = handles.map(safeHandle).filter(Boolean).slice(0, 60);
  if (!list.length) return [];
  const body = list.map((h, i) => `p${i}: product(handle: ${JSON.stringify(h)}) { ...Card }`).join('\n');
  const data = await gql(`query Favorites { ${body} } ${CARD}`, {}, 2 * MIN);
  return list.map((_, i) => data[`p${i}`]).filter(Boolean);
}

// One best-selling product image per collection, used as the department tile picture.
export async function getTileImages(handles) {
  const list = handles.map(safeHandle).filter(Boolean);
  const body = list
    .map((h, i) => `c${i}: collection(handle: ${JSON.stringify(h)}) { products(first: 1, sortKey: BEST_SELLING, filters: [{ available: true }]) { nodes { featuredImage { url } } } }`)
    .join('\n');
  try {
    const data = await gql(`query Tiles { ${body} }`, {}, 60 * MIN);
    const out = {};
    list.forEach((h, i) => { out[h] = data[`c${i}`]?.products?.nodes?.[0]?.featuredImage?.url || null; });
    return out;
  } catch {
    return {};
  }
}

// Every published collection handle and title. Cached on the device for 24 hours.
// The app uses it to find each team's sub-collections (hats, kids, and so on) without hardcoding them.
export async function getCollectionsIndex() {
  const KEY = 'smapp:v1:collections';
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.exp > Date.now()) return saved.items;
  } catch { /* fall through and refetch */ }
  const items = [];
  let after = null;
  for (let page = 0; page < 6; page++) {
    const data = await gql(
      `query Collections($after: String) { collections(first: 250, after: $after) { pageInfo { hasNextPage endCursor } nodes { handle title } } }`,
      { after },
    );
    items.push(...data.collections.nodes.map((c) => ({ handle: c.handle, title: c.title })));
    if (!data.collections.pageInfo.hasNextPage) break;
    after = data.collections.pageInfo.endCursor;
  }
  try { localStorage.setItem(KEY, JSON.stringify({ exp: Date.now() + 24 * 60 * MIN, items })); } catch { /* storage full or blocked */ }
  return items;
}

export async function getShop() {
  try {
    const data = await gql(`query Shop { shop { name paymentSettings { supportedDigitalWallets acceptedCardBrands } } }`, {}, 60 * MIN);
    return data.shop;
  } catch {
    return null;
  }
}

// ---------- Cart ----------
const CART = `fragment CartFields on Cart {
  id checkoutUrl totalQuantity
  cost { subtotalAmount { amount } }
  lines(first: 100) {
    nodes {
      id quantity
      cost { totalAmount { amount } }
      merchandise {
        ... on ProductVariant {
          id title availableForSale
          image { url altText }
          price { amount }
          compareAtPrice { amount }
          selectedOptions { name value }
          product { handle title vendor }
        }
      }
    }
  }
}`;

function cartResult(payload) {
  const err = payload?.userErrors?.[0];
  if (err) throw new ApiError(err.message);
  return payload?.cart || null;
}

export async function cartGet(id) {
  const data = await gql(`query Cart($id: ID!) { cart(id: $id) { ...CartFields } } ${CART}`, { id });
  return data.cart;
}

export async function cartCreate(lines) {
  const input = { lines };
  if (CONFIG.tagOrders) input.attributes = [{ key: '_source', value: 'Sports Mania app' }];
  const data = await gql(
    `mutation CartCreate($input: CartInput!) { cartCreate(input: $input) { cart { ...CartFields } userErrors { field message } } } ${CART}`,
    { input },
  );
  return cartResult(data.cartCreate);
}

export async function cartLinesAdd(cartId, lines) {
  const data = await gql(
    `mutation CartAdd($cartId: ID!, $lines: [CartLineInput!]!) { cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ...CartFields } userErrors { field message } } } ${CART}`,
    { cartId, lines },
  );
  return cartResult(data.cartLinesAdd);
}

export async function cartLinesUpdate(cartId, lines) {
  const data = await gql(
    `mutation CartUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) { cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ...CartFields } userErrors { field message } } } ${CART}`,
    { cartId, lines },
  );
  return cartResult(data.cartLinesUpdate);
}

export async function cartLinesRemove(cartId, lineIds) {
  const data = await gql(
    `mutation CartRemove($cartId: ID!, $lineIds: [ID!]!) { cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { ...CartFields } userErrors { field message } } } ${CART}`,
    { cartId, lineIds },
  );
  return cartResult(data.cartLinesRemove);
}
