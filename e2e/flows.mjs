/** What a business does with the app. Every flow has its own account, so they run side by side. */
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import {
  addClient,
  arrived,
  button,
  chooseLanguage,
  DESKTOP,
  downloadFrom,
  editClient,
  faded,
  field,
  fillLine,
  firstInvoice,
  issue,
  openMore,
  openPage,
  pausable,
  PHONE,
  recordPayment,
  setUpBusiness,
  signIn,
  visit,
} from "./helpers.mjs";
import { willHear, willPointAt } from "./openai.mjs";
import { APP_URL, rowsOf, runInternal } from "./stack.mjs";

/** A red square: the smallest useful logo. */
const LOGO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC",
  "base64",
);

/** Records for a moment, as a person would, and sends it. */
async function speak(page, name) {
  await button(page, name).first().click();
  // From when it records, not from the press: a microphone takes a while to open.
  await button(page, "Send").waitFor();
  await page.waitForTimeout(900);
  await button(page, "Send").click();
}

/** What a receipt says. While it is printed there is a drawing of it too. */
const receiptPaper = (page, number) => page.getByRole("region", { name: `Preview of ${number}` });

export const flows = {
  async "makes a receipt from a voice note, and only when it is approved"({ page }) {
    await page.setViewportSize(PHONE);
    // The live text: a word as soon as there is sound.
    await page.routeWebSocket(/^wss:\/\/api\.openai\.com\//, (socket) => {
      let heard = false;
      socket.onMessage((message) => {
        const { type } = JSON.parse(message);
        if (type === "input_audio_buffer.append" && !heard) {
          heard = true;
          const delta = "conversation.item.input_audio_transcription.delta";
          socket.send(JSON.stringify({ type: delta, delta: "Sorry" }));
        }
        if (type !== "input_audio_buffer.commit") return;
        // At the end it says how much sound it charges.
        const completed = "conversation.item.input_audio_transcription.completed";
        socket.send(JSON.stringify({ type: completed, usage: { type: "duration", seconds: 2 } }));
      });
    });
    await signIn(page);
    const shop = `Voice Shop ${Date.now()}`;
    await setUpBusiness(page, shop);
    // One way in: the microphone is next to the receipt, not in the list.
    const main = page.getByRole("main");
    await main.getByRole("link", { name: "Make receipt" }).waitFor();
    assert.equal(await button(page, "Voice note").count(), 0);
    await main.getByRole("link", { name: "Make receipt" }).click();
    await page.getByRole("heading", { name: "New receipt", level: 1 }).waitFor();
    // Without permission, it says what to do.
    await button(page, "Voice note").click();
    await page.getByText(/^Allow the microphone for this site/).waitFor();
    await page
      .context()
      .grantPermissions(["microphone", "clipboard-read", "clipboard-write"], { origin: APP_URL });

    // Nothing for a receipt: it stays where it was.
    await willHear("Hello, testing");
    await speak(page, "Voice note");
    await page.getByText("We heard “Hello, testing”, but nothing for a receipt.").waitFor();
    // What was of no use costs nothing.
    await button(page, "100 credits for voice notes").waitFor();
    // Cancelled: nothing is sent.
    await button(page, "Voice note").click();
    await button(page, "Cancel voice note").click();
    await button(page, "Send").waitFor({ state: "detached" });
    await button(page, "100 credits for voice notes").waitFor();

    await willHear("A receipt for Jon Doe, a haircut for 30 florins, and a shampoo", {
      customer: "Jon Doe",
      method: "card",
      add: [{ description: "Haircut", price: 30 }, { description: "Shampoo" }],
    });
    await speak(page, "Voice note");
    // The paper has what was said, and asks for what was not.
    await button(page, "Say what to change").waitFor();
    await button(page, "99 credits for voice notes").waitFor();
    assert.equal(await field(page, "Customer").inputValue(), "Jon Doe");
    assert.equal(await field(page, "Description, line 1").inputValue(), "Haircut");
    assert.equal(await field(page, "Price, line 1").inputValue(), "30.00");
    assert.equal(await field(page, "Price, line 2").getAttribute("aria-invalid"), "true");
    await page.getByText("Complete the highlighted fields").waitFor();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `The page is ${overflow}px too wide`);

    // By hand first, and then by voice: neither undoes the other.
    await field(page, "Price, line 2").fill("12.5");
    await willHear("Sorry, the haircut was 40", { change: [{ line: 1, price: 40 }] });
    // The price that the note is about shimmers before the note ends, and only that one.
    await willPointAt("1.price");
    await button(page, "Say what to change").click();
    const shimmering = page.locator('[aria-busy="true"]');
    await field(page, "Price, line 1").and(shimmering).waitFor();
    await button(page, "Send").waitFor();
    assert.equal(await shimmering.count(), 1);
    assert.equal(await field(page, "Price, line 1").inputValue(), "30.00");
    await page.waitForTimeout(700);
    await button(page, "Send").click();
    await button(page, "Make receipt · AWG 52.50").waitFor();
    assert.equal(await field(page, "Price, line 2").inputValue(), "12.50");
    assert.equal(await shimmering.count(), 0);
    // Without a hint, what changes shimmers for a moment before it does.
    await willPointAt();
    await willHear("Without the shampoo", { remove: [2] });
    await speak(page, "Say what to change");
    await field(page, "Description, line 2").and(shimmering).waitFor();
    // Nothing was made until now.
    await button(page, "Make receipt · AWG 40.00").click();
    await page.getByRole("heading", { name: "R-00001", level: 1 }).waitFor();
    const paper = receiptPaper(page, "R-00001");
    await paper.getByText("CUSTOMER: Jon Doe", { exact: true }).waitFor();
    await paper.getByText("CARD", { exact: true }).waitFor();

    // The last credit, and after it a way to ask for more.
    const companies = await rowsOf("companies");
    const { _id: companyId } = companies.find(({ issuer }) => issuer.legalName === shop);
    await runInternal("credits:grant", { companyId, credits: -96 });
    await visit(page, "/receipts/new");
    await button(page, "1 credit for voice notes").waitFor();
    await willHear("A comb for 5", { add: [{ description: "Comb", price: 5 }] });
    await button(page, "Voice note").click();
    await button(page, "Send").waitFor();
    // It does not say what it spends. Where the credit ends, what was said is sent by itself.
    await page.getByText("0:25", { exact: true }).waitFor({ timeout: 30_000 });
    assert.equal(
      await page
        .getByText(/\bcredits?\b/)
        .and(page.locator(":visible"))
        .count(),
      0,
    );
    await button(page, "No credits for voice notes").waitFor();
    assert.equal(await field(page, "Description, line 1").inputValue(), "Comb");
    await button(page, "Say what to change").click();
    const dialog = page.getByRole("dialog", { name: "You have no credits left" });
    await button(dialog, "Ask for more credits").click();
    await dialog.getByText("We have your request.", { exact: false }).waitFor();
    assert.equal(await button(dialog, "Ask for more credits").count(), 0);
    assert.equal(await button(page, "Send").count(), 0);
    const asked = await rowsOf("creditRequests");
    assert.deepEqual(
      asked.filter((row) => row.companyId === companyId).map(({ left }) => left),
      [0],
    );
    // The new ones show up without doing anything.
    await runInternal("credits:grant", { companyId, credits: 25 });
    await page.getByRole("dialog", { name: "25 credits left" }).waitFor();
    // OpenAI said how much sound it charges. A note sent at once may end before it is live.
    const notes = (await rowsOf("voiceNotes")).filter((row) => row.companyId === companyId);
    const charged = notes.filter(({ status }) => status === "charged");
    assert.equal(charged.length, 4);
    const live = charged.flatMap((note) => note.live ?? []);
    assert.ok(live.length > 0);
    for (const use of live) assert.deepEqual(use, { seconds: 2, source: "openai" });
    await visit(page, "/settings?section=account");
    await page.getByText("25 of 29 left").waitFor();
  },

  async "makes a receipt that the customer opens with the QR code"({ browser, page }) {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await setUpBusiness(page);
    // The taxes are put away: nothing in the menu leads to them.
    const menu = page.getByRole("navigation", { name: "Main menu" });
    const names = await menu
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getAttribute("aria-label")));
    assert.deepEqual(names, ["Sales", "Clients", "Dashboard"]);
    await button(menu, "More").click();
    await page.getByRole("menuitem", { name: "Settings" }).waitFor();
    assert.deepEqual(await page.getByRole("menuitem").allInnerTexts(), ["Inventory", "Settings"]);
    await page.keyboard.press("Escape");
    await button(menu, "Create").click();
    await page.getByRole("menuitem", { name: "Make receipt" }).click();

    // It has the whole screen, as an invoice does. Going back keeps what was typed.
    await page.getByRole("heading", { name: "New receipt", level: 1 }).waitFor();
    assert.equal(await menu.count(), 0);
    await field(page, "Customer").fill("Jon Doe");
    await button(page, "Back").click();
    await page.getByRole("heading", { name: "Sales", level: 1 }).waitFor();
    await button(menu, "Create").click();
    await page.getByRole("menuitem", { name: "Make receipt" }).click();
    assert.equal(await field(page, "Customer").inputValue(), "Jon Doe");
    await field(page, "Customer").fill("");

    // What is missing gets the focus.
    await button(page, /^Make receipt/).click();
    await page.getByText("Complete the highlighted fields").waitFor();
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "Description, line 1",
    );
    // From one blank to the next, and to another line, without leaving the keyboard.
    await page.keyboard.type("Pan bati");
    await page.keyboard.press("Enter");
    await page.keyboard.type("3,50");
    await field(page, "Qty, line 1").fill("2");
    await field(page, "Price, line 1").press("Enter");
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "Description, line 2",
    );
    await fillLine(page, 2, "Batido di mango", "1.5", "7");
    await page.getByRole("radio", { name: "Card" }).click();
    // On leaving a number, it shows how it was read.
    assert.equal(await field(page, "Price, line 1").inputValue(), "3.50");
    assert.equal(await field(page, "Price, line 2").inputValue(), "7.00");
    // Half a sale survives a reload, and says the same in another language.
    await page.evaluate(() => localStorage.setItem("shoco.locale", "es"));
    await page.reload();
    assert.equal(await field(page, "Cant., línea 2").inputValue(), "1,5");
    await page.evaluate(() => localStorage.setItem("shoco.locale", "en"));
    await page.reload();
    assert.equal(await field(page, "Description, line 2").inputValue(), "Batido di mango");
    await button(page, "Make receipt · AWG 17.50").click();

    await page.getByRole("heading", { name: "R-00001", level: 1 }).waitFor();
    const paper = receiptPaper(page, "R-00001");
    for (const text of ["CUNUCU STUDIO VBA", "RECEIPT: R-00001", "CARD", "AWG 17.50"]) {
      await paper.getByText(text, { exact: true }).waitFor();
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `The page is ${overflow}px too wide`);
    const pdf = await downloadFrom(page, () => button(page, "PDF").click());
    assert.equal(pdf.name, "R-00001.pdf");
    assert.equal((await PDFDocument.load(pdf.bytes)).getPageCount(), 1);
    const [chat] = await Promise.all([
      page.context().waitForEvent("page"),
      button(page, "WhatsApp").click(),
    ]);
    await chat.close();
    await button(page, "Copy link").click();
    await page.getByText("Link copied").waitFor();
    const link = await page.evaluate(() => navigator.clipboard.readText());

    // The customer has no account, and sees at once that it was voided.
    const customer = await openPage(browser, PHONE);
    await customer.page.goto(link);
    // On the paper, and large over it.
    const printed = customer.page.getByRole("region", { name: "Preview of R-00001" });
    await printed.getByText("AWG 17.50", { exact: true }).waitFor();
    await button(page, "More actions").click();
    await page.getByRole("menuitem", { name: "Void receipt" }).click();
    await button(page.getByRole("dialog"), "Void receipt").click();
    await customer.page.getByText("*** VOID ***").waitFor();
    await button(page, "More actions").click();
    await page.getByRole("menuitem", { name: "Turn off public link" }).click();
    await customer.page.getByText("This link is not active").waitFor();
    assert.deepEqual(customer.problems, []);
    await customer.context.close();

    // The next one is clean and has the next number.
    await visit(page, "/receipts/new");
    assert.equal(await field(page, "Description, line 1").inputValue(), "");
    await fillLine(page, 1, "Coffee", "1", "4");
    await button(page, "Make receipt · AWG 4.00").click();
    await page.getByRole("heading", { name: "R-00002", level: 1 }).waitFor();
    await visit(page, "/receipts");
    await page.getByRole("link", { name: /Pan bati and 1 more.*Void/ }).waitFor();
    await page.getByRole("link", { name: /Coffee/ }).waitFor();
  },

  async "sees how the business is doing and downloads the history"({ page }) {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await setUpBusiness(page);
    const menu = page.getByRole("navigation", { name: "Main menu" });
    await menu.getByRole("link", { name: "Dashboard" }).click();
    // With nothing to show, it says how to start.
    await page.getByText("See how your business is doing").waitFor();
    assert.equal(await button(page, "Download").count(), 0);

    const sell = async (number, customer, currency, price) => {
      await visit(page, "/receipts/new");
      if (customer) await field(page, "Customer").fill(customer);
      await fillLine(page, 1, "Pan bati", "2", price);
      await page.getByRole("radio", { name: currency }).click();
      await button(page, /^Make receipt/).click();
      await page.getByRole("heading", { name: number, level: 1 }).waitFor();
    };
    await sell("R-00001", "Jon Doe", "AWG", "5");
    await sell("R-00002", "", "USD", "10");
    await sell("R-00003", "Nobody", "AWG", "500");
    await button(page, "More actions").click();
    await page.getByRole("menuitem", { name: "Void receipt" }).click();
    await button(page.getByRole("dialog"), "Void receipt").click();
    await page.getByText("Receipt voided").waitFor();

    // 10 florins and 20 dollars. The void one does not count.
    await menu.getByRole("link", { name: "Dashboard" }).click();
    await page.getByText("AWG 45.80", { exact: true }).first().waitFor();
    await page.getByText("One void receipt does not count.", { exact: false }).waitFor();
    const products = page.getByRole("region", { name: "What sells the most" });
    await products.getByText("4 sold").waitFor();
    const customers = page.getByRole("region", { name: "Who spends the most" });
    await customers.getByText("Jon Doe").waitFor();
    assert.equal(await customers.getByText("Nobody").count(), 0);
    // The chart reads itself with the arrows, for those who cannot point at it.
    const trend = page.getByRole("slider", { name: "Sales over time" });
    assert.match(await trend.getAttribute("aria-valuetext"), /AWG 45\.80/);
    await trend.press("ArrowLeft");
    assert.match(await trend.getAttribute("aria-valuetext"), /AWG 0\.00/);
    for (const period of ["7 days", "12 months"]) {
      await page.getByRole("radio", { name: period }).click();
      await page.getByText(`No sales in the ${period} before to compare with`).waitFor();
      await page.getByText("AWG 45.80", { exact: true }).first().waitFor();
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `The page is ${overflow}px too wide`);

    const download = async (format) => {
      await button(page, "Download").click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("radio", { name: format }).click();
      const file = await downloadFrom(page, () => button(dialog, "Download").click());
      await dialog.waitFor({ state: "detached" });
      return file;
    };
    const excel = await download("Excel");
    assert.match(excel.name, /^shoco-receipts-.*\.xlsx$/);
    const sheets = unzipSync(excel.bytes);
    assert.match(strFromU8(sheets["xl/workbook.xml"]), /Receipts.*Products sold.*By month/);
    assert.match(strFromU8(sheets["xl/worksheets/sheet1.xml"]), /<v>35\.8<\/v>/);
    const csv = await download("CSV");
    assert.match(csv.name, /^shoco-receipts-.*\.csv$/);
    const rows = csv.bytes.toString("utf8").trim().split("\r\n");
    assert.equal(rows.length, 4);
    assert.match(rows[1], /^R-00001,.*,Jon Doe,Cash,AWG,10,10,Valid,Pan bati$/);
    assert.match(rows[3], /^R-00003,.*,1000,0,Void,Pan bati$/);
  },

  async "sees invoices in the dashboard, on their own and with the receipts"({ page }) {
    await firstInvoice(page);
    await page.setViewportSize(PHONE);
    // With an invoice and no receipts, there is something to show already.
    await visit(page, "/dashboard");
    const main = page.getByRole("main");
    await main.getByText("AWG 2,150.00", { exact: true }).first().waitFor();
    await visit(page, "/invoices");
    await page.getByRole("link", { name: /INV-00001/ }).click();
    await recordPayment(page, "1000");
    await visit(page, "/receipts/new");
    await field(page, "Customer").fill("Jon Doe");
    await fillLine(page, 1, "Pan bati", "2", "5");
    await button(page, /^Make receipt/).click();
    await page.getByRole("heading", { name: "R-00001", level: 1 }).waitFor();

    await visit(page, "/dashboard");
    await main.getByText("AWG 2,160.00", { exact: true }).first().waitFor();
    const customers = page.getByRole("region", { name: "Who spends the most" });
    await customers.getByText("Playa Kitchen NV").waitFor();
    await customers.getByText("Jon Doe").waitFor();
    await page.getByRole("region", { name: "When you sell the most" }).waitFor();

    await page.getByRole("radio", { name: "Invoices" }).click();
    await main.getByText("Invoiced", { exact: true }).waitFor();
    await main.getByText("AWG 2,150.00", { exact: true }).first().waitFor();
    const paid = page.getByRole("region", { name: "How much is paid" });
    await paid.getByText("AWG 1,000.00").waitFor();
    await paid.getByText("AWG 1,150.00").waitFor();
    await page.getByRole("region", { name: "How you get paid" }).getByText("1 payment").waitFor();
    assert.equal(await customers.getByText("Jon Doe").count(), 0);
    // An invoice has a date, not an hour.
    assert.equal(await page.getByRole("region", { name: "When you sell the most" }).count(), 0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `The page is ${overflow}px too wide`);

    await page.getByRole("radio", { name: "Receipts" }).click();
    await main.getByText("AWG 10.00", { exact: true }).first().waitFor();
    await customers.getByText("Jon Doe").waitFor();
    assert.equal(await customers.getByText("Playa Kitchen NV").count(), 0);
  },

  async "downloads every receipt and invoice as a PDF, in one file"({ page }) {
    await firstInvoice(page);
    await visit(page, "/receipts/new");
    await fillLine(page, 1, "Pan bati", "2", "5");
    await button(page, /^Make receipt/).click();
    await page.getByRole("heading", { name: "R-00001", level: 1 }).waitFor();
    await visit(page, "/dashboard");
    const dialog = page.getByRole("dialog");
    const choose = async (range) => {
      await button(page, "Download").click();
      await dialog.getByRole("radio", { name: range }).click();
      await dialog.getByRole("radio", { name: "PDF" }).click();
    };
    await choose("Last month");
    await button(dialog, "Download").click();
    await page.getByText("No documents in those dates").waitFor();
    await button(dialog, "Cancel").click();
    await dialog.waitFor({ state: "detached" });

    // It can be stopped halfway, and then nothing is downloaded.
    let downloads = 0;
    page.on("download", () => downloads++);
    let release;
    const held = new Promise((resolve) => (release = resolve));
    await page.route("**/api/storage/**", async (route) => {
      await held;
      await route.continue();
    });
    await page.waitForTimeout(1500);
    await choose("All");
    await button(dialog, "Download").click();
    await dialog.getByText("0 of 2 documents").waitFor();
    await button(dialog, "Cancel").click();
    await dialog.waitFor({ state: "detached" });
    release();
    await page.waitForTimeout(1000);
    assert.equal(downloads, 0);

    await choose("All");
    const zip = await downloadFrom(page, () => button(dialog, "Download").click());
    assert.match(zip.name, /^shoco-documents-.*\.zip$/);
    const files = unzipSync(zip.bytes);
    assert.deepEqual(Object.keys(files).sort(), [
      "invoices/INV-00001_Playa-Kitchen-NV.pdf",
      "receipts/R-00001.pdf",
    ]);
    for (const file of Object.values(files)) assert.equal(strFromU8(file.slice(0, 5)), "%PDF-");
    await dialog.waitFor({ state: "detached" });
  },

  async "sets up receipts and reuses saved items"({ page }) {
    await signIn(page);
    await setUpBusiness(page);
    await visit(page, "/items");
    await button(page, "New item").first().click();
    const dialog = page.getByRole("dialog");
    await field(dialog, "Description").fill("Keshi yena");
    await field(dialog, "Price").fill("35.80");
    await button(dialog, "Save").click();
    await dialog.waitFor({ state: "detached" });
    await visit(page, "/settings?section=receipts");
    await page.getByRole("radio", { name: "Papiamento" }).click();
    await page.getByRole("radio", { name: "USD" }).click();
    await field(page, "Closing line").fill("Te aworo!");
    await button(page, "Save").click();
    await page.getByText("Saved", { exact: true }).waitFor();

    await visit(page, "/receipts/new");
    await button(page, "From inventory").click();
    await page.getByRole("button", { name: /Keshi yena/ }).click();
    // It takes the place of the empty line, in the currency of the receipt.
    assert.equal(await field(page, "Price, line 1").inputValue(), "20.00");
    assert.equal(await field(page, "Description, line 2").count(), 0);
    await button(page, "Make receipt · USD 20.00").click();
    for (const text of ["RECIBO: R-00001", "Te aworo!", "USD 20,00"]) {
      await receiptPaper(page, "R-00001").getByText(text, { exact: true }).waitFor();
    }
  },

  async "hears the printer make a receipt, unless it is turned off"({ page }) {
    await page.addInitScript(() => {
      window.played = [];
      const { start } = AudioBufferSourceNode.prototype;
      AudioBufferSourceNode.prototype.start = function (...when) {
        window.played.push(this.buffer.duration);
        return start.apply(this, when);
      };
    });
    await signIn(page);
    await setUpBusiness(page);
    const sell = async (number) => {
      await visit(page, "/receipts/new");
      await fillLine(page, 1, "Pan bati", "2", "5");
      await button(page, /^Make receipt/).click();
      await page.getByRole("heading", { name: number, level: 1 }).waitFor();
      // While it comes out there is a drawing of it as well, and then only the receipt.
      for (const papers of [2, 1]) {
        await page.waitForFunction(
          (count) =>
            [...document.querySelectorAll("text")].filter(({ textContent }) =>
              textContent.startsWith("THANK YOU"),
            ).length === count,
          papers,
        );
      }
      await receiptPaper(page, number).waitFor();
      return page.evaluate(() => window.played);
    };
    const [seconds, ...more] = await sell("R-00001");
    assert.ok(seconds > 1.5 && seconds < 4, `The printer was heard for ${seconds} seconds`);
    assert.deepEqual(more, []);
    await visit(page, "/settings?section=receipts");
    const sound = page.getByRole("radiogroup", { name: "Sound of the printer" });
    await sound.getByRole("radio", { name: "Off" }).click();
    assert.deepEqual(await sell("R-00002"), []);
  },

  async "keeps products and services in one inventory, each with its code"({ page }) {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await setUpBusiness(page);
    await openMore(page, "Inventory");
    await page.getByText("Your inventory is empty").waitFor();
    const dialog = page.getByRole("dialog");
    const add = async (kind, code, name, price) => {
      await button(page, "New item").first().click();
      await dialog.getByRole("radio", { name: kind }).click();
      await dialog.getByRole("heading", { name: `New ${kind.toLowerCase()}` }).waitFor();
      await dialog.getByText(code, { exact: true }).waitFor();
      await field(dialog, "Description").fill(name);
      await field(dialog, "Price").fill(price);
      await button(dialog, "Save").click();
      await dialog.waitFor({ state: "detached" });
    };
    await add("Product", "0001", "Pan bati", "3.50");
    await add("Service", "0002", "Haircut", "30");
    await add("Product", "0003", "Shampoo", "18.50");
    const row = (name) => page.getByRole("list").getByRole("button", { name });
    await row(/Haircut.*0002 · Service.*AWG 30.00/).waitFor();
    // The newest goes first.
    assert.match(await page.getByRole("listitem").first().innerText(), /Shampoo/);

    await page.getByRole("radio", { name: "Services" }).click();
    await row(/Pan bati/).waitFor({ state: "detached" });
    await row(/Haircut/).waitFor();
    await page.getByRole("radio", { name: "All" }).click();
    await field(page, "Search by name or code").fill("0003");
    await row(/Haircut/).waitFor({ state: "detached" });
    await row(/Shampoo/).waitFor();
    await field(page, "Search by name or code").fill("");
    // It changes in everything but its code, that goes with it to the archive.
    await row(/Haircut/).click();
    await dialog.getByRole("radio", { name: "Product" }).click();
    await button(dialog, "Save").click();
    await row(/Haircut.*0002 · Product/).waitFor();
    await page
      .getByRole("listitem")
      .filter({ hasText: "Haircut" })
      .getByRole("button", { name: "Archive" })
      .click();
    await page.getByRole("radio", { name: "Archived" }).click();
    await row(/Haircut.*0002/).waitFor();

    await visit(page, "/receipts/new");
    await button(page, "From inventory").click();
    await field(dialog, "Search by name or code").fill("0001");
    await dialog.getByRole("button", { name: /Shampoo/ }).waitFor({ state: "detached" });
    await dialog.getByRole("button", { name: /Pan bati/ }).click();
    assert.equal(await field(page, "Description, line 1").inputValue(), "Pan bati");
  },

  async "saves the customers of the receipts as clients"({ page }) {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await setUpBusiness(page);
    const main = page.getByRole("main");
    const sell = async (number) => {
      await fillLine(page, 1, "Pan bati", "2", "5");
      await button(page, /^Make receipt/).click();
      await page.getByRole("heading", { name: number, level: 1 }).waitFor();
    };
    await visit(page, "/receipts/new");
    await field(page, "Customer").fill("José Croes");
    await page.getByText("New: it will be saved in your clients").waitFor();
    await sell("R-00001");
    await button(page, "More actions").click();
    await page.getByRole("menuitem", { name: "See client" }).click();
    await page.getByRole("heading", { name: "José Croes", level: 1 }).waitFor();
    // What was not known then is added later, and the address is not needed.
    await editClient(page);
    await field(page, "Phone").fill("593 0000");
    await button(page, "Save").click();
    await main.getByText("593 0000").waitFor();

    // Typed in another way, it is the same client. With a part of it, it is offered.
    await visit(page, "/receipts/new");
    await field(page, "Customer").fill("jose croes");
    await page.getByText("One of your clients").waitFor();
    await field(page, "Customer").fill("José");
    await button(page, "José Croes").click();
    assert.equal(await field(page, "Customer").inputValue(), "José Croes");
    await sell("R-00002");

    // One who is registered apart, and buys from their own page.
    await visit(page, "/clients");
    await button(page, "New client").first().click();
    await field(page, "Name").fill("Maria Kelly");
    await button(page, "Save").click();
    await page.getByRole("heading", { name: "Maria Kelly", level: 1 }).waitFor();
    await page.getByText("No receipts or invoices for this client yet").waitFor();
    await button(main, "Make receipt").click();
    await page.getByText("One of your clients").waitFor();
    assert.equal(await field(page, "Customer").inputValue(), "Maria Kelly");
    await sell("R-00003");

    await visit(page, "/clients");
    await page.getByRole("link", { name: /Maria Kelly/ }).waitFor();
    await page.getByRole("link", { name: /José Croes.*593 0000/ }).click();
    await main.getByRole("link", { name: /R-00002/ }).waitFor();
    await main.getByRole("link", { name: /R-00001/ }).waitFor();
    assert.equal(await main.getByRole("link", { name: /R-00003/ }).count(), 0);
    // Or chosen from the list, on the paper.
    await visit(page, "/receipts/new");
    await button(page, "Choose a client").click();
    await page.getByRole("dialog").getByRole("button", { name: /Maria/ }).click();
    assert.equal(await field(page, "Customer").inputValue(), "Maria Kelly");
  },

  async "turns dark and light again, and the paper stays white"({ page }) {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await setUpBusiness(page);
    await visit(page, "/settings");
    const background = (locator) =>
      locator.evaluate((element) => getComputedStyle(element).backgroundColor);
    const option = (name) => page.getByRole("radio", { name });
    // One theme dissolves into the other, from the next frame on.
    const themed = (theme) => page.locator(`html[data-theme="${theme}"]`).waitFor();
    // The frame of the pages, which goes on behind the bars of the phone.
    const light = "rgb(10, 29, 51)";
    const dark = "rgb(14, 39, 67)";
    assert.equal(await background(page.locator("body")), light);
    // On the same line as the title.
    const middle = async (locator) => {
      const { y, height } = await locator.boundingBox();
      return y + height / 2;
    };
    const title = page.getByRole("heading", { name: "Settings", level: 1 });
    await arrived(title);
    assert.ok(Math.abs((await middle(option("Dark mode"))) - (await middle(title))) < 1);
    await option("Dark mode").click();
    assert.equal(await option("Dark mode").getAttribute("aria-checked"), "true");
    await themed("dark");
    assert.equal(await background(page.locator("body")), dark);
    // It is remembered, and there before the app starts.
    await visit(page, "/receipts/new");
    assert.equal(await background(page.locator("body")), dark);
    await field(page, "Customer").waitFor();
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute("content"), "#0e2743");
    const paper = page.locator('[data-theme="light"] > div').first();
    assert.equal(await background(paper), "rgb(255, 255, 255)");
    await visit(page, "/settings");
    await option("Light mode").click();
    await themed("light");
    assert.equal(await background(page.locator("body")), light);
  },

  async "has a smaller menu on a phone while a page is read down"({ page }) {
    await page.setViewportSize({ ...PHONE, height: 500 });
    await signIn(page);
    await setUpBusiness(page);
    await visit(page, "/settings");
    await page.getByRole("heading", { name: "Settings", level: 1 }).waitFor();
    const menu = page.getByRole("navigation", { name: "Main menu" });
    /** Waits until it has this size, and says where its lower edge is. */
    const settle = async (height) => {
      const element = await menu.elementHandle();
      await page.waitForFunction(
        ([bar, expected]) => Math.abs(bar.getBoundingClientRect().height - expected) < 0.1,
        [element, height],
      );
      const box = await menu.boundingBox();
      return box.y + box.height;
    };
    const edge = await settle(60);
    await page.mouse.move(195, 200);
    await page.mouse.wheel(0, 200);
    assert.ok(Math.abs((await settle(48)) - edge) < 1);
    await page.mouse.wheel(0, -60);
    await settle(60);
    // It works while it is small, and the next page starts with all of it.
    await page.mouse.wheel(0, 100);
    await settle(48);
    await menu.getByRole("link", { name: "Clients" }).click();
    await page.getByRole("heading", { name: "Clients", level: 1 }).waitFor();
    await settle(60);
  },

  async "makes an invoice from the menu of a phone and sees what is owed"({ page }) {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await setUpBusiness(page);
    const menu = page.getByRole("navigation", { name: "Main menu" });
    const main = page.getByRole("main");
    // Next to the receipts, and still in the sales for the menu.
    await main.getByRole("link", { name: "Invoices" }).click();
    await page.getByText("No invoices yet").waitFor();
    await menu.getByRole("link", { name: "Sales" }).and(page.locator("[aria-current]")).waitFor();
    assert.equal(await main.getByText("To collect").count(), 0);

    await button(menu, "Create").click();
    await page.getByRole("menuitem", { name: "New invoice" }).click();
    await addClient(page);
    await fillLine(page, 1, "Website design", "1", "1850");
    await issue(page);
    await page.getByRole("heading", { name: "INV-00001", level: 1 }).waitFor();

    // The list says what is owed, and the client has it too.
    await main.getByRole("link", { name: "Invoices" }).click();
    await main.getByText("1 open invoice").waitFor();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `The page is ${overflow}px too wide`);
    await menu.getByRole("link", { name: "Clients" }).click();
    await page.getByRole("link", { name: /Playa Kitchen NV/ }).click();
    await main.getByRole("link", { name: /INV-00001/ }).waitFor();
    await menu.getByRole("link", { name: "Sales" }).click();
    await main.getByRole("link", { name: "Invoices" }).click();

    await main.getByRole("link", { name: /INV-00001/ }).click();
    await recordPayment(page);
    await main.getByRole("link", { name: "Invoices" }).click();
    await main.getByRole("link", { name: /INV-00001.*Paid/ }).waitFor();
    assert.equal(await main.getByText("To collect").count(), 0);

    // Their settings are at hand too.
    await openMore(page, "Settings");
    await main.getByRole("link", { name: "Invoices", exact: true }).click();
    await page.getByText("Your next invoice will be INV-00002").waitFor();
    await main.getByRole("link", { name: "Design" }).click();
    await button(page, "Upload logo").waitFor();
  },

  async "issues an invoice, shares it and gets paid"({ browser, page }) {
    await firstInvoice(page);
    await page.getByRole("heading", { name: "INV-00001", level: 1 }).waitFor();

    // Seconds after issuing, the download is the original archived by the backend.
    let archived = false;
    page.on("request", (request) => {
      archived ||= request.url().includes("/api/storage/");
    });
    let pdf;
    for (let attempt = 0; attempt < 15 && !archived; attempt++) {
      await page.waitForTimeout(1000);
      pdf = await downloadFrom(page, () => button(page, "Download PDF").click());
    }
    assert.ok(archived, "The archived PDF never arrived");
    assert.equal(pdf.name, "INV-00001_Playa-Kitchen-NV.pdf");
    const parsed = await PDFDocument.load(pdf.bytes);
    assert.equal(parsed.getPageCount(), 1);
    assert.match(parsed.getTitle() ?? "", /INV-00001/);

    // Looking at the ways to share does not make the invoice public.
    await button(page, "Share").click();
    await page.getByRole("dialog", { name: "Share" }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await button(page, "More actions").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.textContent === "Duplicate");
    assert.equal(await page.getByRole("menuitem", { name: "Turn off public link" }).count(), 0);
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.activeElement?.textContent === "Create credit note");
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "More actions",
    );

    await button(page, "Share").click();
    const [chat] = await Promise.all([
      page.context().waitForEvent("page"),
      page.getByRole("button", { name: /^WhatsApp/ }).click(),
    ]);
    assert.match(chat.url(), /2975930000/);
    await chat.close();
    await button(page, "Copy link").click();
    await page.getByText("Link copied").waitFor();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    await button(page, "Close").click();

    // The customer has no account.
    const customer = await openPage(browser, PHONE);
    await customer.page.goto(link);
    await customer.page.getByText("AWG 2,150.00").first().waitFor();
    const [served, copy] = await Promise.all([
      customer.page.waitForResponse((response) => response.url().includes("shared-invoice.pdf")),
      downloadFrom(customer.page, () => button(customer.page, "Download PDF").click()),
    ]);
    assert.equal(copy.bytes.subarray(0, 5).toString(), "%PDF-");

    await recordPayment(page, "1000");
    await page.getByText("AWG 1,150.00").first().waitFor();
    await customer.page.getByText("AWG 1,150.00").waitFor();
    await recordPayment(page);
    await page.getByText("Paid", { exact: true }).first().waitFor();

    await button(page, "More actions").click();
    await page.getByRole("menuitem", { name: "Turn off public link" }).click();
    await customer.page.getByText("This link is not active").waitFor();
    // Neither is the address that the PDF came from.
    assert.equal((await fetch(served.url())).status, 404);
    assert.deepEqual(customer.problems, []);
    await customer.context.close();

    // 7% of what was collected: 2.5 + 1.5 + 3.
    await visit(page, "/taxes");
    for (const amount of ["AWG 150.50", "AWG 53.75", "AWG 32.25", "AWG 64.50"]) {
      await page.getByText(amount, { exact: true }).waitFor();
    }
    const csv = await downloadFrom(page, () => button(page, "Export CSV").click());
    assert.match(csv.bytes.toString(), /INV-00001,Playa Kitchen NV,AWG,1150,1150,1150/);
  },

  async "corrects an invoice with a credit note and refunds it"({ page }) {
    await firstInvoice(page);
    await recordPayment(page);
    await page.getByText("Payment recorded").first().waitFor();
    await button(page, "More actions").click();
    await page.getByRole("menuitem", { name: "Create credit note" }).click();
    await page.getByRole("heading", { name: "Credit note for INV-00001" }).waitFor();

    // More than was invoiced is refused before it reaches the server.
    await field(page, "Reason for the correction").fill("Session cancelled");
    await field(page, "Price, line 1").fill("9000");
    await button(page, "Issue credit note").click();
    await page.getByText("Complete this before issuing").waitFor();
    await button(page, "Remove line 1").click();
    await issue(page, "Issue credit note");
    await page.getByRole("heading", { name: "CN-00001", level: 1 }).waitFor();

    await page.getByRole("link", { name: "Corrects INV-00001" }).click();
    await page.getByText("To refund").first().waitFor();
    const invoice = page.url();
    await visit(page, "/invoices?status=refund");
    await page.getByRole("link", { name: /INV-00001/ }).waitFor();
    await visit(page, "/invoices?status=paid");
    await page.getByText("No documents match").waitFor();
    await page.goto(invoice);
    await recordPayment(page, undefined, "Record refund");
    await page.getByText("Refund due").waitFor({ state: "detached" });
    await visit(page, "/taxes");
    await page.getByText("AWG 1,850.00").first().waitFor();
  },

  async "keeps the photo and the buttons of a step over the keyboard"({ page }) {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await page.getByText("Step 1 of 4", { exact: true }).waitFor();
    const photo = page.getByTestId("step-photo");
    const settled = (check) =>
      page.waitForFunction(check, null, { polling: 100 }).then((result) => result.jsonValue());
    await settled(() => {
      const { height } = document
        .querySelector('[data-testid="step-photo"]')
        .getBoundingClientRect();
      return height > 180;
    });
    // On a phone the keyboard goes over the page, and only this says how much it covers.
    const seen = PHONE.height - 330;
    await field(page, "Trade name").focus();
    await page.evaluate((height) => {
      Object.defineProperty(visualViewport, "height", { configurable: true, get: () => height });
      visualViewport.dispatchEvent(new Event("resize"));
    }, seen);
    await settled(() => {
      const { height } = document
        .querySelector('[data-testid="step-photo"]')
        .getBoundingClientRect();
      return height === 44;
    });
    for (const place of [photo, field(page, "Trade name"), button(page, "Continue")]) {
      const { x, y, width, height } = await place.boundingBox();
      assert.ok(x >= 0 && y >= 0 && x + width <= PHONE.width && y + height <= seen);
    }
  },

  async "asks a new business a few things at a time"({ page }) {
    await signIn(page);
    const step = (number) => page.getByText(`Step ${number} of 4`, { exact: true }).waitFor();
    const focused = (label) =>
      page.waitForFunction(
        (name) => document.activeElement?.getAttribute("aria-label") === name,
        label,
      );
    await step(1);
    // Only what this step asks for can hold it back, and it gets the focus.
    await button(page, "Continue").click();
    await page.getByText("This field is required").waitFor();
    await focused("Legal name");
    await field(page, "Legal name").fill("Studio Ñandú");
    await page.keyboard.press("Enter");
    await step(2);
    await focused("Address");
    await field(page, "Address").fill("Noord, Aruba");
    await button(page, "Continue").click();
    await step(3);
    await field(page, "Persoonsnummer").fill("123");
    await button(page, "Continue").click();
    await page.getByText("Your persoonsnummer has seven or eight digits").waitFor();

    // Back, from the page or from the browser, keeps every answer.
    await button(page, "Back").click();
    await step(2);
    await page.goBack();
    await step(1);
    assert.equal(await field(page, "Legal name").inputValue(), "Studio Ñandú");
    await button(page, "Continue").click();
    assert.equal(await field(page, "Address").inputValue(), "Noord, Aruba");
    await button(page, "Continue").click();
    await step(3);
    assert.equal(await field(page, "Persoonsnummer").inputValue(), "123");
    // So does reloading, and an address that is ahead leads to what is missing.
    await page.reload();
    await step(3);
    await visit(page, "/welcome?step=contact");
    await step(3);
    await button(page, "Back").click();
    await step(2);
    await button(page, "Continue").click();
    await field(page, "Persoonsnummer").fill("12345678");
    await button(page, "Continue").click();

    await step(4);
    await field(page, "Email").fill("accounts.example.com");
    await button(page, "Continue").click();
    await page.getByText("Accept the terms to continue").waitFor();
    await page.getByText("It should look like name@example.com").waitFor();
    await focused("Email");
    await field(page, "Email").fill("studio@example.com");
    await button(page, "Continue").click();
    await focused("I accept the terms and have read the privacy policy");
    await page.getByRole("checkbox").click();
    await button(page, "Continue").click();
    await page.getByRole("heading", { name: "Sales", level: 1 }).waitFor();
    await visit(page, "/settings");
    assert.equal(await field(page, "Address").inputValue(), "Noord, Aruba");
    assert.equal(await field(page, "Email").inputValue(), "studio@example.com");
  },

  async "keeps a draft while typing and applies the design"({ page }) {
    await signIn(page);
    await setUpBusiness(page, "Studio Ñandú");

    await visit(page, "/settings?section=design");
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      button(page, "Upload logo").click(),
    ]);
    await chooser.setFiles({ name: "logo.png", mimeType: "image/png", buffer: LOGO });
    await button(page, "Remove logo").waitFor();
    await page.getByRole("radio", { name: "Band" }).click();
    // Keys work as in any other group of options.
    await page.getByRole("radio", { name: "Band" }).focus();
    await page.keyboard.press("ArrowRight");
    const classic = page.getByRole("radio", { name: "Classic", checked: true });
    await classic.waitFor();
    // Nothing is saved yet, so a link asks first.
    await page.getByRole("link", { name: "Inventory" }).click();
    await button(page.getByRole("dialog", { name: "Leave without saving?" }), "Cancel").click();
    await classic.waitFor();
    // So does the Back button of the browser, as many times as it is pressed.
    for (let press = 0; press < 2; press++) {
      await page.evaluate(() => window.history.back());
      await button(page.getByRole("dialog", { name: "Leave without saving?" }), "Cancel").click();
    }
    await classic.waitFor();
    // Half a colour cannot be saved.
    await button(page, "Colour: #0B6E69").click();
    const picker = page.getByRole("dialog", { name: "Colour" });
    const code = field(picker, "Colour code");
    await code.fill("#123");
    await picker.getByText(/six digits/).waitFor();
    await button(picker, "Done").click();
    await picker.waitFor({ state: "detached" });
    await faded(page);
    await page.getByText(/six digits/).waitFor();
    assert.ok(await button(page, "Save").isDisabled());
    await button(page, "Colour: #123").click();
    await picker.getByRole("radio", { name: "#1F5FBF" }).click();
    await button(picker, "Done").click();
    await button(page, "Colour: #1F5FBF").waitFor();
    await button(page, "Save").click();
    await page.getByText("Saved", { exact: true }).waitFor();
    await page.getByRole("link", { name: "Inventory" }).click();
    await page.getByRole("heading", { name: "Inventory", level: 1 }).waitFor();
    await visit(page, "/settings?section=design");
    await button(page, "Remove logo").waitFor();
    await classic.waitFor();

    await visit(page, "/settings?section=invoicing");
    await field(page, "Invoice prefix").fill("2026-");
    await field(page, "Next number").fill("118");
    await page.getByText("Your next invoice will be 2026-00118").waitFor();
    await button(page, "Save").click();
    await page.getByText("Saved", { exact: true }).waitFor();

    await visit(page, "/editor/new");
    await addClient(page, "Café Boca Prins");
    await fillLine(page, 1, "Coffee beans", "3", "25,50");
    await button(page, /More options/).click();
    await page.getByRole("radio", { name: "USD" }).click();
    await button(page.getByRole("dialog"), "Keep the numbers").click();
    await page.getByRole("radio", { name: "Papiamento" }).click();
    await page.getByText("Draft saved").waitFor();

    // Each one within the limit, but not together. The list says so.
    await button(page, "Add another line").click();
    await fillLine(page, 2, "Two", "1", "60000000");
    await field(page, "Price, line 1").fill("30000000");
    await button(page, "Issue invoice").click();
    await page.getByRole("alert").getByText("above the largest amount").waitFor();
    await button(page, "Remove line 2").click();

    // A number that cannot be read is never saved as another one.
    await field(page, "Price, line 1").fill("12..50");
    await page.getByText("Not saved · Check the highlighted numbers").waitFor();
    // The problems come into view wherever the page is.
    await field(page, "Notes").scrollIntoViewIfNeeded();
    await button(page, "Issue invoice").click();
    const problems = page.getByRole("alert");
    await problems.getByText("Line 1, Price: This is not a valid number").waitFor();
    const { y } = await problems.boundingBox();
    assert.ok(y >= 0 && y < 700, `The problems are out of sight, at ${y}`);
    // Neither that nor something typed an instant before is lost with the page.
    await field(page, "Description, line 1").fill("Coffee beans, dark roast");
    await page.reload();
    assert.equal(await field(page, "Price, line 1").inputValue(), "12..50");
    assert.equal(await field(page, "Description, line 1").inputValue(), "Coffee beans, dark roast");
    await field(page, "Price, line 1").fill("25,50");
    await page.getByText("Draft saved").waitFor();
    await page.reload();
    assert.equal(await field(page, "Price, line 1").inputValue(), "25.50");
    await issue(page);
    await page.getByRole("heading", { name: "2026-00118" }).first().waitFor();
    await page.getByText("USD 76.50").first().waitFor();
    // In florins at the peg of 1.79.
    await visit(page, "/home");
    await page.getByText("AWG 136.94").first().waitFor();
  },

  async "mixes currencies, and never uses a link before it works"({ page }) {
    await signIn(page);
    await setUpBusiness(page);
    await visit(page, "/items");
    await button(page, "New item").first().click();
    await field(page, "Description").fill("Hosting");
    await field(page, "Price").fill("100");
    await page.getByRole("dialog").getByRole("radio", { name: "USD" }).click();
    await button(page, "Save").click();
    await page.getByText("USD 100.00").waitFor();
    await visit(page, "/settings?section=invoicing");
    await field(page, "Florins per dollar").fill("1.80");
    await button(page, "Save").click();
    await page.getByText("Saved", { exact: true }).waitFor();

    await visit(page, "/editor/new");
    await addClient(page);
    // How many was typed first, and an item does not say it.
    await field(page, "Qty, line 1").fill("20");
    await button(page, "From inventory").click();
    await page.getByRole("dialog").getByText("Hosting").click();
    assert.equal(await field(page, "Qty, line 1").inputValue(), "20");
    await page.getByText("AWG 3,600.00").first().waitFor();
    await fillLine(page, 1, "Transport", "1", "179.25");
    await button(page, "Add another line").click();
    await fillLine(page, 2, "Labour", "8", "");
    await button(page, /More options/).click();
    await page.getByRole("radio", { name: "USD" }).click();
    const dialog = page.getByRole("dialog");
    // The rate of the settings is only a start.
    assert.equal(await field(dialog, "Florins per dollar").inputValue(), "1.8");
    await field(dialog, "Florins per dollar").fill("1.7925");
    await button(dialog, "Convert prices").click();
    await dialog.waitFor({ state: "detached" });
    await button(page, "From inventory").click();
    await dialog.getByText("Hosting").click();
    const prices = () =>
      Promise.all([1, 2, 3].map((line) => field(page, `Price, line ${line}`).inputValue()));
    assert.deepEqual(await prices(), ["100.00", "", "100.00"]);
    await field(page, "Reference").fill("PO-77");
    await page.getByText("Draft saved").waitFor();
    await page.reload();
    // A price that nobody typed is not zero, not even after reloading.
    await field(page, "Description, line 2").waitFor();
    assert.deepEqual(await prices(), ["100.00", "", "100.00"]);
    await button(page, "Issue invoice").click();
    // The entry of the list leads to the field.
    await page
      .getByRole("alert")
      .getByRole("button", { name: /^Line 2: Add a price/ })
      .click();
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "Price, line 2",
    );
    // On a phone, looking at the preview closes nothing.
    await page.setViewportSize(PHONE);
    await button(page, /More options/).click();
    await page.getByRole("radio", { name: "Preview" }).click();
    await page.getByRole("radio", { name: "Details" }).click();
    assert.equal(await field(page, "Reference").inputValue(), "PO-77");
    await page.setViewportSize(DESKTOP);
    // The wide layout has other inputs: what is typed before they appear is lost.
    await page.getByRole("radio", { name: "Preview" }).waitFor({ state: "detached" });
    await field(page, "Price, line 2").fill("0");
    await issue(page);
    await page.getByText("USD 200.00").first().waitFor();
    // On paper and in the reports, a dollar is always 1.79.
    await page
      .getByText(/AWG 358\.00/)
      .first()
      .waitFor();

    await button(page, "Share").click();
    await page.context().setOffline(true);
    await button(page, "Copy link").click();
    await page.getByText("There is no connection. Nothing was sent.").waitFor();
    assert.equal(await page.getByText("Link copied").count(), 0);
    await page.context().setOffline(false);
    await button(page, "Copy link").click();
    await page.getByText("Link copied").waitFor();
  },

  async "never does later what looked cancelled"({ page }) {
    const network = await pausable(page);
    await firstInvoice(page);
    const dialog = page.getByRole("dialog");
    const refused = page.getByText("There is no connection. Nothing was sent.");

    // Without a connection, nothing waits to be sent.
    await button(page, "Record payment").click();
    await field(dialog, "Amount").fill("20");
    await page.context().setOffline(true);
    await button(dialog, "Record payment").click();
    await refused.waitFor();
    await button(dialog, "Cancel").click();
    await dialog.waitFor({ state: "detached" });
    await page.context().setOffline(false);

    // Already sent, and with no answer: it cannot look cancelled.
    await button(page, "Record payment").click();
    await field(dialog, "Amount").fill("15");
    network.pause();
    await button(dialog, "Record payment").click();
    await dialog.getByText("There is no answer yet").waitFor();
    assert.ok(await button(dialog, "Cancel").isDisabled());
    assert.ok(await button(dialog, "Close").isDisabled());
    await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    assert.ok(await dialog.isVisible());
    network.resume();
    await dialog.waitFor({ state: "detached" });
    // The one of 20 never arrived.
    await page.getByText("AWG 2,135.00").first().waitFor();

    // Leaving the page does not stop it, so another page says that it is on its way.
    await visit(page, "/invoices");
    await page.getByRole("link", { name: /INV-00001/ }).click();
    await button(page, "Record payment").click();
    await field(dialog, "Amount").fill("35");
    network.pause();
    await button(dialog, "Record payment").click();
    // What was sent cannot be changed any more.
    assert.ok(await field(dialog, "Amount").evaluate((input) => input.closest("[inert]") !== null));
    await dialog.getByText("There is no answer yet").waitFor();
    assert.equal(await page.getByText("There is no answer yet").count(), 1);
    await page.goBack();
    await dialog.waitFor({ state: "detached" });
    await faded(page);
    await page.getByText("There is no answer yet").waitFor();
    network.resume();
    await page.getByText("There is no answer yet").waitFor({ state: "detached" });
    await page.getByText("AWG 2,100.00").first().waitFor();

    await visit(page, "/settings?section=account");
    await button(page, "Delete account").click();
    await field(dialog, "Type DELETE to confirm").fill("DELETE");
    await page.context().setOffline(true);
    await button(dialog, "Delete account").click();
    await refused.waitFor();
    await button(dialog, "Cancel").click();
    await page.context().setOffline(false);
    await visit(page, "/invoices");
    await page.getByRole("link", { name: /INV-00001/ }).waitFor();
  },

  async "never turns money that comes in into money that goes out"({ page }) {
    await firstInvoice(page);
    const dialog = page.getByRole("dialog");
    const other = await page.context().newPage();
    await other.goto(page.url());

    await recordPayment(other, "15");
    await button(page, "Record payment").click();
    const date = field(dialog, "Date received");
    const today = await date.inputValue();
    await date.fill("2050-01-01");
    await dialog.getByText("This day has not come yet").waitFor();
    assert.ok(await button(dialog, "Record payment").isDisabled());
    await date.fill(today);
    await button(other, "More actions").click();
    await other.getByRole("menuitem", { name: "Create credit note" }).click();
    await field(other, "Reason for the correction").fill("Cancelled");
    await issue(other, "Issue credit note");
    await dialog.getByText("The balance changed while this was open").waitFor();
    await field(dialog, "Amount").fill("15");
    await field(dialog, "Amount").press("Enter");
    assert.ok(await button(dialog, "Record payment").isDisabled());
    await button(dialog, "Cancel").click();
    await page.getByText("-AWG 15.00").first().waitFor();
    assert.equal(await page.getByText("Refund ·").count(), 0);
  },

  async "only issues to the client that was on screen"({ page, problems }) {
    await firstInvoice(page);
    const dialog = page.getByRole("dialog");
    const other = await page.context().newPage();
    await button(page, "More actions").click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await button(page, "Issue invoice").click();
    await dialog.getByText(/Playa Kitchen NV/).waitFor();
    await visit(other, "/clients");
    await other.getByRole("link", { name: /Playa Kitchen/ }).click();
    await editClient(other);
    await field(other, "Name").fill("Other business NV");
    await button(other, "Save").click();
    await other.getByRole("dialog").waitFor({ state: "detached" });
    await button(dialog, "Issue invoice").click();
    await page.getByText("the design or the client just changed").waitFor();
    await dialog.waitFor({ state: "detached" });
    await button(page, "Issue invoice").click();
    await dialog.getByText(/Other business NV/).waitFor();
    await button(dialog, "Issue invoice").click();
    await page.getByText("INV-00002 is ready").waitFor();
    // Convex writes to the console every time that the backend refuses something.
    const [refused, ...others] = problems.splice(0);
    assert.match(refused, /detailsChanged/);
    assert.deepEqual(others, []);
  },

  async "settles changes made in two windows"({ page }) {
    await signIn(page);
    await setUpBusiness(page);
    await visit(page, "/editor/new");
    await addClient(page);
    await fillLine(page, 1, "Design", "1", "100");
    await page.getByText("Draft saved").waitFor();

    const other = await page.context().newPage();
    await other.goto(page.url());
    const price = field(page, "Price, line 1");
    const otherPrice = field(other, "Price, line 1");
    // Without changes of its own, a window follows the other one.
    await otherPrice.fill("200");
    await other.getByText("Draft saved").waitFor();
    await page.waitForFunction(
      (label) => document.querySelector(`[aria-label="${label}"]`)?.value === "200.00",
      "Price, line 1",
    );
    // With changes that are not saved yet, it asks.
    await price.fill("3..00");
    await otherPrice.fill("400");
    await other.getByText("Draft saved").waitFor();
    await page.getByText("This draft was changed in another window").waitFor();
    await page.bringToFront();
    await price.fill("300");
    await button(page, "Back").click();
    await button(page.getByRole("dialog", { name: "Leave without saving?" }), "Cancel").click();
    await button(page, "Keep this version").click();
    await page.getByText("Draft saved").waitFor();
    await other.waitForFunction(
      (label) => document.querySelector(`[aria-label="${label}"]`)?.value === "300.00",
      "Price, line 1",
    );
    await issue(page);
    await other.getByRole("heading", { name: "INV-00001", level: 1 }).waitFor();
    await other.close();
  },

  async "keeps the settings and clients of two windows in step"({ page }) {
    await signIn(page);
    await setUpBusiness(page);
    const section = "/settings?section=invoicing";
    await visit(page, section);
    const other = await page.context().newPage();
    await visit(other, section);
    // Each window changes a field of its own. Neither brings back the old value of the other.
    await field(other, "Footer").fill("Danki!");
    await field(page, "Payment details").fill("Account 999");
    await button(page, "Save").click();
    await page.getByText("Saved", { exact: true }).waitFor();
    await other.waitForFunction(
      () => document.querySelector('[aria-label="Payment details"]')?.value === "Account 999",
    );
    await button(other, "Discard").click();
    await field(other, "Days to pay").fill("15");
    await button(other, "Save").click();
    await other.getByText("Saved", { exact: true }).waitFor();
    await page.reload();
    assert.equal(await field(page, "Payment details").inputValue(), "Account 999");
    assert.equal(await field(page, "Footer").inputValue(), "");
    assert.equal(await field(page, "Days to pay").inputValue(), "15");

    // With the same field, the one who saves last chooses.
    await visit(other, section);
    await field(other, "Footer").fill("Masha danki");
    await field(page, "Footer").fill("Danki");
    await field(page, "Days to pay").fill("20");
    await button(page, "Save").click();
    await page.getByText("Saved", { exact: true }).waitFor();
    await other.getByText('Footer, now saved as "Danki"').waitFor();
    assert.equal(await button(other, "Save").count(), 0);
    await button(other, "Use what is saved").click();
    assert.equal(await field(other, "Footer").inputValue(), "Danki");
    await button(other, "Save").waitFor({ state: "detached" });
    await field(page, "Footer").fill("Danki 1");
    await field(other, "Footer").fill("Danki 2");
    await button(page, "Save").click();
    await button(other, "Keep what I typed").click();
    await button(other, "Save").click();
    await page.waitForFunction(
      () => document.querySelector('[aria-label="Footer"]')?.value === "Danki 2",
    );
    assert.equal(await field(page, "Days to pay").inputValue(), "20");

    // The same with a client.
    await visit(page, "/clients");
    await button(page, "New client").first().click();
    await field(page, "Name").fill("Playa Kitchen NV");
    await field(page, "Address").fill("Noord 🌴");
    await page.getByText("cannot print these characters: 🌴").waitFor();
    await field(page, "Address").fill("Noord");
    await button(page, "Save").click();
    await page.getByRole("heading", { name: "Playa Kitchen NV", level: 1 }).waitFor();
    await editClient(page);
    await visit(other, new URL(page.url()).pathname);
    await editClient(other);
    await field(page, "Address").fill("Oranjestad");
    await field(other, "Address").fill("San Nicolas");
    await button(other, "Save").click();
    await page.getByText('Address, now saved as "San Nicolas"').waitFor();
    assert.ok(await button(page, "Save").isDisabled());
    await button(page, "Keep what I typed").click();
    await button(page, "Save").click();
    await other.getByText("Oranjestad").first().waitFor();

    // And with an item. Enter does not skip the question.
    await visit(page, "/items");
    await button(page, "New item").first().click();
    await field(page, "Description").fill("Hosting");
    await field(page, "Price").fill("100");
    await page.keyboard.press("Enter");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await faded(page);
    await visit(other, "/items");
    for (const window of [page, other]) await window.getByText("Hosting").click();
    await field(page, "Price").fill("200");
    await field(other, "Price").fill("300");
    await button(other, "Save").click();
    await page.getByText('now saved as "300.00"').waitFor();
    await field(page, "Price").press("Enter");
    await page.getByText("Choose what to keep before you save").waitFor();
    await other.getByText("AWG 300.00").waitFor();
    await button(page, "Use what is saved").click();
    await other.close();
  },

  async "says in every window that a draft is gone, or the session"({ page }) {
    await signIn(page);
    await setUpBusiness(page);
    const other = await page.context().newPage();
    // A draft that is deleted elsewhere says so at once, without having typed anything.
    await visit(page, "/editor/new");
    await fillLine(page, 1, "Design", "1", "100");
    await page.getByText("Draft saved").waitFor();
    await visit(other, new URL(page.url()).pathname);
    await button(page, "Delete draft").click();
    await button(page.getByRole("dialog"), "Delete draft").click();
    await other.getByText("deleted in another window").waitFor();
    await button(other, "Keep this version").click();
    await other.getByText("Draft saved").waitFor();

    // Signing out in one window leaves nothing behind in the other.
    await field(other, "Price, line 1").fill("1..5");
    const kept = () => Object.keys(sessionStorage).filter((key) => key.includes("unsent")).length;
    await other.waitForFunction(() =>
      Object.keys(sessionStorage).some((key) => key.includes("unsent")),
    );
    await visit(page, "/home");
    await button(page, "Sign out").click();
    await button(other, "Continue with Google").waitFor();
    assert.equal(await other.evaluate(kept), 0);
    await other.close();
  },

  async "leads to every problem, and to a prepayment that was not recorded"({ page }) {
    await signIn(page);
    await setUpBusiness(page);
    await visit(page, "/editor/new");
    await addClient(page);
    await fillLine(page, 1, "Design", "1", "100");
    for (let line = 2; line <= 9; line++) await button(page, "Add another line").click();
    await button(page, /More options/).click();
    await field(page, "Notes").fill("Danki 🦉");
    await button(page, /Fewer options/).click();
    // What cannot be printed is never folded away.
    await field(page, "Notes").waitFor();
    await button(page, "Issue invoice").click();
    const problems = page.getByRole("alert");
    await problems.getByRole("button", { name: "Line 2: Describe what" }).waitFor();
    await problems.getByText(/^And \d+ more$/).waitFor();
    for (let line = 9; line >= 2; line--) await button(page, `Remove line ${line}`).click();
    await problems.getByRole("button", { name: /^Notes: .*🦉/ }).click();
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "Notes",
    );
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Danki");
    // Answered yes, so the day is needed.
    await page.getByRole("checkbox", { name: /^I was paid/ }).click();
    await page.getByText("Draft saved").waitFor();
    await page.reload();
    await button(page, "Issue invoice").click();
    await problems.getByRole("button", { name: "Add the day you were paid" }).click();
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "Prepayment date",
    );
    await field(page, "Prepayment date").fill("2026-12-01");
    await issue(page);

    await button(page, "Record the prepayment").click();
    const dialog = page.getByRole("dialog");
    assert.equal(await field(dialog, "Date received").inputValue(), "2026-12-01");
    await field(dialog, "Amount").fill("40");
    await button(dialog, "Record payment").click();
    await page.getByText("AWG 60.00").first().waitFor();
    assert.equal(await button(page, "Record the prepayment").count(), 0);
  },

  async "replaces an invoice that is wrong about its advance payment"({ page }) {
    await firstInvoice(page);
    const dialog = page.getByRole("dialog");
    await button(page, "Record payment").click();
    await field(dialog, "Amount").fill("300");
    await field(dialog, "Date received").fill("2026-12-01");
    await dialog.getByText("INV-00001 does not say that you were paid on 1 Dec 2026").waitFor();
    await button(dialog, "Correct the invoice").click();
    await dialog.getByText("Credit note CN-00001 cancels all of INV-00001").waitFor();
    // Changing one's mind loses nothing that was typed.
    await button(dialog, "Cancel").click();
    assert.equal(await field(dialog, "Amount").inputValue(), "300.00");
    await button(dialog, "Record payment").click();
    await dialog.waitFor({ state: "detached" });
    await button(page, "Share").click();
    await button(page, "Copy link").click();
    await page.getByText("Link copied").waitFor();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    await button(page, "Close").click();
    // It still says so once it is paid, and the payment comes along.
    await page.getByText("INV-00001 does not say that you were paid on 1 Dec 2026").waitFor();
    const old = page.url();
    await button(page, "Correct the invoice").click();
    await dialog.getByText("says that you were paid on 1 Dec 2026").waitFor();
    await button(dialog, "Replace the invoice").click();
    await page.getByRole("heading", { name: "INV-00002", level: 1 }).waitFor();
    await page.getByText("INV-00002 is ready").waitFor();
    await page.getByText("AWG 1,850.00").first().waitFor();
    assert.equal(await button(page, "Correct the invoice").count(), 0);
    await page.goto(old);
    await page.getByRole("link", { name: "Replaced by INV-00002" }).waitFor();
    assert.equal(await page.getByText("INV-00001 is ready").count(), 0);
    assert.equal(await button(page, "Record payment").count(), 0);
    await visit(page, "/home");
    await page.getByText("1 open invoice").waitFor();
    await page.getByText("AWG 1,850.00").first().waitFor();
    // Whoever has the old link learns that there is another one to pay.
    await page.goto(link);
    await page.getByText("Replaced by INV-00002").waitFor();
  },

  async "counts a late invoice in the month that it had to be issued"({ page }) {
    await signIn(page);
    await setUpBusiness(page);
    await visit(page, "/settings?section=taxes");
    await page.getByRole("radio", { name: "When I invoice" }).click();
    await button(page, "Save").click();
    await page.getByText("Saved", { exact: true }).waitFor();
    await visit(page, "/editor/new");
    await addClient(page);
    await fillLine(page, 1, "Design", "1", "1000");
    await field(page, "Invoice date").fill("2026-12-10");
    await field(page, "Delivery date").fill("2026-10-10");
    await button(page, "Issue invoice").click();
    await page.getByRole("dialog").getByText("Its taxes count in Nov 2026").waitFor();
    await button(page.getByRole("dialog"), "Issue invoice").click();
    await page.getByText(/ is ready$/).waitFor();
    await visit(page, "/taxes?month=2026-12");
    await page.getByText("Nothing counted this month").waitFor();
    await button(page, "Previous month").click();
    await page.getByText("AWG 70.00").waitFor();
    await page.getByText("late, counts on 15 Nov 2026").waitFor();
    const csv = await downloadFrom(page, () => button(page, "Export CSV").click());
    assert.match(csv.bytes.toString("utf8"), /2026-12-10.*2026-11-15/);
  },

  async "takes dates from the keyboard and warns before issuing"({ page }) {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await setUpBusiness(page);
    await visit(page, "/editor/new");
    // Going first to what is wrong in the dialog, not in the invoice behind it.
    await button(page, "Issue invoice").click();
    // After the entry of the list of problems, which only leads here.
    await button(page, "Choose a client").last().click();
    const dialog = page.getByRole("dialog");
    await field(dialog, "Name").fill("Playa Kitchen NV");
    await field(dialog, "Address").fill("Noord, Aruba");
    await field(dialog, "Email").fill("finance@-example.com");
    await button(dialog, "Save").click();
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "Email",
    );
    await field(dialog, "Email").fill("finance@example.com");
    await button(dialog, "Save").click();
    await dialog.waitFor({ state: "detached" });
    await fillLine(page, 1, "Design", "2.5", "12.50");

    const typeYear = async (label, year) => {
      await field(page, label).focus();
      // From the month, past the day.
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.type(year);
      await field(page, label).blur();
    };
    const issueDate = field(page, "Invoice date");
    const dueDate = field(page, "Due date");
    await issueDate.fill("2026-12-10");
    await button(page, "14 days").click();
    assert.equal(await dueDate.inputValue(), "2026-12-24");
    // Chrome takes a fifth digit as part of another year.
    await typeYear("Invoice date", "20255");
    await page.getByText("This is not a valid date").first().waitFor();
    await page.getByText("Not saved · Check the highlighted dates").waitFor();
    // The days to pay stay through every digit of the year.
    await typeYear("Invoice date", "2025");
    assert.equal(await issueDate.inputValue(), "2025-12-10");
    assert.equal(await dueDate.inputValue(), "2025-12-24");
    await typeYear("Invoice date", "2026");
    assert.equal(await dueDate.inputValue(), "2026-12-24");
    // Not even reloading with half of it typed.
    await button(page, "14 days").click();
    await issueDate.focus();
    await page.keyboard.press("Delete");
    await page.getByText("Not saved · Complete this date or clear it").waitFor();
    await page.reload();
    await issueDate.fill("2026-12-05");
    assert.equal(await dueDate.inputValue(), "2026-12-19");
    await issueDate.fill("2026-12-10");
    // Half a date is never taken for none.
    await dueDate.focus();
    await page.keyboard.press("Delete");
    // Said at once, but not as an error while it is being typed.
    await page.getByText("Not saved · Complete this date or clear it").waitFor();
    const unfinished = page.getByText("Complete this date or clear it", { exact: true });
    assert.equal(await unfinished.count(), 0);
    assert.equal(await button(page, "14 days").count(), 1);
    // Not even after reloading, when the browser shows nothing of it.
    await page.reload();
    await unfinished.waitFor();
    await button(page, "Issue invoice").click();
    await page.getByRole("alert").waitFor();
    assert.equal(await page.getByRole("dialog").count(), 0);
    await dueDate.focus();
    await dueDate.blur();
    await unfinished.waitFor({ state: "detached" });
    await dueDate.fill("2026-12-24");

    await field(page, "Delivery date").fill("2026-10-10");
    await button(page, "Issue invoice").click();
    await dialog.getByText("This one is late, but you can still issue it").waitFor();
    await button(dialog, "Cancel").click();
    await page.getByText("Draft saved").waitFor();

    // In Spanish, what was typed comes back with a comma.
    await page.evaluate(() => localStorage.setItem("shoco.locale", "es"));
    await page.reload();
    await page.waitForFunction(() =>
      ["2,5", "12,50"].every((text) =>
        [...document.querySelectorAll("input")].some(({ value }) => value === text),
      ),
    );
  },

  async "keeps a credit note that another window deleted"({ page }) {
    await firstInvoice(page);
    await button(page, "More actions").click();
    await page.getByRole("menuitem", { name: "Create credit note" }).click();
    const reason = field(page, "Reason for the correction");
    await reason.fill("Not delivered");
    await page.getByText("Draft saved").waitFor();

    const other = await page.context().newPage();
    await other.goto(page.url());
    await button(other, "Delete draft").click();
    await button(other.getByRole("dialog"), "Delete draft").click();
    await other.getByText("Draft deleted").waitFor();
    await other.close();

    await page.bringToFront();
    await reason.fill("Never delivered");
    await page.getByText("deleted in another window").waitFor();
    // Not even reloading turns it into something else.
    await page.reload();
    await page.getByText("deleted in another window").waitFor();
    await button(page, "Keep this version").click();
    await page.getByText("Draft saved").waitFor();
    await issue(page, "Issue credit note");
    await page.getByRole("heading", { name: "CN-00001", level: 1 }).waitFor();
    await page.getByRole("link", { name: "Corrects INV-00001" }).click();
    await page.getByRole("heading", { name: "INV-00001", level: 1 }).waitFor();
  },

  async "downloads every record and deletes the account"({ page }) {
    await firstInvoice(page);
    await page.waitForTimeout(1500);
    await visit(page, "/settings?section=account");
    // Somebody records a payment while the files are on their way.
    const other = await page.context().newPage();
    await visit(other, "/invoices");
    await other.getByRole("link", { name: /INV-00001/ }).click();
    let paid;
    await page.route("**/api/storage/**", async (route) => {
      await (paid ??= recordPayment(other, "40"));
      await route.continue();
    });
    const zip = await downloadFrom(page, () => button(page, "Download my records").click());
    assert.ok(paid);
    const files = unzipSync(zip.bytes);
    assert.deepEqual(Object.keys(files).sort(), [
      "data/clients.json",
      "data/invoices.json",
      "data/items.json",
      "data/payments.json",
      "data/receipts.json",
      "invoices.csv",
      "payments.csv",
      "pdf/INV-00001.pdf",
      "receipts.csv",
    ]);
    assert.match(strFromU8(files["invoices.csv"]), /INV-00001,invoice,open/);
    const [saved] = JSON.parse(strFromU8(files["data/invoices.json"]));
    assert.equal(saved.totals.totalCents, 215_000);
    const payments = JSON.parse(strFromU8(files["data/payments.json"]));
    assert.equal(
      saved.paidCents,
      payments.reduce((sum, { amountCents }) => sum + amountCents, 0),
    );

    await button(page, "Delete account").click();
    const dialog = page.getByRole("dialog");
    await field(dialog, "Type DELETE to confirm").fill("DELETE");
    await button(dialog, "Delete account").click();
    await button(page, "Continue with Google").waitFor();
  },

  async "works on a phone and in Spanish"({ page }) {
    await page.setViewportSize(PHONE);
    await page.goto(APP_URL);
    await chooseLanguage(page, "Español");
    await page.getByRole("heading", { name: /Recibos para Aruba/ }).waitFor();
    // A copy of the legal texts says what it is, and that it is not final.
    for (const [path, name] of [
      ["/terms", /^shoco-terms-.*-es\.txt$/],
      ["/privacy", /^shoco-privacy-.*-es\.txt$/],
    ]) {
      await visit(page, path);
      const copy = await downloadFrom(page, () => button(page, "Guardar una copia").click());
      assert.match(copy.name, name);
      assert.match(copy.bytes.toString("utf8"), /Documento base\. Debe revisarlo un abogado/);
    }
    await visit(page, "/");
    await chooseLanguage(page, "English");
    await firstInvoice(page);
    // The same text means something else in each language, so it shows how it was read.
    await visit(page, "/settings?section=account");
    await chooseLanguage(page, "Español");
    await visit(page, "/editor/new");
    await field(page, "Cant., línea 1").fill("1.000");
    await field(page, "Precio, línea 1").fill("1.000");
    assert.equal(await field(page, "Cant., línea 1").inputValue(), "1000");
    await field(page, "Cant., línea 1").fill("1,125");
    assert.equal(await field(page, "Precio, línea 1").inputValue(), "1000,00");
    await field(page, "Precio, línea 1").focus();
    assert.equal(await field(page, "Cant., línea 1").inputValue(), "1,125");
    await page.getByText("1.125,00").first().waitFor();
    // Opened again in another language, what was typed still says the same.
    await field(page, "Cant., línea 1").fill("1250,125");
    await field(page, "Precio, línea 1").fill("1..5");
    await page.evaluate(() => localStorage.setItem("shoco.locale", "en"));
    await page.reload();
    const quantity = field(page, "Qty, line 1");
    assert.equal(await quantity.inputValue(), "1250.125");
    assert.ok(await quantity.evaluate((input) => input.scrollWidth <= input.clientWidth));
    await quantity.fill("1,000");
    await field(page, "Price, line 1").fill("5");
    await quantity.focus();
    assert.equal(await quantity.inputValue(), "1000");
    await page.getByText("5,000.00").first().waitFor();
    await page.evaluate(() => localStorage.setItem("shoco.locale", "es"));
    await visit(page, "/settings?section=account");
    await chooseLanguage(page, "English");
    await visit(page, "/home");
    await page.getByText("AWG 2,150.00").first().waitFor();
    await visit(page, "/taxes");
    await page.getByRole("heading", { name: "Taxes" }).waitFor();
    // The document can be read without enlarging the page.
    await visit(page, "/invoices");
    await page.getByRole("link", { name: /INV-00001/ }).click();
    await page.getByText("Website design").first().waitFor();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `The page is ${overflow}px too wide`);
  },

  async "works in Papiamento, from the first page to the receipt"({ page }) {
    await page.setViewportSize(PHONE);
    await page.goto(APP_URL);
    await chooseLanguage(page, "Papiamento");
    await page.getByRole("heading", { name: /Recibo pa Aruba/ }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.lang), "pap");
    await visit(page, "/terms");
    const copy = await downloadFrom(page, () => button(page, "Warda un copia").click());
    assert.match(copy.name, /^shoco-terms-.*-pap\.txt$/);
    await signIn(page);
    await field(page, "Nomber legal").fill("Cunucu Studio VBA");
    await button(page, "Sigui").click();
    await field(page, "Adres").fill("Caya G.F. Betico Croes 12\nOranjestad, Aruba");
    await button(page, "Sigui").click();
    await field(page, "Persoonsnummer").fill("12345678");
    await button(page, "Sigui").click();
    await page.getByRole("checkbox").click();
    await button(page, "Sigui").click();
    await page.getByRole("heading", { name: "Benta", level: 1 }).waitFor();
    // Its receipts start in the same language.
    await visit(page, "/settings?section=receipts");
    const written = page.getByRole("radiogroup", { name: "Idioma di e recibo" });
    await written.getByRole("radio", { name: "Papiamento", checked: true }).waitFor();
    // The switch is in sight in every section, starting with the first one.
    await visit(page, "/settings");
    await chooseLanguage(page, "Español");
    await page.getByRole("heading", { name: "Ajustes", level: 1 }).waitFor();
    await chooseLanguage(page, "Papiamento");
    // The choice is kept, and the open menu says which one it is.
    await page.reload();
    await button(page, "Idioma di e app: Papiamento").click();
    const chosen = page.getByRole("menuitemradio", { name: "Papiamento" });
    assert.equal(await chosen.getAttribute("aria-checked"), "true");
    await page.keyboard.press("Escape");
    await visit(page, "/receipts/new");
    await field(page, "Descripcion, liña 1").fill("Pan bati");
    await field(page, "Prijs, liña 1").fill("3,50");
    await field(page, "Cant., liña 1").fill("2");
    await button(page, "Traha recibo · AWG 7,00").click();
    await page.getByRole("heading", { name: "R-00001", level: 1 }).waitFor();
    for (const [path, title] of [
      ["/receipts", "Benta"],
      ["/dashboard", "Dashboard"],
      ["/items", "Inventario"],
      ["/settings", "Ahuste"],
      ["/invoices", "Benta"],
      ["/clients", "Clientenan"],
      ["/taxes", "Impuesto"],
    ]) {
      await visit(page, path);
      await page.getByRole("heading", { name: title, level: 1 }).waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      assert.ok(overflow <= 0, `${path} is ${overflow}px too wide`);
    }
  },
};
