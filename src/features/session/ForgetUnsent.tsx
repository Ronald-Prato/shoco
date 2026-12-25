import { useConvexAuth } from "convex/react";
import { useEffect } from "react";
import { forgetUnsent } from "@/features/editor/unsent";

/** However the session ends, and in whichever tab, no draft stays behind in this one. */
export function ForgetUnsent() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const signedOut = !isLoading && !isAuthenticated;
  useEffect(() => {
    if (signedOut) forgetUnsent();
  }, [signedOut]);
  return null;
}
