/**
 * Runs every flow against the local stack, all at the same time.
 *
 *   bun run test:e2e            starts and stops the stack
 *   bun run test:e2e --running  uses the one `node e2e/stack.mjs` keeps open
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import { flows } from "./flows.mjs";
import { openPage } from "./helpers.mjs";
import { startStack } from "./stack.mjs";

const FAILURES = join(import.meta.dirname, "../.e2e/failures");

const stack = process.argv.includes("--running") ? null : await startStack();
// The Chrome of the machine, unless a downloaded Chromium is asked for.
const browser = await chromium.launch({ channel: process.env.E2E_BROWSER ?? "chrome" });

async function runFlow([name, flow]) {
  const started = Date.now();
  const { page, context, problems } = await openPage(browser);
  try {
    await flow({ browser, page });
    if (problems.length > 0) throw new Error(`Errors in the console:\n${problems.join("\n")}`);
    console.log(`✓ ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
    return true;
  } catch (error) {
    await mkdir(FAILURES, { recursive: true });
    const screenshot = join(FAILURES, `${name.replace(/\W+/g, "-")}.png`);
    await page.screenshot({ path: screenshot }).catch(() => {});
    console.error(`✗ ${name}\n${error.stack}\n  at ${page.url()}\n  see ${screenshot}`);
    return false;
  } finally {
    await context.close();
  }
}

const results = await Promise.all(Object.entries(flows).map(runFlow));
await browser.close();
stack?.stop();
process.exit(results.every(Boolean) ? 0 : 1);
