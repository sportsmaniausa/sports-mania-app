// App state. Everything personal (teams, favorites, recently viewed, the cart id) stays on the
// fan's own device in localStorage. Nothing is sent anywhere except cart contents to Shopify.
import * as api from './api.js';

const PREFIX = 'smapp:v1:';
const load = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIX + key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* private mode or storage full */ }
};

const listeners = {};
export function on(event, fn) {
  (listeners[event] ||= new Set()).add(fn);
  return () => listeners[event].delete(fn);
}
const emit = (event) => (listeners[event] || []).forEach((fn) => fn());

export const state = {
  teams: load('teams', null), // null = the fan has not chosen yet
  favs: load('favs', {}), // handle -> product card snapshot
  recent: load('recent', []), // product card snapshots, newest first
  searches: load('searches', []),
  cartId: load('cartId', null),
  cart: null,
  cartLoaded: false,
};

// ---------- Teams ----------
export const hasChosenTeams = () => state.teams !== null;
export const myTeams = () => state.teams || [];
export const isMyTeam = (handle) => myTeams().includes(handle);
export function setTeams(list) {
  state.teams = [...new Set(list)];
  save('teams', state.teams);
  emit('teams');
}
export function toggleTeam(handle) {
  const list = myTeams();
  setTeams(list.includes(handle) ? list.filter((h) => h !== handle) : [...list, handle]);
  return isMyTeam(handle);
}

// ---------- Favorites ----------
const snapshot = (p) => ({
  id: p.id, handle: p.handle, title: p.title, vendor: p.vendor, productType: p.productType,
  availableForSale: p.availableForSale, publishedAt: p.publishedAt, featuredImage: p.featuredImage,
  priceRange: p.priceRange, compareAtPriceRange: p.compareAtPriceRange,
});
export const isFav = (handle) => Boolean(state.favs[handle]);
export const favList = () => Object.values(state.favs).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
export function toggleFav(product) {
  if (state.favs[product.handle]) delete state.favs[product.handle];
  else state.favs[product.handle] = { ...snapshot(product), savedAt: Date.now() };
  save('favs', state.favs);
  emit('favs');
  return isFav(product.handle);
}
export function refreshFavs(products) {
  for (const p of products) {
    if (state.favs[p.handle]) state.favs[p.handle] = { ...snapshot(p), savedAt: state.favs[p.handle].savedAt };
  }
  save('favs', state.favs);
}

// ---------- Recently viewed and recent searches ----------
export function addRecent(product) {
  state.recent = [snapshot(product), ...state.recent.filter((p) => p.handle !== product.handle)].slice(0, 12);
  save('recent', state.recent);
}
export function addSearch(q) {
  const term = q.trim();
  if (!term) return;
  state.searches = [term, ...state.searches.filter((s) => s.toLowerCase() !== term.toLowerCase())].slice(0, 8);
  save('searches', state.searches);
}
export function clearSearches() {
  state.searches = [];
  save('searches', state.searches);
}

// ---------- Cart ----------
function setCart(cart) {
  state.cart = cart;
  state.cartId = cart ? cart.id : null;
  state.cartLoaded = true;
  save('cartId', state.cartId);
  emit('cart');
}
export const cartCount = () => state.cart?.totalQuantity || 0;

// Shopify returns null for a cart that expired or already checked out. Then the app starts a new one.
export async function loadCart() {
  if (!state.cartId) {
    state.cartLoaded = true;
    emit('cart');
    return null;
  }
  try {
    setCart(await api.cartGet(state.cartId));
  } catch {
    state.cartLoaded = true; // keep the id and try again later; the fan may only be offline
    emit('cart');
  }
  return state.cart;
}

export async function addToCart(variantId, quantity = 1) {
  const lines = [{ merchandiseId: variantId, quantity }];
  let cart = null;
  if (state.cartId) {
    try { cart = await api.cartLinesAdd(state.cartId, lines); } catch (err) {
      if (err.offline) throw err;
      // Only start a new cart when Shopify confirms the saved one is gone (expired or checked out).
      // Any other error, such as not enough stock, goes back to the fan.
      const existing = await api.cartGet(state.cartId).catch(() => undefined);
      if (existing !== null) throw err;
    }
  }
  if (!cart) cart = await api.cartCreate(lines);
  setCart(cart);
  return cart;
}

export async function setLineQuantity(lineId, quantity) {
  if (!state.cartId) return null;
  const cart = quantity <= 0
    ? await api.cartLinesRemove(state.cartId, [lineId])
    : await api.cartLinesUpdate(state.cartId, [{ id: lineId, quantity }]);
  setCart(cart);
  return cart;
}
