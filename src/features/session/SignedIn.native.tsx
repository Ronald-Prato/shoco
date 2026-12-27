import { type OauthFlowError, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { api } from "@convex/_generated/api";
import { Loading } from "@/ui/Feedback";

/**
 * Where the browser returns to after Google. It is a page, and not the end of what the button
 * started, because the phone may have closed the app while the browser was in front.
 */
export function SignedIn() {
  const { convexAuthCode: code, convexAuthError: refused } = useLocalSearchParams<{
    convexAuthCode?: string;
    convexAuthError?: string;
  }>();
  const { signIn } = useSignInWithGoogle(api.auth);
  const router = useRouter();
  /** The code works once. */
  const used = useRef<string>(undefined);
  useEffect(() => {
    const end = (problem?: OauthFlowError["error"]) =>
      router.replace({ pathname: "/", params: problem ? { problem } : {} });
    if (!code) return end(refused === "access_denied" ? "ACCESS_DENIED" : "OTHER_ERROR");
    if (used.current === code) return;
    used.current = code;
    void signIn({ code }).then((result) => {
      if (result.status === "complete") return end();
      console.error("Google sign-in did not finish", result.userError);
      end(result.userError.error);
    });
  }, [code, refused, signIn, router]);
  return <Loading fill />;
}
