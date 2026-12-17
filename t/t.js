// Sends an NFC tag or QR code scan to the page its tag name maps to in tags.json.
// Only in-app routes (they start with "#/") are followed, so a tag can never send a shopper to another site.
const id = new URLSearchParams(location.search).get('id') || '';

fetch('../tags.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}))
  .then((data) => {
    const tags = data && typeof data.tags === 'object' && data.tags ? data.tags : {};
    const route = Object.prototype.hasOwnProperty.call(tags, id) ? tags[id] : '';
    const safe = typeof route === 'string' && route.startsWith('#/') ? route : '#/';
    location.replace('../?source=tag' + safe);
  });
