// Shared UI helpers: safe HTML templates, icons, product cards, rails, toasts, and sheets.
import { CONFIG, teamByHandle } from './config.js';
import { isFav } from './store.js';

// ---------- Safe templating ----------
// html`...` escapes every interpolated value unless it is itself html`...` or raw(...).
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(String(s ?? ''));
const out = (v) => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(out).join('') : v instanceof Raw ? v.s : esc(v));
export const html = (strings, ...vals) => new Raw(strings.reduce((acc, s, i) => acc + s + (i < vals.length ? out(vals[i]) : ''), ''));

// ---------- Icons (24px stroke icons) ----------
const ICONS = {
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  bag: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  chevron: '<polyline points="9 18 15 12 9 6"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  truck: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/><line x1="3" y1="9" x2="21" y2="9"/>',
  returns: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
  package: '<line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22 6 12 13 2 6"/>',
};
export const icon = (name, cls = '') =>
  raw(`<svg class="icon ${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`);

// ---------- Formatting ----------
const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = (amount) => USD.format(Number(amount) || 0);
export const cleanTitle = (title) => String(title || '').split(' | ')[0].trim();
export const siteLink = (path) => CONFIG.siteUrl + path;

// Shopify's CDN resizes any image when the URL carries a width parameter.
export function imgUrl(url, width) {
  if (!url) return '';
  try {
    const u = new URL(url);
    u.searchParams.set('width', String(width));
    return u.toString();
  } catch {
    return url;
  }
}
export function picture(image, { alt = '', sizes = '50vw', eager = false, widths = [200, 400, 600, 800] } = {}) {
  if (!image?.url) return html`<div class="img-missing" role="img" aria-label="${alt || 'No photo yet'}">${icon('bag')}</div>`;
  const srcset = widths.map((w) => `${imgUrl(image.url, w)} ${w}w`).join(', ');
  return html`<img src="${imgUrl(image.url, 400)}" srcset="${srcset}" sizes="${sizes}" alt="${alt}" width="500" height="500" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${eager ? raw(' fetchpriority="high"') : ''}>`;
}

// ---------- Pricing ----------
export function priceInfo(p) {
  const min = Number(p.priceRange?.minVariantPrice?.amount || 0);
  const max = Number(p.priceRange?.maxVariantPrice?.amount || min);
  const cmp = Number(p.compareAtPriceRange?.maxVariantPrice?.amount || 0);
  const onSale = cmp > max; // every variant sells below the highest list price
  const single = min === max;
  return { min, max, cmp, onSale, single, pct: onSale && single ? Math.round((1 - min / cmp) * 100) : 0 };
}
export function priceLine(p) {
  const i = priceInfo(p);
  return html`<span class="price ${i.onSale ? 'is-sale' : ''}">${i.single ? '' : html`<span class="price-from">From </span>`}${money(i.min)}</span>${i.onSale && i.single ? html` <s class="price-was"><span class="sr-only">Was </span>${money(i.cmp)}</s>` : ''}`;
}

// ---------- Product cards ----------
// Cards register the product they show so a heart tap can save it without another request.
const seen = new Map();
export const remember = (p) => { if (p?.handle) seen.set(p.handle, p); return p; };
export const recall = (handle) => seen.get(handle);

export function productCard(p, { sizes = '(min-width: 1200px) 18vw, (min-width: 900px) 23vw, (min-width: 600px) 31vw, 46vw' } = {}) {
  remember(p);
  const i = priceInfo(p);
  const isNew = p.publishedAt && Date.now() - Date.parse(p.publishedAt) < CONFIG.newBadgeDays * 864e5;
  const fav = isFav(p.handle);
  const badge = !p.availableForSale
    ? html`<span class="badge badge-out">Sold out</span>`
    : i.onSale
      ? html`<span class="badge badge-sale">${i.pct ? `${i.pct}% off` : 'Sale'}</span>`
      : isNew ? html`<span class="badge badge-new">New</span>` : '';
  return html`<article class="card ${p.availableForSale ? '' : 'is-out'}">
    <a class="card-link" href="#/p/${p.handle}">
      <div class="card-media">${picture(p.featuredImage, { alt: p.featuredImage?.altText || p.title, sizes })}${badge}</div>
      <div class="card-body">
        <p class="card-vendor">${p.vendor}</p>
        <h3 class="card-title">${p.title}</h3>
        <p class="card-price">${priceLine(p)}</p>
      </div>
    </a>
    <button class="fav-btn" type="button" data-fav="${p.handle}" aria-pressed="${fav ? 'true' : 'false'}" aria-label="${fav ? 'Remove from favorites' : 'Save to favorites'}: ${p.title}">${icon('heart')}</button>
  </article>`;
}

export const productGrid = (products) => html`<div class="grid">${products.map((p) => productCard(p))}</div>`;

export function rail({ title, href = '', products, id = '' }) {
  if (!products?.length) return '';
  return html`<section class="section"${id ? raw(` id="${esc(id)}"`) : ''}>
    <div class="section-head">
      <h2>${title}</h2>
      ${href ? html`<a class="see-all" href="${href}">See all<span class="sr-only"> ${title}</span></a>` : ''}
    </div>
    <div class="rail" tabindex="0" role="group" aria-label="${title}">${products.map((p) => productCard(p, { sizes: '(min-width: 1200px) 16vw, (min-width: 900px) 20vw, (min-width: 600px) 28vw, 42vw' }))}</div>
  </section>`;
}

export const skeletonCards = (n) => raw(Array.from({ length: n }, () => '<div class="card skeleton" aria-hidden="true"><div class="card-media"></div><div class="card-body"><p class="sk-line w40"></p><p class="sk-line"></p><p class="sk-line w60"></p></div></div>').join(''));
export const skeletonRail = (title) => html`<section class="section" aria-busy="true"><div class="section-head"><h2>${title}</h2></div><div class="rail">${skeletonCards(6)}</div></section>`;
export const skeletonGrid = (n = 8) => html`<div class="grid" aria-busy="true">${skeletonCards(n)}</div>`;

// ---------- Team badges ----------
export function teamBadge(team, size = '') {
  return html`<span class="team-badge ${size}" style="--t1:${team.colors[0]};--t2:${team.colors[1]}" aria-hidden="true"><span>${team.abbr}</span></span>`;
}
export function teamChip(handle) {
  const t = teamByHandle(handle);
  if (!t) return '';
  return html`<a class="team-chip" href="#/c/${t.handle}">${teamBadge(t)}<span class="team-chip-name">${t.short}</span></a>`;
}

// ---------- States ----------
export function emptyState({ iconName = 'bag', title, text = '', action = '' }) {
  return html`<div class="empty">${icon(iconName, 'empty-icon')}<h2>${title}</h2>${text ? html`<p>${text}</p>` : ''}${action}</div>`;
}
export function errorState(err) {
  return html`<div class="empty" role="alert">${icon('help', 'empty-icon')}<h2>${err?.offline ? "You're offline" : "That didn't load"}</h2>
    <p>${err?.offline ? 'Check your connection, then try again.' : 'The store did not answer. Try again in a moment.'}</p>
    <button class="btn btn-primary" type="button" data-action="retry">Try again</button></div>`;
}

// ---------- Toast ----------
let toastTimer;
export function toast(message, { action = '', href = '' } = {}) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.innerHTML = html`<span>${message}</span>${action && href ? html`<a href="${href}">${action}</a>` : ''}`;
  el.classList.add('is-open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-open'), 3500);
}

// ---------- Sheet (bottom sheet on phones, dialog on larger screens) ----------
export function openSheet({ title, body, footer = '', className = '' }) {
  const dlg = document.createElement('dialog');
  dlg.className = `sheet ${className}`;
  dlg.setAttribute('aria-label', title);
  dlg.innerHTML = html`<div class="sheet-head"><h2>${title}</h2><button class="icon-btn" type="button" data-sheet-close aria-label="Close">${icon('close')}</button></div>
    <div class="sheet-body">${body}</div>${footer ? html`<div class="sheet-foot">${footer}</div>` : ''}`;
  document.body.appendChild(dlg);
  const close = () => dlg.close();
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-sheet-close]')) close(); // backdrop or close button
  });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
  return { el: dlg, close };
}

// Keeps only plain formatting from a product description. Scripts, styles, images, and attributes are dropped.
const ALLOWED = new Set(['P', 'BR', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'U', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'A', 'SPAN', 'DIV']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'IMG', 'VIDEO', 'SVG', 'FORM', 'INPUT', 'BUTTON', 'LINK', 'META', 'NOSCRIPT']);
export function safeHtml(dirty) {
  const doc = new DOMParser().parseFromString(`<div>${dirty || ''}</div>`, 'text/html');
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) continue;
      if (child.nodeType !== 1 || DROP.has(child.tagName)) { child.remove(); continue; }
      walk(child);
      if (!ALLOWED.has(child.tagName)) { child.replaceWith(...child.childNodes); continue; }
      const href = child.tagName === 'A' ? child.getAttribute('href') : null;
      for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
      if (href && /^https?:\/\//i.test(href)) {
        child.setAttribute('href', href);
        child.setAttribute('target', '_blank');
        child.setAttribute('rel', 'noopener noreferrer');
      }
    }
  };
  walk(doc.body);
  return raw(doc.body.firstElementChild ? doc.body.firstElementChild.innerHTML : '');
}
