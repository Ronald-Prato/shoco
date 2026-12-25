import type { ConvexReactClient } from "convex/react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { type CsvRow, csvLines, toCsv } from "@shared/csv";
import { pagesOf } from "@/lib/pages";
import { createZip } from "@/lib/zip";

/** An invoice issued seconds ago: its PDF is not archived yet. */
export class PdfPendingError extends Error {}

const PARALLEL_DOWNLOADS = 6;

type Table = FunctionArgs<typeof api.account.exportPage>["table"];
type Entry = FunctionReturnType<typeof api.account.exportPage>["page"][number];
/** A table for people next to the complete data. Null leaves a row out. */
type Sheet = { header: CsvRow; row: (entry: Entry) => CsvRow | null };

const cents = (value: number) => value / 100;

/** The ledger an accountant or the tax office asks for, one row per document. */
const INVOICES: Sheet = {
  header: [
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
  row: ({ row, number }) => {
    const invoice = row as Doc<"invoices">;
    if (!number) return null;
    return [
      number,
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
    ];
  },
};

const PAYMENTS: Sheet = {
  header: [
    "date",
    "invoice",
    "kind",
    "amount",
    "credited",
    "amount_awg",
    "taxable_awg",
    "method",
    "reference",
  ],
  row: ({ row, number }) => {
    const payment = row as Doc<"payments">;
    return [
      payment.date,
      number ?? "",
      payment.kind,
      cents(payment.amountCents),
      cents(payment.creditedCents),
      cents(payment.awgCents),
      cents(payment.awgTaxableCents),
      payment.method ?? "",
      payment.reference ?? "",
    ];
  },
};

/**
 * Numbers may hold characters that files cannot, and two of them may then look the
 * same, also to systems that ignore capitals. The id tells those apart.
 */
function fileName(number: string, id: string, taken: ReadonlySet<string>): string {
  const safe = `pdf/${number.replace(/[^A-Za-z0-9_-]/g, "_")}`;
  return taken.has(`${safe}.pdf`.toLowerCase()) ? `${safe}-${id}.pdf` : `${safe}.pdf`;
}

/**
 * Every record of the business in one ZIP: PDFs, readable tables and the complete
 * data. Works page by page and keeps the result in Blobs, so memory does not grow
 * with the number of records.
 */
export async function exportRecords(
  convex: ConvexReactClient,
  onProgress: (documents: number) => void,
): Promise<Blob> {
  const zip = createZip();
  const names = new Set<string>();
  let issued = 0;

  // Links to files expire, so each page is downloaded before asking for the next one.
  const savePdfs = async (entries: readonly Entry[]) => {
    const pending = entries.filter(({ number }) => number);
    issued += pending.length;
    const worker = async () => {
      for (let next = pending.shift(); next; next = pending.shift()) {
        const number = next.number ?? "";
        if (!next.pdfUrl) throw new PdfPendingError();
        const response = await fetch(next.pdfUrl);
        if (!response.ok) throw new Error(`Could not download ${number}`);
        const name = fileName(number, next.row._id, names);
        names.add(name.toLowerCase());
        zip.add(name, new Uint8Array(await response.arrayBuffer()));
        onProgress(names.size);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
  };

  const addTable = async (
    table: Table,
    sheet?: Sheet,
    onPage?: (entries: readonly Entry[]) => Promise<void>,
  ) => {
    const json: Blob[] = [];
    const csv: Blob[] = sheet ? [new Blob([toCsv([sheet.header])])] : [];
    let separator = "[\n";
    const pages = pagesOf<Entry>((paginationOpts) =>
      convex.query(api.account.exportPage, { table, paginationOpts }),
    );
    for await (const entries of pages) {
      await onPage?.(entries);
      if (entries.length === 0) continue;
      json.push(new Blob([separator, entries.map(({ row }) => JSON.stringify(row)).join(",\n")]));
      separator = ",\n";
      if (sheet)
        csv.push(new Blob([csvLines(entries.map(sheet.row).filter((row) => row !== null))]));
    }
    json.push(new Blob([separator === "[\n" ? "[]\n" : "\n]\n"]));
    if (sheet) await zip.addText(`${table}.csv`, new Blob(csv));
    await zip.addText(`data/${table}.json`, new Blob(json));
  };

  await addTable("invoices", INVOICES, savePdfs);
  if (names.size !== issued) {
    throw new Error("The archive does not have one PDF per issued document");
  }
  await addTable("payments", PAYMENTS);
  await addTable("clients");
  await addTable("items");
  return zip.finish();
}
