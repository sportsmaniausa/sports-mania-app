// Bridge to the store apps. In a browser, both handlers are missing and every call does nothing.
//   iPhone and iPad: window.webkit.messageHandlers.sm
//   Android:         window.SMAndroid
const ios = window.webkit?.messageHandlers?.sm;
const android = window.SMAndroid;

export const isNative = Boolean(ios || android);

export function tellNative(type, data = {}) {
  const message = { type, ...data };
  try {
    if (ios) { ios.postMessage(message); return true; }
    if (android) { android.postMessage(JSON.stringify(message)); return true; }
  } catch { /* the app shell went away */ }
  return false;
}
