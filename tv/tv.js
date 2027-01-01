// In-store TV player. Settings live in config.js.
// Reads the public product feed of sportsmaniausa.com. It never writes anything.
(() => {
  const C = window.TV;
  const Q = new URLSearchParams(location.search);
  const STILL = Q.get('still');                       // ?still=hero draws one slide and stops (used to export pictures)
  const $ = (s) => document.querySelector(s);
  const screen_ = $('#screen');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- website feed ----------
  const FIELDS = `handle title vendor availableForSale description(truncateAt: 260) featuredImage { url }
    priceRange { minVariantPrice { amount } } compareAtPriceRange { maxVariantPrice { amount } }`;

  async function gql(query, variables) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(C.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }), signal: ctrl.signal });
      if (!res.ok) throw new Error('feed ' + res.status);
      const json = await res.json();
      if (!json.data) throw new Error(json.errors?.[0]?.message || 'feed error');
      return json.data;
    } finally { clearTimeout(t); }
  }

  const items = new Map();                            // champs + best sellers, by handle
  let champs = [];
  async function refreshItems() {
    const sizes = 'variants(first: 30) { nodes { title availableForSale } }';
    const picks = C.best.map(([h], i) => `b${i}: product(handle: "${h}") { ${FIELDS} ${sizes} }`).join('\n');
    const d = await gql(`query($h: String!) { collection(handle: $h) { products(first: 50) { nodes { ${FIELDS} ${sizes} } } } ${picks} }`, { h: C.champs });
    champs = d.collection ? d.collection.products.nodes : [];
    items.clear();
    champs.forEach((p) => items.set(p.handle, p));
    C.best.forEach(([h], i) => { if (d['b' + i]) items.set(h, d['b' + i]); });
    refreshItems.at = Date.now();
  }

  const reels = {};                                   // where each website section left off
  const recent = [];
  async function nextProducts(handle, count) {
    const reel = reels[handle] || (reels[handle] = { queue: [], after: null });
    const out = [];
    for (let guard = 0; out.length < count && guard < 8; guard++) {
      if (!reel.queue.length) {
        const sort = C.scrolls[handle][1];
        const d = await gql(`query($h: String!, $after: String) { collection(handle: $h) {
          products(first: 40, after: $after, sortKey: ${sort}, reverse: ${sort === 'CREATED'}, filters: [{ available: true }]) {
            pageInfo { hasNextPage endCursor } nodes { ${FIELDS} } } } }`, { h: handle, after: reel.after });
        if (!d.collection) return [];
        const page = d.collection.products;
        reel.after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;   // back to the top at the end
        reel.queue = page.nodes.filter((p) => p.featuredImage && !C.skipVendors.includes(p.vendor) && !C.skipTitles.test(p.title));
      }
      while (reel.queue.length && out.length < count) {
        const p = reel.queue.shift();
        if (recent.includes(p.handle)) continue;
        out.push(p); recent.push(p.handle);
        if (recent.length > 70) recent.shift();
      }
    }
    return out;
  }

  // ---------- arrival status, read from the note at the top of each product page ----------
  const DAYS = { MONDAY: 'Mon', TUESDAY: 'Tue', WEDNESDAY: 'Wed', THURSDAY: 'Thu', FRIDAY: 'Fri', SATURDAY: 'Sat', SUNDAY: 'Sun', OR: 'or', AND: 'and' };
  const today = () => { const d = STILL && Q.get('day') ? new Date(Q.get('day') + 'T12:00:00') : new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  function dated(month, day) {                        // the nearest such date, so 1/5 read in December is next year
    const n = today(); let d = new Date(n.getFullYear(), month, day);
    if (n - d > 180 * 864e5) d = new Date(n.getFullYear() + 1, month, day);
    return d;
  }
  // A date that has passed never turns into "in store now" by itself. Staff do that by removing the note.
  const ASK = { key: 'ask', label: 'Ask for yours at the counter' };
  const NOW = { key: 'now', label: 'In store now' };
  function statusOf(p) {
    if (C.inStore?.includes(p?.handle)) return NOW;
    const d = (p?.description || '').trim();
    let m = d.match(/^SOONEST ARRIVAL:\s*([^.]+)\./i);
    if (m) {
      const last = [...m[1].matchAll(/(\d{1,2})\/(\d{1,2})/g)].pop();
      if (last && today() > dated(last[1] - 1, +last[2])) return ASK;
      return { key: 'arriving', label: 'Arriving ' + m[1].trim().split(/\s+/).map((w) => DAYS[w.toUpperCase()] || w).join(' ') };
    }
    m = d.match(/^ARRIVING\s+([A-Z]+)\s+(\d{1,2})/i);
    if (m) {
      const when = dated(new Date(m[1] + ' 1, 2000').getMonth(), +m[2]);
      if (isNaN(when) || today() >= when) return ASK;
      return { key: 'arriving', label: `Arriving ${when.getMonth() + 1}/${when.getDate()}` };
    }
    if (/^PRE-?ORDER/i.test(d)) {
      m = d.match(/no earlier than ([A-Z]+)\s+(\d{1,2})/i);
      if (m) {
        const from = dated(new Date(m[1] + ' 1, 2000').getMonth(), +m[2]);
        if (isNaN(from)) return { key: 'preorder', label: 'Pre-order' };
        return today() > from ? ASK : { key: 'preorder', label: `Pre-order, ${from.getMonth() + 1}/${from.getDate()} or later` };
      }
      m = d.match(/first delivery (\d{1,2})\/(\d{1,2})/i);
      if (m) return today() > dated(m[1] - 1, +m[2]) ? ASK : { key: 'preorder', label: `Pre-order for ${m[1]}/${m[2]}` };
      m = d.match(/until around ([A-Z]+)\s+(\d{1,2})/i);
      if (m) {
        const due = dated(new Date(m[1] + ' 1, 2000').getMonth(), +m[2]);
        return { key: 'preorder', label: today() <= due ? `Pre-order, around ${due.getMonth() + 1}/${due.getDate()}` : 'Pre-order' };
      }
      m = d.match(/expected in ((?:early |mid |late )?(?:January|February|March|April|May|June|July|August|September|October|November|December))/i);
      return { key: 'preorder', label: m ? `Pre-order for ${m[1]}` : 'Pre-order' };
    }
    return NOW;
  }

  // ---------- small pieces ----------
  const money = (a) => { const n = Number(a); return '$' + (n % 1 ? n.toFixed(2) : n.toFixed(0)); };
  const price = (p) => money(p.priceRange.minVariantPrice.amount);
  const img = (p, w) => { const u = new URL(p.featuredImage.url); u.searchParams.set('width', w); return esc(u.href); };
  const when = (s) => `<div class="when ${s.key}">${esc(s.label)}</div>`;
  const best = Object.fromEntries(C.best.map(([h, name, sub]) => [h, [name, sub]]));
  const nameOf = (p) => C.names[p.handle] || best[p.handle] || [p.title.replace(/^(NFL|NCAA)\s+/, '').replace(/Jacksonville Jaguars\s*/, ''), p.vendor];
  const link = (path, tag) => `${C.shop}${path}?utm_source=tv&utm_medium=store&utm_content=${tag}`;
  function qr(url) { const q = qrcode(0, 'L'); q.addData(url); q.make(); return `<div class="qr">${q.createSvgTag({ cellSize: 1, margin: 0, scalable: true })}</div>`; }
  const find = (part) => champs.find((p) => p.handle.includes(part));

  // Return policy dates.
  const R = C.returns;
  const day = (s) => new Date(s + 'T00:00:00');
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const daysTo = (d) => Math.round((d - today()) / 864e5);
  const dayName = (d) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  // Jaguar spots, drawn once.
  const spots = (() => {
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); let g = '';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      let e = ''; const n = r() < .45 ? 4 : 3;
      for (let i = 0; i < n; i++) e += `<ellipse cy="${-10 - r() * 3}" rx="${6.5 + r() * 3}" ry="${3.6 + r() * 2}" transform="rotate(${(360 / n) * i + r() * 26})"/>`;
      g += `<g transform="translate(${x * 75 + 20 + r() * 34},${y * 75 + 20 + r() * 34}) rotate(${r() * 360}) scale(${.7 + r() * .6})">${e}</g>`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><g fill="#000" opacity=".13">${g}</g></svg>`;
    return `<div class="spots" style="background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}&quot;)"></div>`;
  })();

  function slide(cls, html) { const el = document.createElement('div'); el.className = 'slide ' + cls; el.innerHTML = html; return el; }

  // ---------- slides. Each returns an element, or null when there is nothing true to show ----------
  function spotlight(p, [name, sub], eyebrow, tag, dark) {
    if (!p || !p.availableForSale || !p.featuredImage) return null;
    const s = statusOf(p);
    const sizes = p.variants.nodes.filter((v) => v.availableForSale && !/default/i.test(v.title)).map((v) => v.title);
    return slide('spot' + (dark ? ' k' : ''), `<div class="side">${spots}<div class="eyebrow">${esc(eyebrow)}</div><h2>${esc(name)}</h2>
      <div class="sub">${esc(sub)}</div><div class="price">${price(p)}</div>${when(s)}
      ${sizes.length ? `<div class="sizes">${s.key === 'now' ? 'Sizes' : 'Sizes to order'}: ${esc(sizes.join(', '))}</div>` : ''}
      <div class="scan">${qr(link('/products/' + p.handle, tag))}<span>${s.key === 'now' ? 'Scan to see it online' : 'Scan to order yours now'}</span></div></div>
      <div class="pic"><img src="${img(p, 1400)}" alt=""></div>`);
  }

  let bestAt = 0;
  const SLIDES = {
    hero() {
      // A tee is pictured only while it can be bought. One tee alone moves to the middle.
      const tees = [['fanatics-mens-2026-afc-south', 'fanatics_black_tee', 750, 30, 1030], ['nike-mens-2026-afc-south', 'nike_sail_tee', 700, 130, 1400]].filter(([h]) => find(h)?.availableForSale);
      if (!tees.length) return null;
      // Same for the hats. The New Era hat takes the first spot when the '47 champs hat sells out.
      const hat = (h, file, css) => (find(h)?.availableForSale ? `<img src="img/${file}.png" style="${css}" alt="">` : '');
      const hats = [hat('champions-black-clean-up', '47_cleanup_champs', 'height:262px;left:1045px;top:706px') || hat('new-era-black-2026', 'newera_9seventy', 'height:262px;left:1045px;top:706px'),
        hat('tavern-cuffed', '47_tavern_knit', 'height:330px;left:1345px;top:640px'), hat('playoffs-team-id', '47_playoffs_teamid', 'height:270px;left:1575px;top:700px')];
      return slide('hero', `${spots}<div class="txt"><div class="eyebrow">Jacksonville Jaguars</div>
        <h1><span>AFC South</span><span class="gold">Champions</span></h1>${when(statusOf(find(tees[0][0])))}</div>
        <div class="scan">${qr(link('/collections/' + C.champs, 'hero'))}<span>Champs and playoff gear.<br>Scan to order yours now.</span></div>
        ${tees.map(([, file, h, top, left]) => `<img src="img/${file}.png" style="height:${h}px;left:${tees.length > 1 ? left : 1180}px;top:${tees.length > 1 ? top : 30}px" alt="">`).join('')}
        ${hats.join('')}`);
    },
    board() {
      const groups = new Map();
      champs.filter((p) => p.availableForSale).forEach((p) => { const s = statusOf(p); if (!groups.has(s.label)) groups.set(s.label, { s, list: [] }); groups.get(s.label).list.push(p); });
      if (!groups.size) return null;
      const rank = { arriving: 0, now: 1, ask: 2, preorder: 3 };
      // A row is 68px and a section adds 103px. The board shrinks to stay above the footer, however many sections there are.
      const tall = [...groups.values()].reduce((h, { list }) => h + 103 + 68 * Math.ceil(list.length / 2), 0);
      const html = [...groups.values()].sort((a, b) => rank[a.s.key] - rank[b.s.key]).map(({ s, list }) =>
        `<section>${when(s)}<ul style="grid-template-rows:repeat(${Math.ceil(list.length / 2)},auto)">${list.map((p) => { const [n, sub] = nameOf(p); return `<li><span>${esc(n)}</span><i>${esc(sub)}</i><b>${price(p)}</b></li>`; }).join('')}</ul></section>`).join('');
      return slide('board', `<h1>Champs gear <span class="gold">arrival board</span></h1><div style="zoom:${Math.min(1, 805 / tall).toFixed(3)}">${html}</div>`);
    },
    'tee:fanatics': () => { const p = find('fanatics-mens-2026-afc-south'); return p && spotlight(p, nameOf(p), 'Division champs', 'fanatics-tee', true); },
    'tee:nike': () => { const p = find('nike-mens-2026-afc-south'); return p && spotlight(p, nameOf(p), 'The locker room tee', 'nike-tee', false); },
    hats() {
      const list = ['new-era-black-2026', 'champions-black-clean-up', 'tavern-cuffed'].map(find).filter((p) => p?.availableForSale && p.featuredImage);
      if (list.length < 2) return null;
      return slide('group', `<header><h1>Champs hats</h1>${when(statusOf(list[0]))}</header><div class="row">${list.map((p) => { const [n, sub] = nameOf(p); return `<div><img src="${img(p, 1000)}" style="transform:scale(${C.zoom[p.handle] || 1})" alt=""><h2>${esc(n)}</h2><p>${esc(sub)}</p><div class="price">${price(p)}</div></div>`; }).join('')}</div>`);
    },
    playoffs() {
      const hat = find('playoffs-team-id');
      const list = ['playoffs-charcoal-heather-pullover', 'playoffs-charcoal-heather-t', 'nike-mens-2026-nfl-playoffs', 'nike-womens-2026-nfl-playoffs'].map(find).filter((p) => p?.availableForSale);
      if (!hat?.featuredImage || !list.length) return null;
      const top = statusOf(list[0]);                  // anything with a different status says so on its own line
      return slide('group', `<header><h1>Playoff gear</h1>${when(top)}</header><div class="play"><div class="one"><img src="${img(hat, 1000)}" alt=""><h2>${esc(nameOf(hat)[0])}</h2><div class="price">${price(hat)}</div></div>
        <ul>${list.map((p) => { const [n, sub] = nameOf(p); const s = statusOf(p); return `<li><div><h2>${esc(n)}</h2><p>${esc(s.key === top.key ? sub : sub + '. ' + s.label)}</p></div><div class="price">${price(p)}</div></li>`; }).join('')}</ul></div>`);
    },
    b2b() {
      const list = champs.filter((p) => p.handle.startsWith('genjag') && p.availableForSale && p.featuredImage);
      if (!list.length) return null;
      return slide('group', `<header><h1>Back to back</h1>${when(statusOf(list[0]))}</header><div class="row two">${list.map((p) => { const [n, sub] = nameOf(p); return `<div><img src="${img(p, 1000)}" alt=""><h2>${esc(n)}</h2><p>${esc(sub)}, ${price(p)}</p></div>`; }).join('')}</div>`);
    },
    order() {
      const p = find('fanatics-mens-2026-afc-south'); if (!p) return null;
      const s = statusOf(p); const here = s.key === 'now';
      return slide('order', `<div class="txt"><h1>${here ? 'Champs gear<br>is here' : 'Order now,<br>pick up here'}</h1>
        <p>${here ? 'Tees, hats and hoodies are on the floor. Scan to see every style and size.' : 'Popular sizes go first. Order online today and choose store pickup. Your gear is ready as soon as it arrives.'}</p>${when(s)}</div>
        ${qr(link('/collections/' + C.champs, 'order'))}<div class="cap big">Scan to shop</div>`);
    },
    // Return policy. Every date counts from the day of purchase, and the last day counts as a full day.
    returns() {
      if (!R) return null;
      return slide('returns', `<header><h1>Return policy</h1><p>Store purchases.<br>Counted from the date of purchase.</p></header><div class="pair">
        <div class="cash">${spots}<b>${R.cash}</b><h2>days for<br>cash back</h2><p>Buy today, get cash back through <strong>${dayName(plus(today(), R.cash))}</strong></p></div>
        <div class="swap"><b>${R.exchange}</b><h2>days to<br>exchange</h2><p>Buy today, exchange through <strong>${dayName(plus(today(), R.exchange))}</strong></p></div></div>
        <p class="fine">${esc(R.fine)}</p>`);
    },
    // Counts down to the last cash back day for one big shopping day. It disappears after that day.
    cashback() {
      const c = R?.countdowns.find((x) => today() >= day(x.bought) && today() <= plus(day(x.bought), R.cash));
      if (!c) return null;
      const from = day(c.bought), end = plus(from, R.cash), n = daysTo(end);
      const tiles = Array.from({ length: R.cash + 1 }, (_, i) => {
        const d = plus(from, i), last = i === R.cash, now = daysTo(d) === 0;
        const note = now ? 'Today' : last ? 'Last day' : i === 0 ? 'Bought' : '';
        return `<li class="${last ? 'last' : now ? 'now' : daysTo(d) < 0 ? 'gone' : ''}"><i>${d.toLocaleDateString('en-US', { weekday: 'short' })}</i><b>${d.getDate()}</b><span>${note}</span></li>`;
      }).join('');
      return slide('cashback', `${spots}<div class="txt"><div class="eyebrow">${esc(c.title)}</div><h1>Cash back ends<br><span class="gold">${dayName(end)}</span></h1></div>
        <div class="count${n ? '' : ' today'}">${n ? `<b>${n}</b><span>${n === 1 ? 'day' : 'days'} left</span>` : '<b>Today</b><span>is the last day</span>'}</div>
        <ul>${tiles}</ul><p class="fine">After that, exchange through ${dayName(plus(from, R.exchange))}. ${esc(R.fine)}</p>`);
    },
    // Every purchase day that can still get cash back.
    receipt() {
      if (!R) return null;
      const rows = Array.from({ length: R.cash + 1 }, (_, i) => plus(today(), i - R.cash)).filter((d) => !R.closed.some((x) => +day(x) === +d));
      return slide('receipt', `<header><h1>Check your receipt date</h1></header><table><tr><th>Bought</th><th>Last day for cash back</th><th>Countdown</th><th>Exchange through</th></tr>${rows.map((d) => {
        const end = plus(d, R.cash), n = daysTo(end);
        return `<tr class="${n === 0 ? 'last' : ''}"><td>${daysTo(d) === 0 ? 'Today' : dayName(d)}</td><td>${dayName(end)}</td><td><b>${n === 0 ? 'Last day is today' : n === 1 ? '1 day left' : n + ' days left'}</b></td><td>${dayName(plus(d, R.exchange))}</td></tr>`;
      }).join('')}</table><p class="fine">${esc(R.fine)}</p>`);
    },
    best() {
      for (let i = 0; i < C.best.length; i++) {
        const [h, name, sub] = C.best[bestAt++ % C.best.length];
        const p = items.get(h);
        if (p && statusOf(p).key === 'now') { const el = spotlight(p, [name, sub], 'Best seller', 'best', bestAt % 2 === 0); if (el) return el; }
      }
      return null;
    },
    async scroll(handle) {
      const list = await nextProducts(handle, C.perScroll);
      if (list.length < 5) return null;
      const el = slide('scroll', `<header><h1>${esc(C.scrolls[handle][0])}</h1><p>Shop it all at SportsManiaUSA.com</p></header><div class="strip">${list.map((p) => {
        const s = statusOf(p); const was = Number(p.compareAtPriceRange.maxVariantPrice.amount); const now = Number(p.priceRange.minVariantPrice.amount);
        return `<article class="card"><img src="${img(p, 700)}" alt="">${s.key === 'arriving' || s.key === 'preorder' ? `<span class="tag">${esc(s.label)}</span>` : ''}<h2>${esc(best[p.handle] || C.names[p.handle] ? nameOf(p).join(", ") : p.title.replace(/^(NFL|NCAA|MLB)\s+/, ""))}</h2><div class="price">${price(p)}${was > now ? `<s>${money(was)}</s>` : ''}</div></article>`;
      }).join('')}</div>`);
      el.travel = 140 + list.length * 594 - 34 - 1920;
      return el;
    },
  };

  // ---------- the show ----------
  const queue = C.loop.flatMap((x) => (x === 'best' ? ['best', 'best'] : [x]));
  async function build(id) {
    try {
      if (Date.now() - (refreshItems.at || 0) > 5 * 60e3) await refreshItems().catch((e) => { if (!items.size) throw e; });
      const el = id.startsWith('scroll:') ? await SLIDES.scroll(id.slice(7)) : SLIDES[id]();
      if (!el) return null;
      el.dataset.id = id;
      await Promise.race([Promise.all([...el.querySelectorAll('img')].map((i) => i.decode().catch(() => i.closest('.card')?.remove()))), wait(9000)]);
      if (el.travel) el.travel = 140 + el.querySelectorAll('.card').length * 594 - 34 - 1920;
      return el;
    } catch (e) { console.warn(id, e.message); return null; }
  }

  let at = Math.max(0, Number(Q.get('at')) || 0), paused = false, skip = null, current = null;
  function show(el) {
    screen_.append(el); void el.offsetWidth; el.classList.add('on');
    const old = current; current = el;
    if (old) setTimeout(() => old.remove(), 900);
    const n = STILL && Q.get('foot') ? { text: Q.get('foot') } : C.notices.find((x) => today() <= new Date(x.until + 'T00:00:00'));
    $('#notice').textContent = n ? n.text : `${C.address}   ${C.phone}`;
  }
  async function hold(el) {
    let ms = 1000 * (C.seconds[el.dataset.id.split(':')[0]] || 10);
    if (el.travel) {
      ms = (el.travel / C.scrollSpeed) * 1000;
      el.querySelector('.strip').animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${-el.travel}px,0,0)` }], { duration: ms, delay: 1500, fill: 'forwards', easing: 'linear' });
      ms += 3000;
    }
    await Promise.race([wait(ms), new Promise((r) => { skip = r; })]);
    while (paused) await wait(300);
  }
  async function run() {
    const started = Date.now();
    let next = build(queue[at % queue.length]), misses = 0;
    for (;;) {
      const el = await next;
      at++;
      if (!el) { if (++misses >= queue.length) { misses = 0; await wait(20000); } else await wait(250); next = build(queue[at % queue.length]); continue; }
      misses = 0;
      show(el);
      next = build(queue[at % queue.length]);
      await hold(el);
      // Start fresh every 6 hours, but only when the page can really be reached.
      if (Date.now() - started > 6 * 36e5 && location.protocol.startsWith('http')) {
        const ok = await fetch(location.pathname, { cache: 'no-store' }).then((r) => r.ok, () => false);
        if (ok) return location.replace(`${location.pathname}?at=${at % queue.length}`);
      }
    }
  }

  // ---------- fit, full screen, keep awake ----------
  function fit() { $('#stage').style.transform = `scale(${Math.min(innerWidth / 1920, innerHeight / 1080)})`; }
  addEventListener('resize', fit); fit();
  let lock = null;
  async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch { /* needs a tap first on some devices */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });
  document.addEventListener('click', () => { $('#tip').classList.add('off'); awake(); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); });
  addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') skip?.(); if (e.key === ' ') paused = !paused; });
  setTimeout(() => $('#tip').classList.add('off'), 9000);
  awake();

  if (STILL) {
    document.documentElement.classList.add('still');
    if (STILL.startsWith('best:')) bestAt = Number(STILL.slice(5));
    build(STILL.startsWith('best:') ? 'best' : STILL).then((el) => { if (el) { show(el); } document.body.dataset.ready = el ? '1' : 'none'; });
  } else run();
  window.tvState = () => ({ at, id: current?.dataset.id, items: items.size, champs: champs.length, slides: screen_.children.length });
})();
