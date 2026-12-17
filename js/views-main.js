// Tab screens: For you (home), Shop, My teams, Favorites, Bag, and Account.
import { CONFIG, LEAGUES, TEAMS, teamByHandle } from './config.js';
import * as api from './api.js';
import { state, on, myTeams, hasChosenTeams, setTeams, isMyTeam, favList, refreshFavs, loadCart, setLineQuantity } from './store.js';
import {
  html, raw, icon, money, picture, productGrid, rail, skeletonRail, skeletonGrid, emptyState,
  teamBadge, teamChip, toast, openSheet, siteLink, imgUrl,
} from './ui.js';
import { canPrompt, promptInstall, isStandalone, isIos, onInstallChange } from './install.js';
import { isNative, tellNative } from './native.js';

// ---------- Shared pieces ----------
const perks = () => html`<ul class="perks" aria-label="Why shop with Sports Mania">${CONFIG.perks.map((p) => html`<li>${icon(p.icon)}<div><strong>${p.title}</strong><span>${p.text}</span></div></li>`)}</ul>`;

const storeCard = () => html`<section class="store-card" aria-labelledby="storeTitle">
  <div><p class="eyebrow">Visit the store</p><h2 id="storeTitle">${CONFIG.store.tagline}</h2>
    <p>${CONFIG.store.address.join(', ')}</p></div>
  <div class="store-actions">
    <a class="btn btn-light" href="${CONFIG.store.mapsUrl}" target="_blank" rel="noopener">${icon('pin')}<span>Directions and hours</span></a>
    <a class="btn btn-light" href="tel:${CONFIG.store.tel}">${icon('phone')}<span>${CONFIG.store.phone}</span></a>
  </div></section>`;

function teamPicker() {
  return html`${LEAGUES.map((l) => html`<section class="picker-group"><h3>${l.label}</h3><div class="picker-list">
    ${TEAMS.filter((t) => t.league === l.id).map((t) => html`<button type="button" class="team-row" data-team-toggle="${t.handle}" data-quiet aria-pressed="${isMyTeam(t.handle) ? 'true' : 'false'}">
      ${teamBadge(t)}<span class="team-row-name">${t.name}</span><span class="team-row-check">${icon('check')}</span></button>`)}
  </div></section>`)}`;
}

// ---------- For you ----------
export async function home(ctx) {
  ctx.setTitle('For you');
  const picked = myTeams().map(teamByHandle).filter(Boolean);
  const teams = picked.length ? picked : CONFIG.defaultTeams.map(teamByHandle).filter(Boolean);
  const railTeams = teams.slice(0, 4);

  const slides = [];
  if (!picked.length) slides.push({ eyebrow: 'Make it yours', title: 'Pick your teams', cta: 'Choose teams', href: '#/teams', colors: ['#0f1214', '#006778'] });
  const [promo, ...morePromos] = CONFIG.promos;
  if (promo) slides.push({ ...promo, href: `#/c/${promo.handle}` });
  teams.slice(0, 2).forEach((t) => slides.push({ eyebrow: picked.length ? 'Your team' : 'Local favorite', title: `${t.short} gear`, cta: `Shop ${t.short}`, href: `#/c/${t.handle}`, colors: t.colors, mark: t.abbr }));
  morePromos.forEach((p) => slides.push({ ...p, href: `#/c/${p.handle}` }));

  ctx.el.innerHTML = html`
    <h1 class="sr-only">Sports Mania, for you</h1>
    <section class="team-strip" aria-label="${picked.length ? 'My teams' : 'Popular teams'}">
      ${teams.map((t) => teamChip(t.handle))}
      <a class="team-chip" href="#/teams"><span class="team-badge is-add" aria-hidden="true">${icon(picked.length ? 'sliders' : 'plus')}</span><span class="team-chip-name">${picked.length ? 'Edit teams' : 'Pick teams'}</span></a>
    </section>
    <section class="hero" aria-label="Featured">
      ${slides.map((s) => html`<a class="hero-card" href="${s.href}" style="--c1:${s.colors[0]};--c2:${s.colors[1]}">
        ${s.mark ? html`<span class="hero-mark" aria-hidden="true">${s.mark}</span>` : ''}
        <span class="eyebrow">${s.eyebrow}</span><span class="hero-title">${s.title}</span><span class="hero-cta">${s.cta}${icon('chevron')}</span></a>`)}
    </section>
    ${perks()}
    ${railTeams.map((t, i) => html`<div data-slot="team-${i}">${skeletonRail(`New ${t.short} gear`)}</div>`)}
    <div data-slot="best">${skeletonRail(`Best-selling ${teams[0].short} gear`)}</div>
    <section class="section"><div class="section-head"><h2>Shop by department</h2><a class="see-all" href="#/shop">See all<span class="sr-only"> departments</span></a></div>
      <div class="tiles">${CONFIG.departments.slice(0, 8).map((d) => html`<a class="tile" href="#/c/${d.handle}"><span class="tile-img" data-tile="${d.handle}"></span><span class="tile-label">${d.label}</span></a>`)}</div></section>
    <div data-slot="trending">${skeletonRail('Trending now')}</div>
    <div data-slot="deals">${skeletonRail('Deals')}</div>
    ${rail({ title: 'Recently viewed', products: state.recent })}
    ${storeCard()}`;
  ctx.ready();

  const fill = (slot, promise, render) => promise.then((data) => {
    const el = ctx.el.querySelector(`[data-slot="${slot}"]`);
    if (ctx.alive() && el) el.innerHTML = render(data);
  }).catch(() => ctx.el.querySelector(`[data-slot="${slot}"]`)?.remove());

  railTeams.forEach((t, i) => fill(`team-${i}`, api.getRail(t.handle, { sort: 'new' }), (products) => rail({ title: `New ${t.short} gear`, href: `#/c/${t.handle}`, products })));
  fill('best', api.getRail(teams[0].handle, { sort: 'best' }), (products) => rail({ title: `Best-selling ${teams[0].short} gear`, href: `#/c/${teams[0].handle}`, products }));
  fill('trending', api.getRail('all', { sort: 'best' }), (products) => rail({ title: 'Trending now', products }));
  fill('deals', api.getRail('on-sale', { sort: 'best' }), (products) => rail({ title: 'Deals', href: '#/c/on-sale', products }));
  paintTiles(ctx);

  // First visit: offer the team picker once. Skipping it saves an empty list so it never asks again.
  if (!hasChosenTeams() && !ctx.isBack) {
    const sheet = openSheet({
      title: 'Pick your teams',
      className: 'sheet-tall',
      body: html`<p class="sheet-intro">Choose the teams you follow. Your home screen shows their newest gear first. You can change this any time.</p>${teamPicker()}`,
      footer: html`<button class="btn btn-primary btn-block" type="button" data-sheet-close>Done</button>`,
    });
    sheet.el.addEventListener('close', () => {
      if (!hasChosenTeams()) setTeams([]);
      if (ctx.alive()) ctx.reload();
    });
  }
}

function paintTiles(ctx) {
  const spots = [...ctx.el.querySelectorAll('[data-tile]')];
  if (!spots.length) return;
  api.getTileImages(spots.map((s) => s.dataset.tile)).then((images) => {
    if (!ctx.alive()) return;
    spots.forEach((s) => {
      const url = images[s.dataset.tile];
      if (url) s.innerHTML = html`<img src="${imgUrl(url, 240)}" alt="" width="120" height="120" loading="lazy" decoding="async">`;
    });
  });
}

// ---------- Shop ----------
export async function shop(ctx) {
  ctx.setTitle('Shop');
  const mine = myTeams().map(teamByHandle).filter(Boolean);
  ctx.el.innerHTML = html`
    <h1 class="page-title">Shop</h1>
    <nav class="chips" aria-label="Quick links">${CONFIG.quickLinks.map((q) => html`<a class="chip ${q.sale ? 'is-sale' : ''}" href="#/c/${q.handle}">${q.label}</a>`)}</nav>
    ${mine.length ? html`<section class="section"><div class="section-head"><h2>My teams</h2><a class="see-all" href="#/teams">Edit<span class="sr-only"> my teams</span></a></div>
      <div class="team-grid">${mine.map((t) => html`<a class="team-tile" href="#/c/${t.handle}">${teamBadge(t, 'lg')}<span>${t.name}</span></a>`)}</div></section>` : ''}
    ${LEAGUES.map((l) => html`<section class="section"><div class="section-head"><h2>${l.label}</h2><a class="see-all" href="#/c/${l.handle}">Shop all<span class="sr-only"> ${l.label}</span></a></div>
      <div class="team-grid">${TEAMS.filter((t) => t.league === l.id).map((t) => html`<a class="team-tile" href="#/c/${t.handle}">${teamBadge(t, 'lg')}<span>${t.name}</span></a>`)}</div></section>`)}
    <section class="section"><div class="section-head"><h2>Departments</h2></div>
      <div class="tiles tiles-wrap">${CONFIG.departments.map((d) => html`<a class="tile" href="#/c/${d.handle}"><span class="tile-img" data-tile="${d.handle}"></span><span class="tile-label">${d.label}</span></a>`)}</div></section>
    <section class="section"><div class="section-head"><h2>Brands</h2></div>
      <div class="chips chips-wrap">${CONFIG.brands.map((b) => html`<a class="chip" href="#/c/${b.handle}">${b.label}</a>`)}</div></section>`;
  ctx.ready();
  paintTiles(ctx);
}

// ---------- My teams ----------
export async function teams(ctx) {
  ctx.setTitle('My teams');
  ctx.el.innerHTML = html`<h1 class="page-title">My teams</h1>
    <p class="page-intro">Choose the teams you follow. Your home screen shows their newest gear first.</p>
    ${teamPicker()}
    <div class="page-foot"><a class="btn btn-primary btn-block" href="#/">Done</a></div>`;
  if (!hasChosenTeams()) setTeams([]);
  ctx.ready();
}

// ---------- Favorites ----------
export async function favorites(ctx) {
  ctx.setTitle('Favorites');
  const paint = () => {
    const list = favList();
    ctx.el.innerHTML = list.length
      ? html`<h1 class="page-title">Favorites <span class="title-count">${list.length}</span></h1>${productGrid(list)}`
      : html`<h1 class="page-title">Favorites</h1>${emptyState({ iconName: 'heart', title: 'Save gear you love', text: 'Tap the heart on any item to keep it here. Favorites stay on this device.', action: html`<a class="btn btn-primary" href="#/shop">Start shopping</a>` })}`;
  };
  paint();
  ctx.ready();
  ctx.onLeave(on('favs', paint));
  const handles = favList().map((p) => p.handle);
  if (handles.length) {
    api.getProductsByHandles(handles).then((fresh) => {
      refreshFavs(fresh); // update saved prices and stock
      if (ctx.alive()) paint();
    }).catch(() => {});
  }
}

// ---------- Bag ----------
export async function bag(ctx) {
  ctx.setTitle('Bag');
  let busy = false;
  let wallets = '';

  const paint = () => {
    const cart = state.cart;
    const lines = cart?.lines?.nodes?.filter((l) => l.merchandise?.product) || [];
    if (!lines.length) {
      ctx.el.innerHTML = html`<h1 class="page-title">Bag</h1>${emptyState({ iconName: 'bag', title: 'Your bag is empty', text: 'Find something for game day.', action: html`<a class="btn btn-primary" href="#/shop">Start shopping</a>` })}`;
      return;
    }
    ctx.el.innerHTML = html`
      <h1 class="page-title">Bag <span class="title-count">${cart.totalQuantity}</span></h1>
      <div class="bag ${busy ? 'is-busy' : ''}"${busy ? raw(' aria-busy="true"') : ''}>
        <ul class="lines">${lines.map((l) => {
          const m = l.merchandise;
          const opts = m.selectedOptions.filter((o) => !(o.name === 'Title' && o.value === 'Default Title')).map((o) => `${o.name}: ${o.value}`).join(' · ');
          return html`<li class="line" data-line="${l.id}" data-quantity="${l.quantity}">
            <a class="line-img" href="#/p/${m.product.handle}" tabindex="-1" aria-hidden="true">${picture(m.image, { alt: '', sizes: '96px', widths: [100, 200] })}</a>
            <div class="line-info">
              <p class="card-vendor">${m.product.vendor}</p>
              <a class="line-title" href="#/p/${m.product.handle}">${m.product.title}</a>
              ${opts ? html`<p class="line-variant">${opts}</p>` : ''}
              <div class="line-row">
                <div class="stepper" role="group" aria-label="Quantity for ${m.product.title}">
                  <button type="button" data-line-qty="-1" aria-label="${l.quantity === 1 ? 'Remove' : 'Decrease quantity'}">${icon(l.quantity === 1 ? 'trash' : 'minus')}</button>
                  <output>${l.quantity}</output>
                  <button type="button" data-line-qty="1" aria-label="Increase quantity">${icon('plus')}</button>
                </div>
                <span class="line-price">${money(l.cost.totalAmount.amount)}</span>
              </div>
            </div>
            <button class="icon-btn line-remove" type="button" data-line-qty="remove" aria-label="Remove ${m.product.title}">${icon('close')}</button>
          </li>`;
        })}</ul>
        <aside class="summary" aria-label="Order summary">
          <div class="summary-row"><span>Subtotal</span><strong>${money(cart.cost.subtotalAmount.amount)}</strong></div>
          <p class="summary-note">Shipping, taxes, and discount codes are applied at checkout.</p>
          <a class="btn btn-primary btn-lg btn-block" href="${cart.checkoutUrl}">Check out securely</a>
          <p class="summary-note">Checkout runs on ${CONFIG.shopDomain}.${wallets ? ` ${wallets}` : ''}</p>
          <ul class="pdp-perks">${CONFIG.perks.slice(0, 3).map((k) => html`<li>${icon(k.icon)}<span><strong>${k.title}</strong> ${k.text}</span></li>`)}</ul>
        </aside>
      </div>`;
  };

  if (!state.cartLoaded) {
    ctx.el.innerHTML = html`<h1 class="page-title">Bag</h1>${skeletonGrid(2)}`;
    await loadCart();
    if (!ctx.alive()) return;
  } else {
    loadCart(); // refresh in the background in case the fan checked out in another tab
  }
  paint();
  ctx.ready();
  ctx.onLeave(on('cart', paint));

  api.getShop().then((shop) => {
    const names = { SHOPIFY_PAY: 'Shop Pay', APPLE_PAY: 'Apple Pay', GOOGLE_PAY: 'Google Pay', ANDROID_PAY: 'Google Pay' };
    const list = [...new Set((shop?.paymentSettings?.supportedDigitalWallets || []).map((w) => names[w]).filter(Boolean))];
    if (list.length && ctx.alive()) {
      wallets = `${list.join(', ')}, and major cards accepted.`;
      paint();
    }
  });

  ctx.el.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-line-qty]');
    if (!btn || busy) return;
    const line = btn.closest('[data-line]');
    const current = Number(line.dataset.quantity);
    const next = btn.dataset.lineQty === 'remove' ? 0 : current + Number(btn.dataset.lineQty);
    busy = true;
    paint();
    try {
      const cart = await setLineQuantity(line.dataset.line, next);
      const after = cart?.lines?.nodes?.find((l) => l.id === line.dataset.line)?.quantity ?? 0;
      if (next > current && after < next) toast("That's all we have in stock.");
    } catch (err) {
      toast(err.message || "That didn't update. Try again.");
    } finally {
      busy = false;
      if (ctx.alive()) paint();
    }
  });
}

// ---------- Account ----------
export async function account(ctx) {
  ctx.setTitle('Account');
  const row = ({ iconName, title, text = '', href, external = false }) => html`<li><a class="row" href="${href}"${external ? raw(' target="_blank" rel="noopener"') : ''}>
    ${icon(iconName, 'row-icon')}<span class="row-text"><strong>${title}</strong>${text ? html`<small>${text}</small>` : ''}</span>${icon(external ? 'external' : 'chevron', 'row-end')}</a></li>`;

  const installBlock = () => {
    if (isNative || isStandalone()) return '';
    if (canPrompt()) return html`<section class="install-card"><div><h2>Get the app</h2><p>Add Sports Mania to your home screen for one-tap shopping.</p></div><button class="btn btn-light" type="button" data-install>${icon('download')}<span>Install</span></button></section>`;
    if (isIos()) return html`<section class="install-card"><div><h2>Add to Home Screen</h2><p>In Safari, tap ${icon('share', 'inline-icon')} <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</p></div></section>`;
    return html`<section class="install-card"><div><h2>Get the app</h2><p>Open your browser menu, then choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p></div></section>`;
  };

  const paint = () => {
    const n = myTeams().length;
    ctx.el.innerHTML = html`
      <h1 class="page-title">Account</h1>
      <div data-install-slot>${installBlock()}</div>
      <section class="section"><div class="section-head"><h2>Orders</h2></div><ul class="rows">
        ${row({ iconName: 'package', title: 'Track an order', text: `Sign in on ${CONFIG.shopDomain} to see order status.`, href: siteLink(CONFIG.links.account), external: true })}
        ${row({ iconName: 'user', title: 'Sign in or create an account', text: 'Addresses and order history', href: siteLink(CONFIG.links.account), external: true })}
      </ul></section>
      <section class="section"><div class="section-head"><h2>Your stuff</h2></div><ul class="rows">
        ${row({ iconName: 'star', title: 'My teams', text: n ? `${n} ${n === 1 ? 'team' : 'teams'} pinned` : 'Pick the teams you follow', href: '#/teams' })}
        ${row({ iconName: 'heart', title: 'Favorites', text: `${favList().length} saved`, href: '#/favorites' })}
        ${isNative ? html`<li><button class="row" type="button" data-native="alerts">${icon('bell', 'row-icon')}<span class="row-text"><strong>Alerts</strong><small>Drops, deals, and a heads-up near the store or a pop-up</small></span>${icon('chevron', 'row-end')}</button></li>` : ''}
      </ul></section>
      ${storeCard()}
      <section class="section"><div class="section-head"><h2>Help</h2></div><ul class="rows">
        ${row({ iconName: 'mail', title: 'Contact us', text: CONFIG.store.email, href: siteLink(CONFIG.links.contact), external: true })}
        ${row({ iconName: 'help', title: 'Questions and answers', href: siteLink(CONFIG.links.faq), external: true })}
        ${row({ iconName: 'truck', title: 'Shipping policy', href: siteLink(CONFIG.links.shipping), external: true })}
        ${row({ iconName: 'returns', title: 'Return policy', href: siteLink(CONFIG.links.returns), external: true })}
        ${row({ iconName: 'shield', title: 'Privacy policy', href: siteLink(CONFIG.links.privacy), external: true })}
        ${row({ iconName: 'tag', title: 'Terms of service', href: siteLink(CONFIG.links.terms), external: true })}
      </ul></section>
      <p class="fine-print">Sports Mania app ${CONFIG.appVersion}. Your teams and favorites stay on this device. Checkout runs on ${CONFIG.shopDomain}.</p>`;
  };
  paint();
  ctx.ready();
  ctx.onLeave(onInstallChange(() => { if (ctx.alive()) paint(); }));
  ctx.el.addEventListener('click', async (e) => {
    // In the iPhone app, the Alerts row opens the app's own notification settings screen.
    const native = e.target.closest('[data-native]');
    if (native) { tellNative(native.dataset.native); return; }
    if (!e.target.closest('[data-install]')) return;
    const accepted = await promptInstall();
    if (accepted) toast('Sports Mania is installed.');
    if (ctx.alive()) paint();
  });
}
