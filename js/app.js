// App shell: header, tab bar, router, and the handlers shared by every screen.
import { CONFIG, teamByHandle } from './config.js';
import { state, on, cartCount, loadCart, toggleFav, toggleTeam, isFav } from './store.js';
import { icon, recall, toast, errorState } from './ui.js';
import { home, shop, teams, favorites, bag, account } from './views-main.js';
import { collection, search, product } from './views-catalog.js';
import './install.js';

// name, pattern, view, options. `tab` lights up a tab; `back` shows the back button on phones;
// `searchRow` shows the search field under the header on phones.
const ROUTES = [
  ['home', /^\/$/, home, { tab: 'home', searchRow: true }],
  ['shop', /^\/shop$/, shop, { tab: 'shop', searchRow: true }],
  ['search', /^\/search$/, search, { back: true, searchRow: true }],
  ['collection', /^\/c\/([a-z0-9-]+)$/, collection, { back: true }],
  ['product', /^\/p\/([a-z0-9-]+)$/, product, { back: true }],
  ['favorites', /^\/favorites$/, favorites, { tab: 'favorites' }],
  ['bag', /^\/bag$/, bag, { tab: 'bag' }],
  ['account', /^\/account$/, account, { tab: 'account' }],
  ['teams', /^\/teams$/, teams, { back: true }],
];

const $ = (sel) => document.querySelector(sel);
const main = $('#main');
const input = $('#q');
const titleEl = $('#appbarTitle');
const stack = []; // hashes visited, used to tell "back" from "forward"
const viewState = new Map(); // per-screen state kept for the back button (loaded pages, sort, filters)
const scrollPos = new Map();
let current = null;
let navId = 0;

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { key: raw, path: path || '/', query: new URLSearchParams(qs) };
}

async function navigate({ reload = false } = {}) {
  const r = parseHash();
  const match = ROUTES.map(([name, re, view, opts]) => ({ name, m: r.path.match(re), view, opts })).find((x) => x.m);
  if (!match) { location.replace('#/'); return; }

  const id = ++navId;
  if (current) {
    scrollPos.set(current.key, window.scrollY);
    current.leave.forEach((fn) => { try { fn(); } catch { /* a cleanup must never block navigation */ } });
  }
  let isBack = false;
  if (reload) {
    isBack = true; // keep state and scroll position
  } else if (stack.length > 1 && stack[stack.length - 2] === r.key) {
    stack.pop();
    isBack = true;
  } else if (stack[stack.length - 1] !== r.key) {
    stack.push(r.key);
    viewState.delete(r.key);
  }
  if (!viewState.has(r.key)) viewState.set(r.key, {});

  const el = document.createElement('div');
  el.className = `view view-${match.name}`;
  main.replaceChildren(el);

  document.body.dataset.route = match.name;
  document.body.toggleAttribute('data-back', Boolean(match.opts.back));
  document.body.toggleAttribute('data-searchrow', Boolean(match.opts.searchRow));
  document.querySelectorAll('[data-tab]').forEach((a) => {
    if (a.dataset.tab === match.opts.tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (match.name === 'search') {
    const q = r.query.get('q');
    if (q != null && input.value !== q) input.value = q;
  } else {
    // Leaving search: clear the field so the next tap on it starts a new search.
    if (document.activeElement === input) input.blur();
    input.value = '';
  }
  syncClear();

  let restored = false;
  const leave = [];
  const ctx = {
    el,
    params: match.m.slice(1),
    query: r.query,
    cache: viewState.get(r.key),
    isBack,
    alive: () => id === navId,
    onLeave: (fn) => leave.push(fn),
    reload: () => navigate({ reload: true }),
    replace(hash) {
      history.replaceState(null, '', hash);
      stack[stack.length - 1] = parseHash().key;
      navigate();
    },
    setTitle(title) {
      if (id !== navId) return;
      titleEl.textContent = title || '';
      document.title = title ? `${title} · ${CONFIG.store.name}` : CONFIG.store.name;
    },
    // Called by a screen once its main content is on the page.
    ready() {
      if (restored || id !== navId) return;
      restored = true;
      if (isBack) window.scrollTo({ top: scrollPos.get(r.key) || 0, left: 0, behavior: "instant" });
    },
  };
  current = { key: r.key, leave };
  if (!isBack) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  if (!reload && document.activeElement !== input) main.focus({ preventScroll: true });

  try {
    await match.view(ctx);
  } catch (err) {
    console.error(err);
    if (ctx.alive()) el.innerHTML = errorState(err);
  }
}

function goBack() {
  if (stack.length > 1) history.back();
  else location.hash = '#/';
}

// ---------- Header and tab bar ----------
function buildShell() {
  document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
  const paintCount = () => {
    const n = cartCount();
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.hidden = n === 0;
      el.textContent = n > 99 ? '99+' : String(n);
    });
    document.querySelectorAll('[data-bag-link]').forEach((a) => a.setAttribute('aria-label', n ? `Bag, ${n} ${n === 1 ? 'item' : 'items'}` : 'Bag'));
  };
  on('cart', paintCount);
  paintCount();
}

function syncClear() {
  $('#searchClear').hidden = !input.value;
}

function bindSearch() {
  input.addEventListener('focus', () => {
    if (document.body.dataset.route !== 'search') location.hash = '#/search';
  });
  input.addEventListener('input', () => {
    syncClear();
    document.dispatchEvent(new CustomEvent('sm:query', { detail: input.value }));
  });
  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.blur();
    location.hash = `#/search?q=${encodeURIComponent(q)}`;
  });
  $('#searchClear').addEventListener('click', () => {
    input.value = '';
    syncClear();
    input.focus();
    document.dispatchEvent(new CustomEvent('sm:query', { detail: '' }));
  });
}

// ---------- Handlers shared by every screen ----------
function bindGlobal() {
  document.addEventListener('click', (e) => {
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      e.preventDefault();
      const handle = favBtn.dataset.fav;
      const p = recall(handle) || state.favs[handle];
      if (!p) return;
      const saved = toggleFav(p);
      document.querySelectorAll(`[data-fav="${CSS.escape(handle)}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', saved ? 'true' : 'false');
        b.setAttribute('aria-label', `${saved ? 'Remove from favorites' : 'Save to favorites'}: ${p.title}`);
      });
      toast(saved ? 'Saved to favorites.' : 'Removed from favorites.', saved ? { action: 'View', href: '#/favorites' } : {});
      return;
    }

    const teamBtn = e.target.closest('[data-team-toggle]');
    if (teamBtn) {
      const handle = teamBtn.dataset.teamToggle;
      const mine = toggleTeam(handle);
      document.querySelectorAll(`[data-team-toggle="${CSS.escape(handle)}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', mine ? 'true' : 'false');
        const label = b.querySelector('[data-pin-label]');
        if (label) label.textContent = mine ? 'My team' : 'Add team';
      });
      if (!teamBtn.hasAttribute('data-quiet')) {
        const t = teamByHandle(handle);
        toast(mine ? `${t.short} added to your teams.` : `${t.short} removed from your teams.`);
      }
      return;
    }

    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'retry') navigate({ reload: true });
    else if (action === 'back') goBack();
  });

  // Broken product photos fall back to a neutral tile instead of a broken-image icon.
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && !img.dataset.failed) {
      img.dataset.failed = '1';
      img.removeAttribute('srcset');
      img.classList.add('img-failed');
    }
  }, true);

  window.addEventListener('offline', () => toast("You're offline. Some things can't load."));
  window.addEventListener('online', () => toast("You're back online."));
  // Coming back to the app (for example after checkout) refreshes the bag count.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.cartId) loadCart(); });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  // On the local preview server the worker stays off so edits show up at once. Add ?sw=1 to test it locally.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !new URLSearchParams(location.search).has('sw')) return;
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; // the router restores scroll itself
buildShell();
bindSearch();
bindGlobal();
window.addEventListener('hashchange', () => navigate());
navigate();
loadCart();
registerServiceWorker();

// Lets the favorites heart on cards reflect changes made on another screen.
on('favs', () => {
  document.querySelectorAll('[data-fav]').forEach((b) => b.setAttribute('aria-pressed', isFav(b.dataset.fav) ? 'true' : 'false'));
});

