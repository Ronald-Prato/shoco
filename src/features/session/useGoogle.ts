import { useOauth, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { api } from "@convex/_generated/api";

/** Leaves for the page of Google, which returns to this one. */
export function useGoogle() {
  const { signIn } = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  return {
    /** Why the last visit to Google did not end well. */
    problem: flowError?.error,
    /** Whether it is on its way there. */
    start: async (): Promise<"leaving" | "back" | "failed"> => {
      const result = await signIn();
      if (result.status === "redirect") return "leaving";
      console.error("Google sign-in did not start", result.userError.cause);
      return "failed";
    },
  };
}
