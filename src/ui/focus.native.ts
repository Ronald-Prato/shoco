import type { RefObject } from "react";
import { AccessibilityInfo, type ViewProps } from "react-native";

/** On a phone `pointerEvents` is enough. */
export function useInert(_place: RefObject<unknown>, _busy: boolean): void {}

/** Screen readers go into the window that opens by themselves. */
export const useMenuKeys = (_place: RefObject<unknown>): ViewProps => ({});

/** So that it is read. */
export function focusOn(place: RefObject<unknown>): void {
  type Focusable = Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0];
  if (place.current) {
    AccessibilityInfo.sendAccessibilityEvent(place.current as Focusable, "focus");
  }
}
