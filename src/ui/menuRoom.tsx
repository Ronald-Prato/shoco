import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ScrollView } from "./primitives";
import { AT_TOP, read } from "./scrolling";

type ScrollProps = Pick<ComponentProps<typeof ScrollView>, "onScroll" | "scrollEventThrottle">;

const Small = createContext(false);
const SetSmall = createContext<(small: boolean) => void>(() => {});

/** Around the pages and the floating menu, which leaves more of the page to see while it is read. */
export function MenuRoomProvider({ children }: { children: ReactNode }) {
  const [small, setSmall] = useState(false);
  return (
    <SetSmall value={setSmall}>
      <Small value={small}>{children}</Small>
    </SetSmall>
  );
}

export const useMenuSmall = () => use(Small);

/** For the ScrollView of a page: going down makes the menu small, and going up brings it back. */
export function useMenuRoom(): ScrollProps {
  const setSmall = use(SetSmall);
  const reading = useRef(AT_TOP);
  // The next page starts at its top.
  useEffect(
    () => () => {
      reading.current = AT_TOP;
      setSmall(false);
    },
    [setSmall],
  );
  return useMemo<ScrollProps>(
    () => ({
      scrollEventThrottle: 16,
      onScroll: ({ nativeEvent }) => {
        const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
        const end = contentSize.height - layoutMeasurement.height;
        const next = read(reading.current, contentOffset.y, end);
        if (next.down !== reading.current.down) setSmall(next.down);
        reading.current = next;
      },
    }),
    [setSmall],
  );
}
