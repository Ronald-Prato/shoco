/** What the app asks the device, or tells it. */

/** Such as "es". */
export const deviceLanguage = () => navigator.language?.split("-")[0];

/** Screen readers and the browser's own translation read this. */
export function announceLanguage(language: string): void {
  document.documentElement.lang = language;
}

export const isOnline = () => navigator.onLine;

/** Returns how to stop listening. */
export function onOffline(listener: () => void): () => void {
  window.addEventListener("offline", listener);
  return () => window.removeEventListener("offline", listener);
}

/** Where the pages for customers are. */
export const siteUrl = () => window.location.origin;

/** When the person goes to another tab or another app, and when they come back. */
export function onAway(listener: () => void): () => void {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}
