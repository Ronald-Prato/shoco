import { useQueries } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useMemo, useState } from "react";
import { api } from "@convex/_generated/api";
import { joinSpans, mergeSales, type Period, periodSpans } from "@shared/receipt/sales";

/** Which sales are on screen. */
export const SOURCES = ["all", "receipts", "invoices"] as const;
export type Source = (typeof SOURCES)[number];

const QUERIES = { receipts: api.receipts.sales, invoices: api.invoices.sales };
const KINDS = ["receipts", "invoices"] as const;

type Part = FunctionReturnType<(typeof QUERIES)[(typeof KINDS)[number]]>;

/**
 * What was sold in a period and in the one before it. While another period is on its way,
 * the one on screen stays. Receipts and invoices always come together, so going from one to
 * the other does not wait.
 */
export function useSales(period: Period, source: Source, today: string) {
  const plan = useMemo(() => {
    const spans = periodSpans(period, today);
    const pieces = (["now", "before"] as const).flatMap((time) =>
      joinSpans(spans[time]).flatMap((span) =>
        KINDS.map((kind) => ({ time, kind, span, key: `${kind} ${span.from} ${span.to}` })),
      ),
    );
    const requests = Object.fromEntries(
      pieces.map(({ key, kind, span }) => [key, { query: QUERIES[kind], args: span }]),
    );
    return { period, spans, pieces, requests };
  }, [period, today]);
  const answers = useQueries(plan.requests);
  const parts = plan.pieces.map(({ key }) => {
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
    const { period, spans, pieces } = held.plan;
    const sum = (wanted: "now" | "before") =>
      mergeSales(
        held.parts.filter((_, index) => {
          const { time, kind } = pieces[index]!;
          return time === wanted && (source === "all" || source === kind);
        }),
      );
    return { period, source, spans, now: sum("now"), before: sum("before") };
  }, [held, source]);
  return { sales, stale: !ready };
}

export type Sales = NonNullable<ReturnType<typeof useSales>["sales"]>;
