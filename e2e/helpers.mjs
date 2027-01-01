import { randomUUID } from "node:crypto";
import { APP_URL } from "./stack.mjs";

export const DESKTOP = { width: 1360, height: 900 };
export const PHONE = { width: 390, height: 844 };

/** A page of its own, with English texts, that fails on any error of the app. */
export async function openPage(browser, viewport = DESKTOP) {
  const context = await browser.newContext({
    viewport,
    locale: "en-US",
    timezoneId: "America/Aruba",
    acceptDownloads: true,
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: APP_URL });
  const page = await context.newPage();
  // Generous on purpose: machines that run CI are slow, and a passing flow never waits this long.
  page.setDefaultTimeout(process.env.CI ? 30_000 : 8_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  return { page, context, problems };
}

/**
 * Opens a page of the app. Right after a save the app takes its spare entry out of
 * the history, and Chrome cancels a visit that starts in that instant.
 */
export async function visit(page, path) {
  const open = () => page.goto(`${APP_URL}${path}`);
  await open().catch((error) => {
    if (!error.message.includes("ERR_ABORTED")) throw error;
    return open();
  });
}

export const button = (page, name) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
export const field = (page, name) => page.getByLabel(name, { exact: true });

/** What is behind the "More" of the menu of a phone. */
export async function openMore(page, name) {
  await button(page.getByRole("navigation", { name: "Main menu" }), "More").click();
  await page.getByRole("menuitem", { name }).click();
}

/** The button says which language is in use, so it is found by any of them. */
export async function chooseLanguage(page, name) {
  await button(page, /: (English|Español|Papiamento)$/).click();
  await page.getByRole("menuitemradio", { name }).click();
}

export async function signIn(page, username = `user${randomUUID().slice(0, 8)}`) {
  await page.goto(APP_URL);
  await field(page, "Test user").fill(username);
  await button(page, "Continue as test user").click();
  return username;
}

export async function setUpBusiness(page, name = "Cunucu Studio VBA") {
  await field(page, "Legal name").fill(name);
  await button(page, "Continue").click();
  await field(page, "Address").fill("Caya G.F. Betico Croes 12\nOranjestad, Aruba");
  await button(page, "Continue").click();
  await field(page, "Persoonsnummer").fill("12345678");
  await button(page, "Continue").click();
  await page.getByRole("checkbox").click();
  await button(page, "Continue").click();
  await page.getByRole("heading", { name: "Sales", level: 1 }).waitFor();
}

export async function addClient(page, name = "Playa Kitchen NV", contact = {}) {
  await button(page, "Choose a client").click();
  await field(page, "Name").fill(name);
  await field(page, "Address").fill("J.E. Irausquin Blvd 45\nNoord, Aruba");
  if (contact.phone) await field(page, "Phone").fill(contact.phone);
  if (contact.email) await field(page, "Email").fill(contact.email);
  await button(page, "Save").click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
}

/** What was closed fades for a moment, as a copy that only the eye finds. */
export const faded = (page) =>
  page.locator("body > [inert]").first().waitFor({ state: "detached" });

/** What comes into the page rises while it appears: it is in its place once all of it is seen. */
export const arrived = async (locator) =>
  locator.page().waitForFunction(
    (element) => {
      for (let each = element; each; each = each.parentElement)
        if (getComputedStyle(each).opacity !== "1") return false;
      return true;
    },
    await locator.elementHandle(),
  );

/** From the page of the client. */
export async function editClient(page) {
  await button(page, "More actions").click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
}

export async function fillLine(page, number, description, quantity, price) {
  await field(page, `Description, line ${number}`).fill(description);
  await field(page, `Qty, line ${number}`).fill(quantity);
  await field(page, `Price, line ${number}`).fill(price);
}

/** Presses the button of the page and then the one of the confirmation. */
export async function issue(page, label = "Issue invoice") {
  await button(page, label).click();
  await button(page.getByRole("dialog"), label).click();
  await page.getByText(/ is ready$/).waitFor();
}

/** From signing in to an issued invoice of AWG 2,150.00. */
export async function firstInvoice(page) {
  await signIn(page);
  await setUpBusiness(page);
  await visit(page, "/editor/new");
  await addClient(page, "Playa Kitchen NV", { phone: "593 0000", email: "ap@example.com" });
  await fillLine(page, 1, "Website design", "1", "1850");
  await button(page, "Add another line").click();
  await fillLine(page, 2, "Photography session", "2,5", "120.00");
  await issue(page);
}

export async function recordPayment(page, amount, action = "Record payment") {
  await button(page, action).click();
  const dialog = page.getByRole("dialog");
  if (amount) await field(dialog, "Amount").fill(amount);
  await button(dialog, action).click();
  await dialog.waitFor({ state: "detached" });
}

/** Lets the page talk to the backend until it is paused, as on a network that hangs. */
export async function pausable(page) {
  let paused = false;
  const waiting = [];
  await page.routeWebSocket(/\/sync$/, (socket) => {
    const server = socket.connectToServer();
    const pass = (to) => (message) => {
      if (paused) waiting.push(() => to.send(message));
      else to.send(message);
    };
    socket.onMessage(pass(server));
    server.onMessage(pass(socket));
  });
  return {
    pause: () => (paused = true),
    resume: () => {
      paused = false;
      for (const send of waiting.splice(0)) send();
    },
  };
}

export async function downloadFrom(page, press) {
  const [download] = await Promise.all([page.waitForEvent("download"), press()]);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  return { name: download.suggestedFilename(), bytes: Buffer.concat(chunks) };
}
