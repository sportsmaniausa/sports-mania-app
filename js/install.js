// Install-to-home-screen support. Chrome, Edge, and Android fire `beforeinstallprompt`;
// iPhone and iPad have no prompt, so the Account tab shows the Share > Add to Home Screen steps.
let deferred = null;
const subs = new Set();
const notify = () => subs.forEach((fn) => fn());

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e;
  notify();
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  notify();
});

export const onInstallChange = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const canPrompt = () => Boolean(deferred);

export async function promptInstall() {
  if (!deferred) return false;
  const evt = deferred;
  deferred = null;
  evt.prompt();
  const choice = await evt.userChoice;
  notify();
  return choice.outcome === 'accepted';
}
