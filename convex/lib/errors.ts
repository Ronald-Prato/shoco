import { ConvexError } from "convex/values";
import type { AppErrorCode } from "../../shared/errors";

/** Fails with a code the app can translate. The transaction rolls back. */
export function fail(code: AppErrorCode, detail?: string): never {
  throw new ConvexError({ code, ...(detail === undefined ? {} : { detail }) });
}
