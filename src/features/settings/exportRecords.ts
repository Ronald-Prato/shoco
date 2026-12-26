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
const MAX_READS = 5;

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
    "tax_date",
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
      invoice.taxDate ?? invoice.issueDate,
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

const RECEIPTS: Sheet = {
  header: ["number", "issued_at", "customer", "currency", "method", "total", "void", "items"],
  row: ({ row, number }) => {
    const receipt = row as Doc<"receipts">;
    return [
      number ?? "",
      new Date(receipt.issuedAt).toISOString(),
      receipt.customer ?? "",
      receipt.currency,
      receipt.method,
      cents(receipt.totalCents),
      receipt.voidedAt === undefined ? "" : "void",
      receipt.lines.map(({ description }) => description).join("; "),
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

const pages = (convex: ConvexReactClient, table: Table) =>
  pagesOf<Entry>((paginationOpts) =>
    convex.query(api.account.exportPage, { table, paginationOpts }),
  );

type Tables = {
  files: { name: string; content: Blob }[];
  /** The ids of the documents in them that have a PDF. */
  issued: Set<string>;
};

async function readTables(convex: ConvexReactClient): Promise<Tables> {
  const files: Tables["files"] = [];
  const issued: Tables["issued"] = new Set();
  const read = async (table: Table, sheet?: Sheet) => {
    const json: Blob[] = [];
    const csv: Blob[] = sheet ? [new Blob([toCsv([sheet.header])])] : [];
    let separator = "[\n";
    for await (const entries of pages(convex, table)) {
      if (entries.length === 0) continue;
      json.push(new Blob([separator, entries.map(({ row }) => JSON.stringify(row)).join(",\n")]));
      separator = ",\n";
      if (sheet)
        csv.push(new Blob([csvLines(entries.map(sheet.row).filter((row) => row !== null))]));
      if (table === "invoices")
        for (const { row, number } of entries) if (number) issued.add(row._id);
    }
    json.push(new Blob([separator === "[\n" ? "[]\n" : "\n]\n"]));
    if (sheet) files.push({ name: `${table}.csv`, content: new Blob(csv) });
    files.push({ name: `data/${table}.json`, content: new Blob(json) });
  };
  await read("receipts", RECEIPTS);
  await read("invoices", INVOICES);
  await read("payments", PAYMENTS);
  await read("clients");
  await read("items");
  return { files, issued };
}

/** Somebody may record a payment in between, so it reads again until nothing changed. */
async function readSettledTables(convex: ConvexReactClient): Promise<Tables> {
  for (let attempt = 0; attempt < MAX_READS; attempt++) {
    const before = await convex.query(api.account.exportMark, {});
    const tables = await readTables(convex);
    if ((await convex.query(api.account.exportMark, {})) === before) return tables;
  }
  throw new Error("The records did not stop changing");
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
  const { files, issued } = await readSettledTables(convex);
  const names = new Set<string>();
  const savePdfs = async (pending: Entry[]) => {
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
  // Issued documents never change, so they can wait until the tables are ready. Links to
  // files expire, so each page is downloaded before asking for the next one.
  for await (const entries of pages(convex, "invoices")) {
    await savePdfs(entries.filter(({ row }) => issued.has(row._id)));
  }
  if (names.size !== issued.size) {
    throw new Error("The archive does not have one PDF per issued document");
  }
  for (const { name, content } of files) await zip.addText(name, content);
  return zip.finish();
}
