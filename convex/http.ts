import { httpRouter } from "convex/server";
import { APP_RETURN_PATH, APP_RETURN_URL } from "../shared/links";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { SHARED_PDF_PATH } from "./sharedInvoices";

const http = httpRouter();

/**
 * The PDF behind a public link. The address of a stored file works for ever, so the
 * customer gets this one instead: it stops with the link.
 */
http.route({
  path: SHARED_PDF_PATH,
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const token = new URL(request.url).searchParams.get("token") ?? "";
    const pdfId = await ctx.runQuery(internal.sharedInvoices.pdf, { token });
    const pdf = pdfId && (await ctx.storage.get(pdfId));
    // The app has another origin. Who has the token may read the file from anywhere.
    const headers = { "access-control-allow-origin": "*", "cache-control": "no-store" };
    if (!pdf) return new Response(null, { status: 404, headers });
    return new Response(pdf, { headers: { ...headers, "content-type": "application/pdf" } });
  }),
});

/**
 * Google sends people back to an address of the web only, so the app for phones is reached
 * through this one. The code is of no use to anyone else: it needs the secret that stayed
 * in the app that asked for it.
 */
http.route({
  path: APP_RETURN_PATH,
  method: "GET",
  handler: httpAction(async (_ctx, request) => {
    const given = new URL(request.url).searchParams;
    const passed = new URLSearchParams();
    for (const name of ["convexAuthCode", "convexAuthError"]) {
      const value = given.get(name);
      if (value !== null) passed.set(name, value);
    }
    const location = `${APP_RETURN_URL}?${passed}`;
    return new Response(null, {
      status: 302,
      headers: { location, "cache-control": "no-store", "referrer-policy": "no-referrer" },
    });
  }),
});

export default http;
