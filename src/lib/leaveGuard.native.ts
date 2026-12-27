import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler } from "react-native";
import { useRouter } from "expo-router";

type Go = () => void;

/** The page that has something to lose, if any. */
let holder: ((go: Go) => void) | null = null;

/** Whether a page asks before `go`. Then it is the page that goes on, if the person agrees. */
export function holdBack(go: Go): boolean {
  if (!holder) return false;
  holder(go);
  return true;
}

/** While `active`, stops links and the Back button until the person decides. */
export function useLeaveGuard(active: boolean, onLeave?: () => void) {
  const router = useRouter();
  const [pending, setPending] = useState<{ go: Go } | null>(null);
  const isActive = useRef(active);

  useEffect(() => {
    isActive.current = active;
    if (!active) return;
    const hold = (go: Go) => setPending({ go });
    holder = hold;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      hold(() => (router.canGoBack() ? router.back() : BackHandler.exitApp()));
      return true;
    });
    return () => {
      if (holder === hold) holder = null;
      back.remove();
    };
  }, [active, router]);

  /** Leaves without asking. */
  const leaveBy = useCallback((go: Go) => {
    holder = null;
    go();
  }, []);
  return {
    asking: pending !== null,
    stay: () => setPending(null),
    leave: () => {
      setPending(null);
      onLeave?.();
      if (pending) leaveBy(pending.go);
    },
    leaveBy,
    /** For buttons that leave the page. Asks only when something would be lost. */
    ask: (go: Go) => {
      if (isActive.current) setPending({ go });
      else go();
    },
  };
}

export type LeaveGuard = ReturnType<typeof useLeaveGuard>;

/** Nobody reloads an app. */
export function useUnloadWarning(_active: boolean): void {}
