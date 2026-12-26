import { useQueries } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useMemo, useState } from "react";
import { api } from "@convex/_generated/api";
import { joinSpans, mergeSales, type Period, periodSpans } from "@shared/receipt/sales";

type Part = FunctionReturnType<typeof api.receipts.sales>;

const keyOf = ({ from, to }: { from: string; to: string }) => `${from} ${to}`;

/**
 * What was sold in a period and in the one before it. While another period is on its way,
 * the one on screen stays.
 */
export function useSales(period: Period, today: string) {
  const plan = useMemo(() => {
    const spans = periodSpans(period, today);
    const now = joinSpans(spans.now);
    const before = joinSpans(spans.before);
    const requests = Object.fromEntries(
      [...now, ...before].map((span) => [keyOf(span), { query: api.receipts.sales, args: span }]),
    );
    return { period, today, spans, now, before, requests };
  }, [period, today]);
  const answers = useQueries(plan.requests);
  const parts = Object.keys(plan.requests).map((key) => {
    const answer = answers[key] as Part | Error | undefined;
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const [held, setHeld] = useState<{ plan: typeof plan; parts: Part[] } | null>(null);
  const ready = parts.every((part) => part !== undefined);
  const changed = held?.plan !== plan || parts.some((part, index) => part !== held.parts[index]);
  if (ready && changed) setHeld({ plan, parts });
  const sales = useMemo(() => {
    if (!held) return null;
    const { period, spans, now } = held.plan;
    return {
      period,
      spans,
      now: mergeSales(held.parts.slice(0, now.length)),
      before: mergeSales(held.parts.slice(now.length)),
    };
  }, [held]);
  return { sales, stale: !ready };
}

export type Sales = NonNullable<ReturnType<typeof useSales>["sales"]>;
