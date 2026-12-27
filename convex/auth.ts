import { setupGoogle } from "@convex-dev/auth/methods/google/server";
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { components, internal } from "./_generated/api";
import { env } from "./_generated/server";

const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: [
    ...(env.SITE_URL ?? "http://localhost:8081").split(","),
    // For the app for phones. See http.ts.
    env.CONVEX_SITE_URL,
  ],
}).attachUserCallbacks({
  createUser: internal.users.createFromGoogle,
  onSignIn: internal.users.refreshFromGoogle,
});

/**
 * For automated tests on local backends. `createForTests` refuses every sign-up
 * unless TEST_SIGN_IN is enabled, so on a real deployment no password account can exist.
 */
export const { signUpWithUsernamePassword, signInWithUsernamePassword } = setupUsernamePassword(
  auth,
  { component: components.authPassword, usernameComponent: components.authUsername },
).attachUserCallbacks({ createUser: internal.users.createForTests });
