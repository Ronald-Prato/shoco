/**
 * An OpenAI that says what a flow tells it to, so the tests need no key and cost
 * nothing. Only one flow may use it: they run side by side and it has one queue.
 */
import { createServer } from "node:http";

/** Next to the ports of the local backend. */
export const OPENAI_PORT = Number(process.env.E2E_CONVEX_PORT ?? 3210) + 2;
const ADDRESS = `http://127.0.0.1:${OPENAI_PORT}`;
/** Set E2E_OPENAI_URL to try the real one, through something that adds the key. */
export const OPENAI_URL = process.env.E2E_OPENAI_URL ?? `${ADDRESS}/v1`;
export const JEV_URL = `${ADDRESS}/v1/systemone`;

async function read(request) {
  const parts = [];
  for await (const part of request) parts.push(part);
  return Buffer.concat(parts);
}

export function startOpenAI() {
  let next = { text: "", tool: "nothing_to_do", arguments: {} };
  /** The blanks that Jev, which is not real either, finds in a note: "customer", "1.price". */
  let pointed = [];
  const answers = {
    "/say": (body) => {
      next = JSON.parse(body.toString());
      return {};
    },
    "/point": (body) => {
      pointed = JSON.parse(body.toString());
      return {};
    },
    "/v1/realtime/client_secrets": () => ({ value: "ek_test", expires_at: 0, session: {} }),
    "/v1/systemone": (body) => {
      const { questions } = JSON.parse(body.toString());
      const answer = ([name, { instructions }]) => {
        const { line } = instructions;
        const blank = line ? `${line.number}.${name.split(".").at(-1)}` : name;
        return [name, { type: "noul", noul: pointed.includes(blank) ? 0.98 : 0.02 }];
      };
      return {
        answers: Object.fromEntries(Object.entries(questions).map(answer)),
        usage: { input_tokens: 774, output_tokens: 172 },
      };
    },
    "/v1/audio/transcriptions": (body) => {
      // A form with a recording in it, and not only its fields.
      if (body.length < 1500) throw new Error("There is no recording");
      return { text: next.text, usage: { type: "duration", seconds: 2 } };
    },
    "/v1/responses": () => ({
      id: "resp_test",
      object: "response",
      status: "completed",
      output: [
        {
          type: "function_call",
          id: "fc_test",
          call_id: "call_test",
          name: next.tool,
          arguments: JSON.stringify(next.arguments),
          status: "completed",
        },
      ],
      usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
    }),
  };
  const server = createServer(async (request, response) => {
    try {
      const body = JSON.stringify(answers[request.url](await read(request)));
      response.writeHead(200, { "content-type": "application/json" }).end(body);
    } catch (error) {
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { message: String(error) } }));
    }
  });
  return new Promise((done, fail) => {
    server.on("error", fail);
    server.listen(OPENAI_PORT, "127.0.0.1", () => done(server));
  });
}

/** What Jev makes of the words that come while a note is being said. */
export const willPointAt = (...blanks) =>
  fetch(`${ADDRESS}/point`, { method: "POST", body: JSON.stringify(blanks) });

const NOTHING = { customer: null, currency: null, method: null, add: [], change: [], remove: [] };
const UNSAID = { quantity: null, price: null, price_is_for: "each", saved_item: null };

/** What the next voice note says, and what the agent makes of it. Without changes, nothing. */
export async function willHear(text, changes) {
  const fill = (lines = []) => lines.map((line) => ({ ...UNSAID, description: null, ...line }));
  const body = changes
    ? {
        text,
        tool: "update_receipt",
        arguments: {
          ...NOTHING,
          ...changes,
          add: fill(changes.add),
          change: fill(changes.change),
        },
      }
    : { text, tool: "nothing_to_do", arguments: {} };
  await fetch(`${ADDRESS}/say`, { method: "POST", body: JSON.stringify(body) });
}
