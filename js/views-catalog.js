// Catalog screens: collection (team and department pages), search, and product detail.
import { CONFIG, LEAGUES, TEAMS, SUBCOLLECTION_LABELS, teamForCollection } from './config.js';
import * as api from './api.js';
import { state, isMyTeam, addRecent, addSearch, clearSearches, addToCart } from './store.js';
import {
  html, raw, icon, money, cleanTitle, picture, imgUrl, priceLine, productCard, productGrid, rail, remember,
  skeletonGrid, emptyState, errorState, teamBadge, toast, openSheet, safeHtml, siteLink,
} from './ui.js';

const IN_STOCK = '{"available":true}';
const SIZE_ORDER = ['NB', '0-3M', '3-6M', '6-9M', '6-12M', '12M', '18M', '24M', '2T', '3T', '4T', '5T', 'YXS', 'YS', 'YM', 'YL', 'YXL',
  'XXS', 'XS', 'S', 'SM', 'S/M', 'M', 'MED', 'M/L', 'L', 'LG', 'L/XL', 'XL', 'XL/2XL', 'XXL', '2XL', '2X', 'XXXL', '3XL', '3X', '4XL', '4X', '5XL', '5X', '6XL'];
const parse = (s) => { try { return JSON.parse(s); } catch { return {}; } };

function totalFromFacets(facets, filters) {
  const f = facets?.find((x) => x.id === 'filter.v.availability');
  if (!f) return null;
  if (filters.includes(IN_STOCK)) return f.values.find((v) => v.input === IN_STOCK)?.count ?? null;
  return f.values.reduce((n, v) => n + v.count, 0);
}

// ---------- Product listing with sort, filters, and paging (shared by collection and search) ----------
function listing(ctx, root, opts) {
  const st = ctx.cache;
  st.sort ??= opts.defaultSort;
  st.filters ??= [...opts.defaultFilters];
  root.innerHTML = html`
    <div class="toolbar">
      <button class="btn btn-chip" type="button" data-open-filters>${icon('sliders')}<span>Filter</span><span class="count-pill" data-filter-count hidden></span></button>
      <label class="sort"><span class="sr-only">Sort by</span>
        <select data-sort>${Object.entries(opts.sorts).map(([k, s]) => html`<option value="${k}"${k === st.sort ? raw(' selected') : ''}>${s.label}</option>`)}</select>
      </label>
      <p class="result-count" data-count aria-live="polite"></p>
    </div>
    <div data-grid></div>
    <div class="load-more" data-more></div>`;
  const gridEl = root.querySelector('[data-grid]');
  const moreEl = root.querySelector('[data-more]');
  const countEl = root.querySelector('[data-count]');
  const pill = root.querySelector('[data-filter-count]');
  let seq = 0;
  let busy = false;
  let io = null;
  ctx.onLeave(() => io?.disconnect());

  const extraFilters = () => st.filters.filter((f) => f !== IN_STOCK).length;

  function paintMeta() {
    const n = extraFilters();
    pill.hidden = !n;
    pill.textContent = String(n);
    countEl.textContent = st.total == null ? '' : `${st.total.toLocaleString('en-US')} ${st.total === 1 ? 'item' : 'items'}`;
    moreEl.innerHTML = st.hasMore
      ? html`<button class="btn btn-outline" type="button" data-more-btn>Show more</button>`
      : st.items.length > CONFIG.pageSize ? html`<p class="end-note">That's everything.</p>` : '';
    io?.disconnect();
    const btn = moreEl.querySelector('[data-more-btn]');
    if (btn && 'IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) load(true); }, { rootMargin: '900px 0px' });
      io.observe(btn);
    }
  }

  function paintAll() {
    if (!st.items.length) {
      const filtered = extraFilters() > 0 || st.filters.includes(IN_STOCK);
      gridEl.innerHTML = emptyState({
        iconName: 'search',
        title: 'Nothing matches',
        text: filtered ? 'Try removing a filter.' : opts.emptyText || 'Check back soon.',
        action: filtered ? html`<button class="btn btn-outline" type="button" data-clear-filters>Clear filters</button>` : '',
      });
    } else {
      gridEl.innerHTML = productGrid(st.items);
    }
    paintMeta();
  }

  async function load(append = false) {
    if (append && busy) return;
    const token = ++seq;
    busy = true;
    if (append) {
      io?.disconnect();
      moreEl.innerHTML = html`<p class="end-note" aria-busy="true">Loading more…</p>`;
    } else {
      gridEl.innerHTML = skeletonGrid();
      moreEl.innerHTML = '';
      countEl.textContent = '';
    }
    try {
      const page = await opts.fetchPage({ after: append ? st.cursor : null, sort: st.sort, filters: st.filters.map(parse) });
      if (!ctx.alive() || token !== seq) return;
      if (!page) { opts.onMissing?.(); return; }
      st.items = append ? st.items.concat(page.nodes) : page.nodes;
      st.cursor = page.pageInfo.endCursor;
      st.hasMore = page.pageInfo.hasNextPage;
      st.facets = page.facets;
      st.total = page.total ?? totalFromFacets(page.facets, st.filters);
      opts.onPage?.(page);
      const grid = gridEl.querySelector('.grid');
      if (append && grid) {
        grid.insertAdjacentHTML('beforeend', String(html`${page.nodes.map((p) => productCard(p))}`));
        paintMeta();
      } else {
        paintAll();
      }
    } catch (err) {
      if (!ctx.alive() || token !== seq) return;
      if (append) moreEl.innerHTML = html`<button class="btn btn-outline" type="button" data-more-retry>Try again</button>`;
      else gridEl.innerHTML = errorState(err);
    } finally {
      if (token === seq) busy = false;
    }
  }

  function openFilters() {
    const selected = new Set(st.filters);
    const currentPrice = st.filters.map(parse).find((o) => o.price)?.price;
    const groups = (st.facets || []).filter((f) => !opts.hideFacets?.has(f.id) && !CONFIG.hiddenFilters.includes(f.id)).map((f) => {
      if (f.id === 'filter.v.availability') {
        return html`<label class="switch-row"><span>In stock only</span><input type="checkbox" data-filter value="${IN_STOCK}"${selected.has(IN_STOCK) ? raw(' checked') : ''}></label>`;
      }
      if (f.type === 'PRICE_RANGE') {
        return html`<fieldset class="filter-group"><legend>${f.label}</legend><div class="price-inputs">
          <label>Min ($)<input type="number" inputmode="decimal" min="0" step="1" data-price="min" value="${currentPrice?.min ?? ''}" placeholder="0"></label>
          <label>Max ($)<input type="number" inputmode="decimal" min="0" step="1" data-price="max" value="${currentPrice?.max ?? ''}" placeholder="Any"></label>
        </div></fieldset>`;
      }
      const values = f.values.filter((v) => v.count > 0 || selected.has(v.input));
      if (values.length < 2 && !values.some((v) => selected.has(v.input))) return '';
      const long = values.length > 12;
      return html`<fieldset class="filter-group ${long ? 'is-long' : ''}"><legend>${f.label}</legend>
        <div class="check-chips">${values.map((v) => html`<label class="check-chip"><input type="checkbox" data-filter value="${v.input}"${selected.has(v.input) ? raw(' checked') : ''}><span>${v.label} <small>${v.count}</small></span></label>`)}</div>
        ${long ? html`<button type="button" class="link-btn" data-show-all>Show all ${values.length}</button>` : ''}</fieldset>`;
    });
    const sheet = openSheet({
      title: 'Filter',
      body: html`<form class="filter-form" data-filter-form>${groups}</form>`,
      footer: html`<button class="btn btn-outline" type="button" data-filter-clear>Clear all</button><button class="btn btn-primary" type="button" data-filter-apply>Show results</button>`,
    });
    sheet.el.addEventListener('submit', (e) => e.preventDefault());
    sheet.el.addEventListener('click', (e) => {
      const showAll = e.target.closest('[data-show-all]');
      if (showAll) {
        showAll.closest('fieldset').classList.add('is-expanded');
        showAll.remove();
        return;
      }
      if (e.target.closest('[data-filter-clear]')) {
        sheet.el.querySelectorAll('[data-filter]').forEach((i) => { i.checked = opts.defaultFilters.includes(i.value); });
        sheet.el.querySelectorAll('[data-price]').forEach((i) => { i.value = ''; });
        return;
      }
      if (e.target.closest('[data-filter-apply]')) {
        const next = [...sheet.el.querySelectorAll('[data-filter]:checked')].map((i) => i.value);
        const min = parseFloat(sheet.el.querySelector('[data-price="min"]')?.value);
        const max = parseFloat(sheet.el.querySelector('[data-price="max"]')?.value);
        if (min >= 0 || max >= 0) {
          const price = {};
          if (min >= 0) price.min = min;
          if (max >= 0) price.max = max;
          next.push(JSON.stringify({ price }));
        }
        st.filters = next;
        sheet.close();
        load();
      }
    });
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-open-filters]')) openFilters();
    else if (e.target.closest('[data-more-btn], [data-more-retry]')) load(true);
    else if (e.target.closest('[data-clear-filters]')) { st.filters = []; load(); }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-sort]')) { st.sort = e.target.value; load(); }
  });

  return {
    async start() {
      if (ctx.isBack && st.items) paintAll(); // back button: show the same list at once, at the same scroll position
      else await load();
      ctx.ready();
    },
  };
}

// ---------- Collection ----------
export async function collection(ctx) {
  const handle = ctx.params[0];
  const st = ctx.cache;
  const team = teamForCollection(handle);
  const known = [...CONFIG.quickLinks, ...CONFIG.departments, ...CONFIG.brands, ...LEAGUES].find((x) => x.handle === handle);
  const guess = st.title || (team && team.handle === handle ? team.name : known ? known.label : '');
  ctx.setTitle(guess);
  const league = team ? LEAGUES.find((l) => l.id === team.league) : null;
  const mine = team ? isMyTeam(team.handle) : false;

  ctx.el.innerHTML = html`
    <header class="coll-head ${team ? 'is-team' : ''}"${team ? raw(` style="--t1:${team.colors[0]};--t2:${team.colors[1]}"`) : ''}>
      ${team ? teamBadge(team, 'lg') : ''}
      <div class="coll-head-text">
        ${league ? html`<p class="eyebrow">${league.label}</p>` : ''}
        <h1 data-title>${guess || raw('&nbsp;')}</h1>
      </div>
      ${team ? html`<button class="btn btn-pin" type="button" data-team-toggle="${team.handle}" aria-pressed="${mine ? 'true' : 'false'}">${icon('star')}<span data-pin-label>${mine ? 'My team' : 'Add team'}</span></button>` : ''}
    </header>
    ${team ? html`<nav class="chips" aria-label="${team.short} departments" data-subs hidden></nav>` : ''}
    <div data-listing></div>`;

  if (team) {
    api.getCollectionsIndex().then((index) => {
      const nav = ctx.el.querySelector('[data-subs]');
      if (!ctx.alive() || !nav) return;
      const handles = new Set(index.map((c) => c.handle));
      const subs = SUBCOLLECTION_LABELS.filter(([suffix]) => handles.has(`${team.handle}-${suffix}`));
      if (!subs.length) return;
      const chip = (h, label) => html`<a class="chip" href="#/c/${h}"${h === handle ? raw(' aria-current="page"') : ''}>${label}</a>`;
      nav.innerHTML = html`${chip(team.handle, 'All')}${subs.map(([suffix, label]) => chip(`${team.handle}-${suffix}`, label))}`;
      nav.hidden = false;
      const cur = nav.querySelector('[aria-current]');
      if (cur) nav.scrollLeft = Math.max(0, cur.offsetLeft - nav.clientWidth / 2 + cur.clientWidth / 2);
    }).catch(() => {});
  }

  const list = listing(ctx, ctx.el.querySelector('[data-listing]'), {
    sorts: api.SORTS,
    defaultSort: handle === 'new-arrivals' ? 'new' : 'featured',
    defaultFilters: [IN_STOCK],
    hideFacets: new Set(team ? ['filter.p.m.custom.team'] : []),
    async fetchPage(args) {
      const c = await api.getCollection(handle, args);
      if (!c) return null;
      return { nodes: c.products.nodes, pageInfo: c.products.pageInfo, facets: c.products.filters, title: cleanTitle(c.title) };
    },
    onPage(page) {
      st.title = page.title;
      ctx.setTitle(page.title);
      const h1 = ctx.el.querySelector('[data-title]');
      if (h1) h1.textContent = page.title;
    },
    onMissing() {
      ctx.setTitle('Not found');
      ctx.el.innerHTML = emptyState({ iconName: 'search', title: "We can't find that collection", text: 'It may have moved.', action: html`<a class="btn btn-primary" href="#/shop">Browse the shop</a>` });
    },
  });
  await list.start();
}

// ---------- Search ----------
export async function search(ctx) {
  const q = (ctx.query.get('q') || '').trim();
  const input = document.getElementById('q');

  if (q) {
    ctx.setTitle(`Search: ${q}`);
    addSearch(q);
    ctx.el.innerHTML = html`<header class="coll-head"><div class="coll-head-text"><p class="eyebrow">Search results</p><h1>${q}</h1></div></header><div data-listing></div>`;
    // Typing again swaps the results for live suggestions.
    const onQuery = () => ctx.replace('#/search');
    document.addEventListener('sm:query', onQuery);
    ctx.onLeave(() => document.removeEventListener('sm:query', onQuery));
    const list = listing(ctx, ctx.el.querySelector('[data-listing]'), {
      sorts: api.SEARCH_SORTS,
      defaultSort: 'relevance',
      defaultFilters: [],
      emptyText: 'Check the spelling, or search for a team name.',
      async fetchPage(args) {
        const r = await api.searchProducts(q, args);
        return { nodes: r.nodes.filter((n) => n && n.handle), pageInfo: r.pageInfo, facets: r.productFilters, total: r.totalCount };
      },
    });
    await list.start();
    return;
  }

  ctx.setTitle('Search');
  let timer;
  let seq = 0;

  const idle = () => html`
    <h1 class="sr-only">Search</h1>
    ${state.searches.length ? html`<section class="section"><div class="section-head"><h2>Recent searches</h2><button class="link-btn" type="button" data-clear-searches>Clear</button></div>
      <div class="chips chips-wrap">${state.searches.map((s) => html`<a class="chip" href="#/search?q=${encodeURIComponent(s)}">${s}</a>`)}</div></section>` : ''}
    <section class="section"><div class="section-head"><h2>Popular teams</h2></div>
      <div class="chips chips-wrap">${TEAMS.slice(0, 1).concat(TEAMS.filter((t) => t.league === 'ncaa').slice(0, 4), TEAMS.filter((t) => t.league === 'mlb').slice(0, 1)).map((t) => html`<a class="chip" href="#/c/${t.handle}">${t.short}</a>`)}</div></section>
    <section class="section"><div class="section-head"><h2>Popular searches</h2></div>
      <div class="chips chips-wrap">${['Jaguars hat', 'Gators polo', 'Jersey', 'Hoodie', 'Flag', 'Kids'].map((s) => html`<a class="chip" href="#/search?q=${encodeURIComponent(s)}">${s}</a>`)}</div></section>
    ${rail({ title: 'Recently viewed', products: state.recent })}`;

  async function suggest(term) {
    const token = ++seq;
    if (term.length < 2) { ctx.el.innerHTML = idle(); return; }
    try {
      const r = await api.predictive(term);
      if (!ctx.alive() || token !== seq) return;
      const products = (r.products || []).map(remember);
      const all = html`<a class="btn btn-primary btn-block" href="#/search?q=${encodeURIComponent(term)}">See all results for “${term}”</a>`;
      if (!products.length && !r.collections.length && !r.queries.length) {
        ctx.el.innerHTML = emptyState({ iconName: 'search', title: `No matches for “${term}”`, text: 'Check the spelling, or search for a team name.' });
        return;
      }
      ctx.el.innerHTML = html`
        <h1 class="sr-only">Search suggestions</h1>
        <ul class="suggest-list">
          ${r.queries.map((x) => html`<li><a href="#/search?q=${encodeURIComponent(x.text)}">${icon('search')}<span>${x.text}</span></a></li>`)}
          ${r.collections.map((c) => html`<li><a href="#/c/${c.handle}">${icon('grid')}<span>${cleanTitle(c.title)}</span><small>Collection</small></a></li>`)}
        </ul>
        ${products.length ? html`<section class="section"><div class="section-head"><h2>Products</h2></div>${productGrid(products)}</section>${all}` : ''}`;
    } catch (err) {
      if (ctx.alive() && token === seq) ctx.el.innerHTML = errorState(err);
    }
  }

  const onQuery = (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => suggest(String(e.detail || '').trim()), 180);
  };
  document.addEventListener('sm:query', onQuery);
  ctx.onLeave(() => { clearTimeout(timer); document.removeEventListener('sm:query', onQuery); });
  ctx.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-clear-searches]')) { clearSearches(); ctx.el.innerHTML = idle(); }
  });

  const typed = (input?.value || '').trim();
  if (typed.length >= 2) await suggest(typed);
  else ctx.el.innerHTML = idle();
  ctx.ready();
}

// ---------- Product detail ----------
export async function product(ctx) {
  const handle = ctx.params[0];
  ctx.setTitle('');
  ctx.el.innerHTML = html`<div class="pdp" aria-busy="true"><div class="pdp-media"><div class="gallery-main skeleton"></div></div>
    <div class="pdp-info"><p class="sk-line w40"></p><p class="sk-line"></p><p class="sk-line w60"></p></div></div>`;

  let p;
  try {
    p = await api.getProduct(handle);
  } catch (err) {
    if (ctx.alive()) ctx.el.innerHTML = errorState(err);
    return;
  }
  if (!ctx.alive()) return;
  if (!p) {
    ctx.setTitle('Not found');
    ctx.el.innerHTML = emptyState({ iconName: 'search', title: "We can't find that product", text: 'It may have sold out or moved.', action: html`<a class="btn btn-primary" href="#/shop">Browse the shop</a>` });
    return;
  }
  remember(p);
  addRecent(p);
  ctx.setTitle(p.title);

  const variants = p.variants.nodes;
  const images = p.images.nodes.length ? p.images.nodes : p.featuredImage ? [p.featuredImage] : [];
  const hasChoices = !(variants.length === 1 && variants[0].title === 'Default Title');
  // Show option values smallest to largest when they are all known sizes; otherwise keep the
  // order the variants have in Shopify.
  const options = hasChoices ? p.options.map((o) => {
    const seen = [...new Set(variants.map((v) => v.selectedOptions.find((s) => s.name === o.name)?.value).filter((x) => x != null))];
    const names = seen.length ? seen : o.optionValues.map((v) => v.name);
    const rank = (n) => SIZE_ORDER.indexOf(String(n).toUpperCase().replace(/\s+/g, ''));
    const sorted = names.every((n) => rank(n) >= 0) ? [...names].sort((a, b) => rank(a) - rank(b)) : names;
    return { name: o.name, optionValues: sorted.map((name) => ({ name })) };
  }) : [];
  const sel = {};
  options.forEach((o) => { if (o.optionValues.length === 1) sel[o.name] = o.optionValues[0].name; });
  let qty = 1;
  let adding = false;

  const variantFor = () => (hasChoices ? variants.find((v) => v.selectedOptions.every((o) => sel[o.name] === o.value)) : variants[0]);
  const valueInStock = (name, value) => variants.some((v) => v.availableForSale
    && v.selectedOptions.every((o) => (o.name === name ? o.value === value : sel[o.name] == null || sel[o.name] === o.value)));
  const team = p.collections.nodes.map((c) => TEAMS.find((t) => t.handle === c.handle)).find(Boolean);
  const shareUrl = p.onlineStoreUrl || siteLink(`/products/${p.handle}`);

  function buyHtml() {
    const v = variantFor();
    const missing = options.find((o) => sel[o.name] == null);
    let label = 'Add to bag';
    let disabled = false;
    let mode = 'add';
    if (!p.availableForSale) { label = 'Sold out'; disabled = true; }
    else if (missing) { label = `Select ${/^[aeiou]/i.test(missing.name) ? 'an' : 'a'} ${missing.name.toLowerCase()}`; mode = 'pick'; }
    else if (!v || !v.availableForSale) { label = 'Sold out'; disabled = true; }
    if (adding) { label = 'Adding…'; disabled = true; }
    const price = v
      ? html`<span class="price ${Number(v.compareAtPrice?.amount) > Number(v.price.amount) ? 'is-sale' : ''}">${money(v.price.amount)}</span>${Number(v.compareAtPrice?.amount) > Number(v.price.amount) ? html` <s class="price-was"><span class="sr-only">Was </span>${money(v.compareAtPrice.amount)}</s>` : ''}`
      : priceLine(p);
    return html`
      <p class="pdp-price">${price}</p>
      ${options.map((o) => html`<fieldset class="opt" data-opt="${o.name}">
        <legend>${o.name}${sel[o.name] != null ? html`<span class="opt-picked">: ${sel[o.name]}</span>` : ''}</legend>
        <div class="opt-values">${o.optionValues.map((val) => {
          const ok = valueInStock(o.name, val.name);
          return html`<button type="button" class="opt-btn ${ok ? '' : 'is-out'}" data-opt-value="${val.name}" aria-pressed="${sel[o.name] === val.name ? 'true' : 'false'}"${ok ? '' : raw(' disabled')}>${val.name}${ok ? '' : html`<span class="sr-only"> (sold out)</span>`}</button>`;
        })}</div></fieldset>`)}
      <div class="qty-row"><span id="qtyLabel">Quantity</span>
        <div class="stepper" role="group" aria-labelledby="qtyLabel">
          <button type="button" data-qty="-1" aria-label="Decrease quantity"${qty <= 1 ? raw(' disabled') : ''}>${icon('minus')}</button>
          <output aria-live="polite">${qty}</output>
          <button type="button" data-qty="1" aria-label="Increase quantity"${qty >= 10 ? raw(' disabled') : ''}>${icon('plus')}</button>
        </div></div>
      <div class="buybar"><div class="buybar-price">${price}</div>
        <button class="btn btn-primary btn-lg" type="button" data-add data-mode="${mode}"${disabled ? raw(' disabled') : ''}>${label}</button></div>`;
  }

  const sku = variants.find((v) => v.sku)?.sku;
  ctx.el.classList.add('has-buybar');
  ctx.el.innerHTML = html`
    <div class="pdp">
      <div class="pdp-media">
        <div class="gallery-main"><div class="gallery-track" data-track tabindex="0" role="group" aria-label="Product photos">
          ${images.length ? images.map((img, i) => html`<div class="gallery-slide">${picture(img, { alt: img.altText || `${p.title}, photo ${i + 1}`, sizes: '(min-width: 900px) 50vw, 100vw', eager: i === 0, widths: [400, 600, 800, 1200] })}</div>`)
            : html`<div class="gallery-slide">${picture(null, { alt: p.title })}</div>`}
        </div></div>
        ${images.length > 1 ? html`<div class="thumbs">${images.map((img, i) => html`<button type="button" class="thumb" data-thumb="${i}" aria-label="Show photo ${i + 1}" aria-current="${i === 0 ? 'true' : 'false'}"><img src="${imgUrl(img.url, 120)}" alt="" width="60" height="60" loading="lazy"></button>`)}</div>` : ''}
      </div>
      <div class="pdp-info">
        <div class="pdp-top">
          <div><p class="card-vendor">${p.vendor}</p><h1>${p.title}</h1></div>
          <button class="fav-btn is-inline" type="button" data-fav="${p.handle}" aria-pressed="${state.favs[p.handle] ? 'true' : 'false'}" aria-label="${state.favs[p.handle] ? 'Remove from favorites' : 'Save to favorites'}: ${p.title}">${icon('heart')}</button>
        </div>
        <div data-buy>${buyHtml()}</div>
        <ul class="pdp-perks">${CONFIG.perks.slice(0, 3).map((k) => html`<li>${icon(k.icon)}<span><strong>${k.title}</strong> ${k.text}</span></li>`)}</ul>
        <details class="acc" open><summary>Description</summary><div class="rte">${p.descriptionHtml ? safeHtml(p.descriptionHtml) : html`<p>No description yet.</p>`}</div></details>
        <details class="acc"><summary>Details</summary><dl class="specs">
          <dt>Brand</dt><dd>${p.vendor}</dd>
          ${p.productType ? html`<dt>Type</dt><dd>${p.productType}</dd>` : ''}
          ${sku ? html`<dt>Item number</dt><dd>${sku}</dd>` : ''}
        </dl></details>
        <details class="acc"><summary>Shipping and returns</summary><div class="rte">
          <p>${CONFIG.perks[0].title} ${CONFIG.perks[0].text.toLowerCase()}. ${CONFIG.perks[1].title} at our ${CONFIG.perks[1].text}.</p>
          <p>${CONFIG.perks[2].title}: ${CONFIG.perks[2].text.toLowerCase()}. Read the <a href="${siteLink(CONFIG.links.shipping)}" target="_blank" rel="noopener">shipping policy</a> and the <a href="${siteLink(CONFIG.links.returns)}" target="_blank" rel="noopener">return policy</a>.</p>
        </div></details>
        <div class="pdp-links">
          ${team ? html`<a class="chip" href="#/c/${team.handle}">${teamBadge(team)}<span>Shop all ${team.short} gear</span></a>` : ''}
          <button class="chip" type="button" data-share>${icon('share')}<span>Share</span></button>
        </div>
      </div>
    </div>
    <div data-recs></div>`;
  ctx.ready();

  const buy = ctx.el.querySelector('[data-buy]');
  const track = ctx.el.querySelector('[data-track]');
  const thumbs = [...ctx.el.querySelectorAll('[data-thumb]')];
  const showSlide = (i, smooth = true) => track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  let raf;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const i = Math.round(Math.abs(track.scrollLeft) / Math.max(1, track.clientWidth));
      thumbs.forEach((t, n) => t.setAttribute('aria-current', n === i ? 'true' : 'false'));
    });
  }, { passive: true });

  ctx.el.addEventListener('click', async (e) => {
    const thumb = e.target.closest('[data-thumb]');
    if (thumb) { showSlide(Number(thumb.dataset.thumb)); return; }

    const optBtn = e.target.closest('[data-opt-value]');
    if (optBtn) {
      const name = optBtn.closest('[data-opt]').dataset.opt;
      sel[name] = optBtn.dataset.optValue;
      buy.innerHTML = buyHtml();
      [...buy.querySelectorAll(`[data-opt] [data-opt-value]`)].find((b) => b.closest('[data-opt]').dataset.opt === name && b.dataset.optValue === sel[name])?.focus();
      const v = variantFor();
      if (v?.image?.url) {
        const base = v.image.url.split('?')[0];
        const i = images.findIndex((img) => img.url.split('?')[0] === base);
        if (i >= 0) showSlide(i);
      }
      return;
    }

    const step = e.target.closest('[data-qty]');
    if (step) {
      qty = Math.min(10, Math.max(1, qty + Number(step.dataset.qty)));
      buy.innerHTML = buyHtml();
      buy.querySelector(`[data-qty="${step.dataset.qty}"]:not([disabled])`)?.focus();
      return;
    }

    const add = e.target.closest('[data-add]');
    if (add) {
      if (add.dataset.mode === 'pick') {
        const group = [...buy.querySelectorAll('[data-opt]')].find((g) => sel[g.dataset.opt] == null);
        if (group) {
          group.classList.add('is-needed');
          group.scrollIntoView({ block: 'center', behavior: 'smooth' });
          group.querySelector('[data-opt-value]:not([disabled])')?.focus({ preventScroll: true });
          setTimeout(() => group.classList.remove('is-needed'), 1200);
        }
        return;
      }
      const v = variantFor();
      if (!v || adding) return;
      adding = true;
      buy.innerHTML = buyHtml();
      try {
        await addToCart(v.id, qty);
        navigator.vibrate?.(12);
        toast('Added to your bag.', { action: 'View bag', href: '#/bag' });
      } catch (err) {
        toast(err.message || "That didn't go in the bag. Try again.");
      } finally {
        adding = false;
        if (ctx.alive()) buy.innerHTML = buyHtml();
      }
      return;
    }

    if (e.target.closest('[data-share]')) {
      try {
        if (navigator.share) await navigator.share({ title: p.title, url: shareUrl });
        else { await navigator.clipboard.writeText(shareUrl); toast('Link copied.'); }
      } catch { /* the fan closed the share sheet */ }
    }
  });

  api.getRecommendations(handle).then((recs) => {
    const slot = ctx.el.querySelector('[data-recs]');
    if (ctx.alive() && slot) slot.innerHTML = rail({ title: 'You may also like', products: recs.filter((r) => r.handle !== handle) });
  });
}
