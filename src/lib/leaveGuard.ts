import { type Href, useRouter } from "expo-router";
import { useEffect, useState } from "react";

/**
 * While `active`, stops links of the app until the person decides. Closing or
 * reloading the tab shows the question of the browser itself.
 */
export function useLeaveGuard(active: boolean) {
  const router = useRouter();
  const [destination, setDestination] = useState<Href | null>(null);
  useEffect(() => {
    if (!active) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
      const newTab = event.metaKey || event.ctrlKey || event.shiftKey || link?.target === "_blank";
      if (!link || newTab || link.origin !== window.location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      setDestination(`${link.pathname}${link.search}` as Href);
    };
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    // Before React, so the link never gets the click.
    document.addEventListener("click", onClick, { capture: true });
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [active]);
  return {
    asking: destination !== null,
    stay: () => setDestination(null),
    leave: () => {
      if (destination) router.navigate(destination);
      setDestination(null);
    },
  };
}
