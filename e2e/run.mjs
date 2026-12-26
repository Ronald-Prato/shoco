/**
 * Runs every flow against the local stack, several at the same time.
 *
 *   bun run test:e2e            starts and stops the stack
 *   bun run test:e2e --running  uses the one `node e2e/stack.mjs` keeps open
 *   bun run test:e2e phone      runs only the flows with "phone" in their name
 */
import { mkdir } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { flows } from "./flows.mjs";
import { openPage } from "./helpers.mjs";
import { startStack } from "./stack.mjs";

const FAILURES = join(import.meta.dirname, "../.e2e/failures");

const stack = process.argv.includes("--running") ? null : await startStack();
// The Chrome of the machine, unless a downloaded Chromium is asked for.
const browser = await chromium.launch({
  channel: process.env.E2E_BROWSER ?? "chrome",
  // A microphone that beeps, on machines that may have none.
  args: ["--use-fake-device-for-media-stream"],
});

async function runFlow([name, flow]) {
  const started = Date.now();
  const { page, context, problems } = await openPage(browser);
  try {
    await flow({ browser, page, problems });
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

const words = process.argv.slice(2).filter((word) => !word.startsWith("--"));
const pending = Object.entries(flows).filter(([name]) =>
  words.every((word) => name.includes(word)),
);
const results = [];
async function worker() {
  for (let flow = pending.shift(); flow; flow = pending.shift()) results.push(await runFlow(flow));
}
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() / 2) }, worker));
await browser.close();
stack?.stop();
process.exit(results.every(Boolean) ? 0 : 1);
