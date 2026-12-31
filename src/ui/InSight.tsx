import { type ReactNode, useSyncExternalStore } from "react";
import { type StyleProp, View, type ViewStyle } from "./primitives";

/** A keyboard takes at least this much. The bars of a browser that come and go take less. */
const KEYBOARD = 120;

function watch(onChange: () => void) {
  const seen = window.visualViewport;
  seen?.addEventListener("resize", onChange);
  seen?.addEventListener("scroll", onChange);
  return () => {
    seen?.removeEventListener("resize", onChange);
    seen?.removeEventListener("scroll", onChange);
  };
}

/** What the keyboard leaves, as "top height". Nothing without a keyboard, or with a zoom. */
function left(): string {
  const seen = window.visualViewport;
  if (!seen || seen.scale > 1.01 || window.innerHeight - seen.height < KEYBOARD) return "";
  return `${Math.round(seen.pageTop)} ${Math.round(seen.height)}`;
}

export const useKeyboardOpen = () => useSyncExternalStore(watch, left) !== "";

/**
 * A page that ends where the keyboard starts. A browser on a phone only slides the page behind
 * the keyboard, which would cover its lower part.
 */
export function InSight({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [top, height] = useSyncExternalStore(watch, left).split(" ").map(Number);
  return (
    <View
      style={[
        style,
        height === undefined
          ? { flex: 1 }
          : {
              flexGrow: 0,
              flexShrink: 0,
              flexBasis: "auto",
              height,
              transform: `translateY(${top}px)`,
            },
      ]}
    >
      {children}
    </View>
  );
}
