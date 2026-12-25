import type { ConvexReactClient } from "convex/react";
import type { FunctionArgs, PaginationOptions } from "convex/server";
import { strToU8 } from "fflate";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { toCsv } from "@shared/csv";
import { fetchAll } from "@/lib/pages";
import { createZip } from "@/lib/zip";

/** An invoice issued seconds ago: its PDF is not archived yet. */
export class PdfPendingError extends Error {}

const PARALLEL_DOWNLOADS = 6;

const cents = (value: number) => value / 100;

/** The ledger an accountant or the tax office asks for, one row per document. */
function invoicesCsv(invoices: readonly Doc<"invoices">[]): string {
  return toCsv([
    [
      "number",
      "kind",
      "status",
      "issue_date",
      "supply_date",
      "due_date",
      "client",
      "currency",
      "awg_rate",
      "total",
      "taxable",
      "exempt",
      "paid",
      "credited",
      "corrects",
    ],
    ...invoices
      .filter((invoice) => invoice.number)
      .map((invoice) => [
        invoice.number ?? "",
        invoice.kind,
        invoice.status,
        invoice.issueDate,
        invoice.supplyDate,
        invoice.dueDate ?? "",
        invoice.client?.name ?? "",
        invoice.currency,
        invoice.awgRate / 10_000,
        cents(invoice.totals.totalCents),
        cents(invoice.totals.taxableCents),
        cents(invoice.totals.exemptCents),
        cents(invoice.paidCents),
        cents(invoice.creditedCents),
        invoice.creditOf?.number ?? "",
      ]),
  ]);
}

function paymentsCsv(payments: readonly Doc<"payments">[], numbers: Map<string, string>): string {
  return toCsv([
    ["date", "invoice", "kind", "amount", "amount_awg", "taxable_awg", "method", "reference"],
    ...payments.map((payment) => [
      payment.date,
      numbers.get(payment.invoiceId) ?? "",
      payment.kind,
      cents(payment.amountCents),
      cents(payment.awgCents),
      cents(payment.awgTaxableCents),
      payment.method ?? "",
      payment.reference ?? "",
    ]),
  ]);
}

/**
 * Numbers may hold characters that files cannot, and two of them may then look the
 * same, also to systems that ignore capitals. The id tells those apart.
 */
function fileName(number: string, id: string, taken: ReadonlySet<string>): string {
  const safe = `pdf/${number.replace(/[^A-Za-z0-9_-]/g, "_")}`;
  return taken.has(`${safe}.pdf`.toLowerCase()) ? `${safe}-${id}.pdf` : `${safe}.pdf`;
}

/** Every record of the business in one ZIP: PDFs, readable tables and the complete data. */
export async function exportRecords(
  convex: ConvexReactClient,
  onProgress: (documents: number) => void,
): Promise<Blob> {
  const zip = createZip();
  const names = new Set<string>();
  // Links to files expire, so each page is downloaded before asking for the next one.
  const savePdfs = async (rows: { row: object; pdfUrl: string | null }[]) => {
    const pending = [...rows];
    const worker = async () => {
      for (let next = pending.shift(); next; next = pending.shift()) {
        const { _id, number } = next.row as Doc<"invoices">;
        if (!number) continue;
        if (!next.pdfUrl) throw new PdfPendingError();
        const response = await fetch(next.pdfUrl);
        if (!response.ok) throw new Error(`Could not download ${number}`);
        const name = fileName(number, _id, names);
        names.add(name.toLowerCase());
        zip.add(name, new Uint8Array(await response.arrayBuffer()), { compressed: true });
        onProgress(names.size);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
  };
  const pagesOf =
    (table: FunctionArgs<typeof api.account.exportPage>["table"]) =>
    (paginationOpts: PaginationOptions) =>
      convex.query(api.account.exportPage, { table, paginationOpts });
  const invoices = await fetchAll(pagesOf("invoices"), savePdfs);
  const payments = await fetchAll(pagesOf("payments"));
  const clients = await fetchAll(pagesOf("clients"));
  const items = await fetchAll(pagesOf("items"));

  const invoiceRows = invoices.map(({ row }) => row as Doc<"invoices">);
  const paymentRows = payments.map(({ row }) => row as Doc<"payments">);
  const numbers = new Map(invoiceRows.map(({ _id, number }) => [_id as string, number ?? ""]));
  if (names.size !== invoiceRows.filter(({ number }) => number).length) {
    throw new Error("The archive does not have one PDF per issued document");
  }
  zip.add("invoices.csv", strToU8(invoicesCsv(invoiceRows)));
  zip.add("payments.csv", strToU8(paymentsCsv(paymentRows, numbers)));
  const data = {
    invoices: invoiceRows,
    payments: paymentRows,
    clients: clients.map(({ row }) => row),
    items: items.map(({ row }) => row),
  };
  zip.add("data.json", strToU8(JSON.stringify(data, null, 2)));
  return zip.finish();
}
