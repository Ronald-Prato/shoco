import { getLocales } from "expo-localization";
import { AppState } from "react-native";

export const deviceLanguage = () => getLocales()[0]?.languageCode ?? undefined;

/** A phone does not translate apps by itself. */
export function announceLanguage(_language: string): void {}

/** Only the connection to the backend knows, and who asks looks at it too. */
export const isOnline = () => true;
export const onOffline = (_listener: () => void) => () => {};

/** The app has no address of its own: customers open the web. */
export const siteUrl = () => process.env.EXPO_PUBLIC_SITE_URL ?? "https://shoco-three.vercel.app";

export function onAway(listener: () => void): () => void {
  const change = AppState.addEventListener("change", listener);
  return () => change.remove();
}
