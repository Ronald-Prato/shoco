import type { ConvexReactClient } from "convex/react";
import { api } from "@convex/_generated/api";
import { toCsv } from "@shared/csv";
import type { NumberLocale } from "@shared/money";
import { type HistoryReceipt, historySheets, type HistoryTexts } from "@shared/receipt/history";
import type { Span } from "@shared/receipt/sales";
import { pagesOf } from "@/lib/pages";

export type HistoryFormat = "xlsx" | "csv";

/** Null if nothing was sold in those days. */
export async function exportHistory(
  convex: ConvexReactClient,
  span: Span,
  format: HistoryFormat,
  texts: HistoryTexts,
  locale: NumberLocale,
): Promise<Blob | null> {
  const receipts: HistoryReceipt[] = [];
  const pages = pagesOf((paginationOpts) =>
    convex.query(api.receipts.history, { ...span, paginationOpts }),
  );
  for await (const page of pages) receipts.push(...page);
  if (receipts.length === 0) return null;
  const sheets = historySheets(receipts, texts, locale);
  if (format === "csv") {
    const [{ columns, rows }] = sheets;
    const csv = toCsv([columns.map(({ title }) => title), ...rows]);
    return new Blob([csv], { type: "text/csv" });
  }
  const { toXlsx } = await import("@shared/xlsx");
  return new Blob([toXlsx(sheets) as Uint8Array<ArrayBuffer>], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
