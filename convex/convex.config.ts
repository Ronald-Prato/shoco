import google from "@convex-dev/auth/components/google/convex.config.js";
import password from "@convex-dev/auth/components/password/convex.config.js";
import username from "@convex-dev/auth/components/username/convex.config.js";
import aggregate from "@convex-dev/aggregate/convex.config.js";
import auth from "@convex-dev/auth/convex.config.js";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    AUTH_GOOGLE_CLIENT_ID: v.string(),
    AUTH_GOOGLE_CLIENT_SECRET: v.string(),
    /** For voice notes. */
    OPENAI_API_KEY: v.string(),
    /** Another address for the same API. The tests have one of their own. */
    OPENAI_BASE_URL: v.optional(v.string()),
    /** For the blanks that shimmer during a voice note. Without it, they wait until the end. */
    JEV_API_KEY: v.optional(v.string()),
    /** Another address for the same API, as above. */
    JEV_BASE_URL: v.optional(v.string()),
    /** Origins the sign-in may return to, separated by commas. */
    SITE_URL: v.optional(v.string()),
    /** "enabled" only on throwaway local backends. See auth.ts. */
    TEST_SIGN_IN: v.optional(v.string()),
  },
});

app.use(auth);
app.use(password);
app.use(username);
app.use(rateLimiter);
app.use(aggregate);
// Google's redirect URI is <deployment>.convex.site/oauth/google/callback.
app.use(google, {
  httpPrefix: "/oauth/google",
  env: {
    CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET,
  },
});

export default app;
