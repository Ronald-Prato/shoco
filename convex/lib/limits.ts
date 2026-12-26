import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "../_generated/api";
import type { MutationCtx } from "../_generated/server";
import { fail } from "./errors";

const LIMITS = {
  issue: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 60 },
  saveDraft: { kind: "token bucket", rate: 120, period: MINUTE, capacity: 120 },
  uploadLogo: { kind: "token bucket", rate: 20, period: HOUR, capacity: 10 },
  voice: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
  /** The same notes, while they are being said. */
  voiceLive: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
  voiceLiveTotal: { kind: "token bucket", rate: 1000, period: 24 * HOUR, capacity: 300 },
  /** A few for each second that somebody talks. */
  voicePoint: { kind: "token bucket", rate: 4000, period: HOUR, capacity: 1000 },
  voiceTotal: { kind: "token bucket", rate: 1000, period: 24 * HOUR, capacity: 300 },
} as const;
const limiter = new RateLimiter(components.rateLimiter, LIMITS);

export async function limit(
  ctx: MutationCtx,
  name: keyof typeof LIMITS,
  key: string,
): Promise<void> {
  const { ok } = await limiter.limit(ctx, name, { key });
  if (!ok) fail("tooFast");
}
