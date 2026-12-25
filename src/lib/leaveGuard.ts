import { type Href, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A copy of the current entry on top of the history. Browsers do not let a page
 * stop the Back button, but this way the first press only takes the copy, and the
 * page has the chance to ask. Steps are queued because going back is not immediate.
 */
const spare = {
  placed: false,
  queue: Promise.resolve(),
  place() {
    this.queue = this.queue.then(() => {
      if (this.placed) return;
      window.history.pushState(window.history.state, "");
      this.placed = true;
    });
  },
  remove(): Promise<void> {
    this.queue = this.queue.then(async () => {
      if (!this.placed) return;
      this.placed = false;
      await new Promise<void>((resolve) => {
        const onPop = (event: PopStateEvent) => {
          event.stopImmediatePropagation();
          resolve();
        };
        window.addEventListener("popstate", onPop, { capture: true, once: true });
        window.history.back();
      });
    });
    return this.queue;
  },
};

/** Closing or reloading the tab shows the question of the browser itself. */
export function useUnloadWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [active]);
}

/**
 * While `active`, stops links and the Back button until the person decides.
 * `onLeave` runs when they leave anyway.
 */
export function useLeaveGuard(active: boolean, onLeave?: () => void) {
  useUnloadWarning(active);
  const router = useRouter();
  const [pending, setPending] = useState<{ go: () => void } | null>(null);
  const isActive = useRef(active);

  useEffect(() => {
    isActive.current = active;
    if (!active) {
      void spare.remove();
      return;
    }
    spare.place();
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
      const newTab = event.metaKey || event.ctrlKey || event.shiftKey || link?.target === "_blank";
      if (!link || newTab || link.origin !== window.location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      const href = `${link.pathname}${link.search}` as Href;
      setPending({ go: () => router.navigate(href) });
    };
    const onBack = (event: PopStateEvent) => {
      if (!spare.placed) return;
      event.stopImmediatePropagation();
      window.history.pushState(window.history.state, "");
      setPending({ go: () => window.history.back() });
    };
    // Before React and the router, so neither gets the event.
    document.addEventListener("click", onClick, { capture: true });
    window.addEventListener("popstate", onBack, { capture: true });
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("popstate", onBack, { capture: true });
    };
  }, [active, router]);

  /** Leaves without asking, with the history as it was. */
  const leaveBy = useCallback((go: () => void) => void spare.remove().then(go), []);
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
    ask: (go: () => void) => {
      if (isActive.current) setPending({ go });
      else go();
    },
  };
}

export type LeaveGuard = ReturnType<typeof useLeaveGuard>;
