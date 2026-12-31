/**
 * What the voice notes cost. The meter sits on the requests themselves, so it also counts
 * the ones that a library repeats and every turn of the agent. The numbers come from the
 * answer of each provider. Only a request without an answer is estimated, and it says so.
 */
import { type Infer, v } from "convex/values";

/**
 * In billionths of a dollar, so everything is a whole number until a price has a fraction.
 * From the price lists of OpenAI and TypeSafe on 2026-12-31. If one changes, change it here:
 * what was recorded before keeps its cost, and also the counts to work it out again.
 */
export const PRICES = {
  /** gpt-transcribe, $0.0045 a minute. */
  transcribeSecond: 4_500_000 / 60,
  /** gpt-live-transcribe, $0.017 a minute. */
  liveSecond: 17_000_000 / 60,
  /** gpt-5.6-luna. Input is new, read from the cache or written to it, and never two of them. */
  agentInput: 200,
  agentCached: 20,
  agentCacheWrite: 250,
  agentCacheWriteLong: 500,
  agentOutput: 1200,
  /** jev-1.16.0. Its output is free. */
  jevInput: 42,
} as const;

export const vUsage = v.object({
  transcribe: v.object({ calls: v.number(), seconds: v.number() }),
  live: v.object({ calls: v.number(), seconds: v.number() }),
  agent: v.object({
    calls: v.number(),
    /** All of it: `cached`, `cacheWrite` and `cacheWriteLong` are parts of it. */
    input: v.number(),
    cached: v.number(),
    /** Kept for 30 minutes, and for 12 hours. */
    cacheWrite: v.number(),
    cacheWriteLong: v.number(),
    /** Reasoning included, which is billed as output. */
    output: v.number(),
  }),
  jev: v.object({ calls: v.number(), input: v.number() }),
  /** Billionths of a dollar. */
  cost: v.object({
    transcribe: v.number(),
    live: v.number(),
    agent: v.number(),
    jev: v.number(),
  }),
  /** The part of the cost, and the requests, that no provider told. */
  estimated: v.object({ calls: v.number(), cost: v.number() }),
});
export type Usage = Infer<typeof vUsage>;

export const noUsage = (): Usage => ({
  transcribe: { calls: 0, seconds: 0 },
  live: { calls: 0, seconds: 0 },
  agent: { calls: 0, input: 0, cached: 0, cacheWrite: 0, cacheWriteLong: 0, output: 0 },
  jev: { calls: 0, input: 0 },
  cost: { transcribe: 0, live: 0, agent: 0, jev: 0 },
  estimated: { calls: 0, cost: 0 },
});

export function addUsage(one: Usage, other: Usage): Usage {
  const sum = <Part extends Record<string, number>>(a: Part, b: Part) =>
    Object.fromEntries(Object.entries(a).map(([name, value]) => [name, value + b[name]!])) as Part;
  return {
    transcribe: sum(one.transcribe, other.transcribe),
    live: sum(one.live, other.live),
    agent: sum(one.agent, other.agent),
    jev: sum(one.jev, other.jev),
    cost: sum(one.cost, other.cost),
    estimated: sum(one.estimated, other.estimated),
  };
}

export const totalCost = ({ cost }: Usage): number =>
  cost.transcribe + cost.live + cost.agent + cost.jev;

type Tokens = Partial<Omit<Usage["agent"], "calls">>;

/** Adds up one note while it is worked on. */
export class Meter {
  usage = noUsage();

  private add(service: keyof Usage["cost"], cost: number, estimated: boolean) {
    this.usage.cost[service] += cost;
    if (!estimated) return;
    this.usage.estimated.calls++;
    this.usage.estimated.cost += cost;
  }

  transcribe(seconds: number, estimated = false) {
    this.usage.transcribe.calls++;
    this.usage.transcribe.seconds += seconds;
    this.add("transcribe", seconds * PRICES.transcribeSecond, estimated);
  }

  live(seconds: number, estimated = false) {
    this.usage.live.calls++;
    this.usage.live.seconds += seconds;
    this.add("live", seconds * PRICES.liveSecond, estimated);
  }

  agent(tokens: Tokens, estimated = false) {
    const { input = 0, cached = 0, cacheWrite = 0, cacheWriteLong = 0, output = 0 } = tokens;
    const { agent } = this.usage;
    agent.calls++;
    agent.input += input;
    agent.cached += cached;
    agent.cacheWrite += cacheWrite;
    agent.cacheWriteLong += cacheWriteLong;
    agent.output += output;
    const cost =
      Math.max(0, input - cached - cacheWrite - cacheWriteLong) * PRICES.agentInput +
      cached * PRICES.agentCached +
      cacheWrite * PRICES.agentCacheWrite +
      cacheWriteLong * PRICES.agentCacheWriteLong +
      output * PRICES.agentOutput;
    this.add("agent", cost, estimated);
  }

  jev(input: number, estimated = false) {
    this.usage.jev.calls++;
    this.usage.jev.input += input;
    this.add("jev", input * PRICES.jevInput, estimated);
  }
}

/** The recordings are of 48,000 bits a second, or a little less. */
export const secondsOf = (bytes: number): number => Math.max(1, Math.ceil(bytes / 6000));
/** Both models gave more letters than this for each token: it is on the high side. */
const tokensOf = (text: string): number => Math.ceil(text.length / 2.4);
/** What a call of the tool takes, with room to spare. */
export const USUAL_OUTPUT = 300;

const count = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;

/** What the providers say in `usage`. All of it is checked before it is used. */
type Told = {
  seconds?: unknown;
  input_tokens?: unknown;
  output_tokens?: unknown;
  input_tokens_details?: {
    cached_tokens?: unknown;
    cache_write_tokens?: unknown;
    cache_write_tokens_details?: { ttl_12h_tokens?: unknown };
  };
};
/** They do not charge for what they refuse. Without an answer, they may have done the work. */
type Outcome = { refused: true } | { refused: false; told: Told };

function toldIn(body: string): Told {
  try {
    return (JSON.parse(body) as { usage?: Told } | null)?.usage ?? {};
  } catch {
    return {};
  }
}

/** Sends a request and gives its answer. `record` is called once, whatever happens. */
async function send(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  record: (outcome: Outcome) => void,
): Promise<Response> {
  let response: Response;
  let body: string;
  try {
    response = await fetch(input, init);
    body = await response.text();
  } catch (error) {
    record({ refused: false, told: {} });
    throw error;
  }
  record(response.ok ? { refused: false, told: toldIn(body) } : { refused: true });
  const { status, statusText } = response;
  const headers = new Headers(response.headers);
  // The body is not packed any more.
  headers.delete("content-encoding");
  headers.delete("content-length");
  return new Response(body, { status, statusText, headers });
}

/** For the client of OpenAI. `recording` is the size of what it is going to write down. */
export const meteredOpenAI =
  (meter: Meter, recording: number) =>
  async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.endsWith("/audio/transcriptions")) {
      return await send(input, init, (outcome) => {
        if (outcome.refused) return meter.transcribe(0);
        const seconds = count(outcome.told.seconds);
        meter.transcribe(seconds ?? secondsOf(recording), seconds === null);
      });
    }
    if (url.endsWith("/responses")) {
      return await send(input, init, (outcome) => {
        if (outcome.refused) return meter.agent({});
        const { input_tokens, output_tokens, input_tokens_details: details } = outcome.told;
        const all = count(input_tokens);
        const output = count(output_tokens);
        if (all === null || output === null) {
          return meter.agent({ input: tokensOf(String(init?.body)), output: USUAL_OUTPUT }, true);
        }
        const long = count(details?.cache_write_tokens_details?.ttl_12h_tokens) ?? 0;
        meter.agent({
          input: all,
          cached: count(details?.cached_tokens) ?? 0,
          cacheWrite: Math.max(0, (count(details?.cache_write_tokens) ?? 0) - long),
          cacheWriteLong: long,
          output,
        });
      });
    }
    return await fetch(input, init);
  };

export const meteredJev =
  (meter: Meter) =>
  async (url: string, init: RequestInit): Promise<Response> =>
    await send(url, init, (outcome) => {
      if (outcome.refused) return meter.jev(0);
      const input = count(outcome.told.input_tokens);
      meter.jev(input ?? tokensOf(String(init.body)), input === null);
    });
