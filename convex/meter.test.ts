import { afterEach, describe, expect, it, vi } from "vitest";
import { creditsFor, secondsFor } from "../shared/credits";
import { Meter, meteredJev, meteredOpenAI, totalCost } from "./lib/meter";

const URL = "https://api.openai.com/v1";
const answers = (...responses: (() => Response)[]) =>
  vi.stubGlobal("fetch", async () => responses.shift()!());
const lost = () => {
  throw new TypeError("network");
};
afterEach(() => void vi.unstubAllGlobals());

describe("the meter", () => {
  it("charges each token at the price of what it was", async () => {
    // What gpt-5.6-luna said of the same note twice, on 2026-12-31.
    const usage = (cached: number, written: number, long = 0) => ({
      input_tokens: 1326,
      input_tokens_details: {
        cached_tokens: cached,
        cache_write_tokens: written,
        cache_write_tokens_details: { ttl_12h_tokens: long, ttl_30m_tokens: written - long },
      },
      output_tokens: 118,
    });
    const costOf = async (told: object) => {
      const meter = new Meter();
      answers(() => Response.json({ usage: told }));
      await meteredOpenAI(meter, 0)(`${URL}/responses`, { body: "{}" });
      expect(meter.usage.estimated).toEqual({ calls: 0, cost: 0 });
      return totalCost(meter.usage);
    };
    expect(await costOf(usage(0, 1204))).toBe(122 * 200 + 1204 * 250 + 118 * 1200);
    expect(await costOf(usage(1204, 0))).toBe(122 * 200 + 1204 * 20 + 118 * 1200);
    expect(await costOf(usage(0, 1204, 1204))).toBe(122 * 200 + 1204 * 500 + 118 * 1200);
    // The smallest answer that can be read.
    expect(await costOf({ input_tokens: 10, output_tokens: 1 })).toBe(10 * 200 + 1200);
  });

  it("counts every try, and estimates only the ones without an answer", async () => {
    const meter = new Meter();
    const send = meteredOpenAI(meter, 60_000);
    const recording = () => send(`${URL}/audio/transcriptions`, { body: "x" });
    answers(
      lost,
      () => Response.json({ error: {} }, { status: 429, headers: { "retry-after": "2" } }),
      () => Response.json({ text: "Hi", usage: { type: "duration", seconds: 9 } }),
      () => Response.json({ text: "Hi" }),
    );
    await expect(recording()).rejects.toThrow("network");
    const refused = await recording();
    expect([refused.status, refused.headers.get("retry-after")]).toEqual([429, "2"]);
    expect(await (await recording()).json()).toMatchObject({ text: "Hi" });
    await recording();
    // The two without a number count as the size of the recording: ten seconds each.
    expect(meter.usage.transcribe).toEqual({ calls: 4, seconds: 29 });
    expect(meter.usage.estimated).toEqual({ calls: 2, cost: 20 * 75_000 });

    answers(lost, () => Response.json({ answers: {}, usage: { input_tokens: 774 } }));
    const jev = meteredJev(meter);
    await expect(jev("https://jev", { body: "a".repeat(240) })).rejects.toThrow("network");
    await jev("https://jev", { body: "{}" });
    expect(meter.usage.jev).toEqual({ calls: 2, input: 874 });
    expect(meter.usage.estimated.calls).toBe(3);
  });
});

describe("the price of a note", () => {
  it("is a credit for every 30 seconds that it starts", () => {
    expect([0, 1, 30, 31, 32, 61, 62, 121].map(creditsFor)).toEqual([1, 1, 1, 1, 2, 2, 3, 4]);
    expect([1, 3, 4, 100].map(secondsFor)).toEqual([30, 90, 120, 120]);
  });
});
