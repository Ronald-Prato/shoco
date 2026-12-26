/**
 * Convex keeps what is sent without a connection and delivers it once there is one.
 * That is right for a draft, but not for an order: the person thinks that it failed,
 * gives up or tries again, and later it happens anyway, or twice. So `useMutation`
 * only sends with a connection, and drafts use `useQueuedMutation`.
 */
// This is the one place that may use it: the rest of the app imports it from here.
import {
  type ConvexReactClient,
  useConvex,
  useConvexConnectionState,
  // eslint-disable-next-line no-restricted-imports
  useMutation as useQueuedMutation,
} from "convex/react";
import type { FunctionReference, FunctionReturnType, OptionalRestArgs } from "convex/server";
import { ConvexError } from "convex/values";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export { useQueuedMutation };

/** After waking up, the browser is online a moment before the connection is back. */
const PATIENCE = 4000;
/** Without an answer for this long, something is probably wrong. */
const SLOW = 6000;

async function requireConnection(convex: ConvexReactClient): Promise<void> {
  const deadline = Date.now() + PATIENCE;
  while (!window.navigator.onLine || !convex.connectionState().isWebSocketConnected) {
    if (!window.navigator.onLine || Date.now() > deadline) {
      throw new ConvexError({ code: "offline" });
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** Fails with "offline" when nothing can be sent now. */
export function useRequireConnection(): () => Promise<void> {
  const convex = useConvex();
  return useCallback(() => requireConnection(convex), [convex]);
}

/** What was sent and has no answer, and whether something on screen already tells so. */
const waits = { sent: 0, told: 0 };
const listeners = new Set<() => void>();
function count(kind: keyof typeof waits, change: 1 | -1) {
  waits[kind] += change;
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** An answer is late and nothing else says so: maybe the person left that page. */
export function useUntoldWait(): boolean {
  const sent = useSyncExternalStore(subscribe, () => waits.sent > 0);
  const told = useSyncExternalStore(subscribe, () => waits.told > 0);
  return useSlow(sent) && !told;
}

/** Without a connection it fails at once, and nothing is sent later. */
export function useMutation<Mutation extends FunctionReference<"mutation">>(mutation: Mutation) {
  const convex = useConvex();
  const send = useQueuedMutation(mutation);
  return useCallback(
    async (...args: OptionalRestArgs<Mutation>): Promise<FunctionReturnType<Mutation>> => {
      await requireConnection(convex);
      count("sent", 1);
      try {
        return await send(...args);
      } finally {
        count("sent", -1);
      }
    },
    [convex, send],
  );
}

/** While `waiting` for an answer: whether to tell that it is late, or cannot arrive now. */
export function useLate(waiting: boolean): boolean {
  useEffect(() => {
    if (!waiting) return;
    count("told", 1);
    return () => count("told", -1);
  }, [waiting]);
  return useSlow(waiting);
}

function useSlow(waiting: boolean): boolean {
  const { isWebSocketConnected } = useConvexConnectionState();
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const show = () => setLate(true);
    const timer = setTimeout(show, SLOW);
    window.addEventListener("offline", show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("offline", show);
      setLate(false);
    };
  }, [waiting]);
  return waiting && (late || !isWebSocketConnected);
}
