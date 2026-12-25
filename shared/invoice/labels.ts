import type { DocumentLanguage } from "./model";

export type DocumentLabels = {
  invoice: string;
  credit: string;
  draft: string;
  issueDate: string;
  creditDate: string;
  supplyDate: string;
  dueDate: string;
  prepaidDate: string;
  reference: string;
  creditOf: string;
  creditReason: string;
  /** The reason of the credit note of an invoice that did not mention an advance payment. */
  advanceMissing: string;
  from: string;
  billTo: string;
  taxId: string;
  persoonsnummer: string;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  subtotal: string;
  discount: string;
  total: string;
  totalCredit: string;
  equivalent: string;
  payment: string;
  notes: string;
  taxNote: string;
  page: (current: number, total: number) => string;
};

export const DOCUMENT_LABELS: Record<DocumentLanguage, DocumentLabels> = {
  en: {
    invoice: "Invoice",
    credit: "Credit note",
    draft: "Draft",
    issueDate: "Invoice date",
    creditDate: "Date",
    supplyDate: "Delivery date",
    dueDate: "Due date",
    prepaidDate: "Prepayment date",
    reference: "Reference",
    creditOf: "Corrects invoice",
    creditReason: "Reason",
    advanceMissing: "Replaced by an invoice with the date of the advance payment",
    from: "From",
    billTo: "Bill to",
    taxId: "Tax ID",
    persoonsnummer: "Persoonsnummer",
    description: "Description",
    quantity: "Qty",
    unitPrice: "Unit price",
    amount: "Amount",
    subtotal: "Subtotal",
    discount: "Discount",
    total: "Total",
    totalCredit: "Total credit",
    equivalent: "Equivalent",
    payment: "Payment details",
    notes: "Notes",
    taxNote: "Prices include BBO/BAVP/BAZV.",
    page: (current, total) => `Page ${current} of ${total}`,
  },
  nl: {
    invoice: "Factuur",
    credit: "Creditnota",
    draft: "Concept",
    issueDate: "Factuurdatum",
    creditDate: "Datum",
    supplyDate: "Leverdatum",
    dueDate: "Vervaldatum",
    prepaidDate: "Datum vooruitbetaling",
    reference: "Referentie",
    creditOf: "Correctie op factuur",
    creditReason: "Reden",
    advanceMissing: "Vervangen door een factuur met de datum van de vooruitbetaling",
    from: "Van",
    billTo: "Factuur aan",
    taxId: "Fiscaal nummer",
    persoonsnummer: "Persoonsnummer",
    description: "Omschrijving",
    quantity: "Aantal",
    unitPrice: "Eenheidsprijs",
    amount: "Bedrag",
    subtotal: "Subtotaal",
    discount: "Korting",
    total: "Totaal",
    totalCredit: "Totaal credit",
    equivalent: "Tegenwaarde",
    payment: "Betaalgegevens",
    notes: "Opmerkingen",
    taxNote: "Prijzen zijn inclusief BBO/BAVP/BAZV.",
    page: (current, total) => `Pagina ${current} van ${total}`,
  },
  pap: {
    invoice: "Factura",
    credit: "Nota di credito",
    draft: "Concepto",
    issueDate: "Fecha di factura",
    creditDate: "Fecha",
    supplyDate: "Fecha di entrega",
    dueDate: "Fecha di vencemento",
    prepaidDate: "Fecha di pago adelanta",
    reference: "Referencia",
    creditOf: "Ta corigi factura",
    creditReason: "Motibo",
    advanceMissing: "Remplasa pa un factura cu e fecha di e pago adelanta",
    from: "Di",
    billTo: "Factura pa",
    taxId: "Number fiscal",
    persoonsnummer: "Persoonsnummer",
    description: "Descripcion",
    quantity: "Cantidad",
    unitPrice: "Prijs pa unidad",
    amount: "Montante",
    subtotal: "Subtotal",
    discount: "Descuento",
    total: "Total",
    totalCredit: "Total credito",
    equivalent: "Equivalente",
    payment: "Informacion di pago",
    notes: "Nota",
    taxNote: "Prijsnan ta inclui BBO/BAVP/BAZV.",
    page: (current, total) => `Pagina ${current} di ${total}`,
  },
};
