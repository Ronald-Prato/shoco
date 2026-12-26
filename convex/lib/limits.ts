import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "../_generated/api";
import type { MutationCtx } from "../_generated/server";
import { fail } from "./errors";

const limiter = new RateLimiter(components.rateLimiter, {
  issue: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 60 },
  saveDraft: { kind: "token bucket", rate: 120, period: MINUTE, capacity: 120 },
  uploadLogo: { kind: "token bucket", rate: 20, period: HOUR, capacity: 10 },
  voice: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
  voiceTotal: { kind: "token bucket", rate: 1000, period: 24 * HOUR, capacity: 300 },
});

export async function limit(
  ctx: MutationCtx,
  name: "issue" | "saveDraft" | "uploadLogo" | "voice" | "voiceTotal",
  key: string,
): Promise<void> {
  const { ok } = await limiter.limit(ctx, name, { key });
  if (!ok) fail("tooFast");
}
