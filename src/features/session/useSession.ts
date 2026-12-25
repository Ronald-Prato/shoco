import { useConvexAuth, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@convex/_generated/api";

type Me = NonNullable<FunctionReturnType<typeof api.users.me>>;
type Session =
  | { state: "loading" }
  | { state: "signedOut" }
  /** Signed in, but the terms or the business details are missing. */
  | { state: "welcome"; me: Me }
  | { state: "ready"; me: Me };

/** Where the visitor belongs. Every route decides from this and nothing else. */
export function useSession(): Session {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  if (isLoading) return { state: "loading" };
  if (!isAuthenticated) return { state: "signedOut" };
  if (me === undefined) return { state: "loading" };
  if (me === null) return { state: "signedOut" };
  return { state: me.hasCompany && me.termsAccepted ? "ready" : "welcome", me };
}
