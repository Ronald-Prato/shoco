/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as auth from "../auth.js";
import type * as clients from "../clients.js";
import type * as companies from "../companies.js";
import type * as credits from "../credits.js";
import type * as crons from "../crons.js";
import type * as http from "../http.js";
import type * as invoices from "../invoices.js";
import type * as items from "../items.js";
import type * as lib_clients from "../lib/clients.js";
import type * as lib_credits from "../lib/credits.js";
import type * as lib_documents from "../lib/documents.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_functions from "../lib/functions.js";
import type * as lib_image from "../lib/image.js";
import type * as lib_input from "../lib/input.js";
import type * as lib_ledger from "../lib/ledger.js";
import type * as lib_limits from "../lib/limits.js";
import type * as lib_meter from "../lib/meter.js";
import type * as lib_noteAgent from "../lib/noteAgent.js";
import type * as lib_pointer from "../lib/pointer.js";
import type * as payments from "../payments.js";
import type * as pdf from "../pdf.js";
import type * as receipts from "../receipts.js";
import type * as reports from "../reports.js";
import type * as sharedInvoices from "../sharedInvoices.js";
import type * as users from "../users.js";
import type * as voice from "../voice.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  auth: typeof auth;
  clients: typeof clients;
  companies: typeof companies;
  credits: typeof credits;
  crons: typeof crons;
  http: typeof http;
  invoices: typeof invoices;
  items: typeof items;
  "lib/clients": typeof lib_clients;
  "lib/credits": typeof lib_credits;
  "lib/documents": typeof lib_documents;
  "lib/errors": typeof lib_errors;
  "lib/functions": typeof lib_functions;
  "lib/image": typeof lib_image;
  "lib/input": typeof lib_input;
  "lib/ledger": typeof lib_ledger;
  "lib/limits": typeof lib_limits;
  "lib/meter": typeof lib_meter;
  "lib/noteAgent": typeof lib_noteAgent;
  "lib/pointer": typeof lib_pointer;
  payments: typeof payments;
  pdf: typeof pdf;
  receipts: typeof receipts;
  reports: typeof reports;
  sharedInvoices: typeof sharedInvoices;
  users: typeof users;
  voice: typeof voice;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  aggregate: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregate">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
};
