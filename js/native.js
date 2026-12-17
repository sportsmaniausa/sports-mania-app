// Bridge to the iPhone app shell (the App Store version).
// In a normal browser, isNative is false and tellNative does nothing.
const handler = window.webkit?.messageHandlers?.sm;

export const isNative = Boolean(handler);

export function tellNative(type, data = {}) {
  if (!handler) return false;
  try {
    handler.postMessage({ type, ...data });
    return true;
  } catch {
    return false;
  }
}
