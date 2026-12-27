import { type OauthFlowError, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { useLocalSearchParams } from "expo-router";
import { openAuthSessionAsync } from "expo-web-browser";
import { api } from "@convex/_generated/api";
import { APP_RETURN_PATH, APP_RETURN_URL } from "@shared/links";

/**
 * Google only lets people sign in with a real browser, so it opens over the app. It comes
 * back through a page of the backend, which leads to SignedIn.
 */
export function useGoogle() {
  const { signIn } = useSignInWithGoogle(api.auth);
  const { problem } = useLocalSearchParams<{ problem?: OauthFlowError["error"] }>();
  return {
    problem,
    start: async (): Promise<"leaving" | "back" | "failed"> => {
      const redirectTo = `${process.env.EXPO_PUBLIC_CONVEX_SITE_URL}${APP_RETURN_PATH}`;
      const result = await signIn({ redirectTo });
      if (result.status === "error") {
        console.error("Google sign-in did not start", result.userError.cause);
        return "failed";
      }
      await openAuthSessionAsync(result.redirect.toString(), APP_RETURN_URL);
      return "back";
    },
  };
}
