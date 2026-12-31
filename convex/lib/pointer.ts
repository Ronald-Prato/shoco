/**
 * Which blanks of the receipt a voice note is about, while it is still being said. Jev answers
 * one yes-or-no question for each blank, all in one request, in about a tenth of a second. It
 * only decides what shimmers: what is written comes from the agent, at the end of the note.
 */
import { QUANTITY_SCALE } from "../../shared/money";
import { LINE_FIELDS, lineField, NEW_LINE, type ReceiptField } from "../../shared/receipt/fields";
import type { Sale } from "../../shared/receipt/note";
import { type Meter, meteredJev } from "./meter";

/** Pinned: the threshold was chosen with it. */
const MODEL = "jev-1.16.0";
const URL = "https://api.typesafe.ai/v1/systemone";
/** Later than this, the person is already talking about something else. */
const TIMEOUT = 3_000;
/** How sure it has to be. A blank that shimmers for nothing is worse than one that is late. */
const SURE = 0.6;
/** For one that shimmers already, so it does not come and go between two words. */
const STILL = 0.35;
/** Not a blank: a line that is taken off shimmers whole. */
const REMOVED = "removed";

type Question = { type: "noul"; instructions: unknown };

const CURRENCIES = { AWG: "dollars (USD)", USD: "florins (AWG)" };
const METHODS = [
  ["cash", "in cash"],
  ["card", "by card"],
  ["bank", "by bank transfer"],
] as const;

function questionsFor({ lines, currency, method }: Sale): Record<string, Question> {
  const ask = (instructions: unknown): Question => ({ type: "noul", instructions });
  // What is chosen already does not change, so it asks about the others.
  const others = METHODS.filter(([name]) => name !== method).map(([, how]) => how);
  const questions: Record<string, Question> = {
    customer: ask("Does `voice_note` say who the customer is, or that the customer changes?"),
    currency: ask(`Does \`voice_note\` say that the money is in ${CURRENCIES[currency]}?`),
    method: ask(`Does \`voice_note\` say that it was paid ${others.join(" or ")}?`),
    [lineField(NEW_LINE, "description")]: ask(
      "Does `voice_note` name a product or service that was sold and is not in `receipt.lines` yet?",
    ),
    [lineField(NEW_LINE, "quantity")]: ask(
      "Does `voice_note` say how many were sold of a product or service that is not in `receipt.lines` yet?",
    ),
    [lineField(NEW_LINE, "price")]: ask(
      "Does `voice_note` say the price of a product or service that is not in `receipt.lines` yet?",
    ),
  };
  const about = {
    description: "Does `voice_note` say that this line of the receipt gets another name?",
    quantity: "Does `voice_note` say that the quantity of this line of the receipt changes?",
    price: "Does `voice_note` correct, or start to correct, the price of this line of the receipt?",
    [REMOVED]: "Does `voice_note` say that this line is taken off the receipt?",
  };
  lines.forEach(({ id, description }, index) => {
    for (const [name, question] of Object.entries(about)) {
      questions[`${id}.${name}`] = ask({ question, line: { number: index + 1, description } });
    }
  });
  return questions;
}

export async function pointAt(
  { apiKey, url = URL, meter }: { apiKey: string; url?: string; meter: Meter },
  transcript: string,
  sale: Sale,
  /** What it found the last time. */
  lit: ReadonlySet<string> = new Set(),
): Promise<ReceiptField[]> {
  const { customer, currency, method } = sale;
  const lines = sale.lines.map(({ description, quantityMilli, unitPriceCents }, index) => ({
    number: index + 1,
    description,
    quantity: quantityMilli === null ? null : quantityMilli / QUANTITY_SCALE,
    price: unitPriceCents === null ? null : unitPriceCents / 100,
  }));
  const response = await meteredJev(meter)(url, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      state: {
        about:
          "The owner of a shop is saying a voice note, in Papiamento, Spanish or English, to fill in or correct the receipt on screen. The note is not finished.",
        receipt: { customer, currency, method, lines },
        voice_note: transcript,
      },
      questions: questionsFor(sale),
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`Jev answered ${response.status}`);
  const { answers } = (await response.json()) as { answers: Record<string, { noul: number }> };
  const yes = (name: string) => (answers[name]?.noul ?? 0) >= (lit.has(name) ? STILL : SURE);
  const ids = [...sale.lines.map(({ id }) => id), NEW_LINE];
  return [
    ...(["customer", "currency", "method"] as const).filter(yes),
    ...ids.flatMap((id) => {
      const off = yes(`${id}.${REMOVED}`);
      return LINE_FIELDS.map((field) => lineField(id, field)).filter((name) => off || yes(name));
    }),
  ];
}
