import type { DocumentLanguage, PaymentMethod } from "../invoice/model";

export type ReceiptLabels = {
  receipt: string;
  date: string;
  time: string;
  customer: string;
  phone: string;
  persoonsnummer: string;
  kvkNumber: string;
  methods: Record<PaymentMethod, string>;
  /** Heads of narrow columns, so they are short. */
  quantity: string;
  description: string;
  unitPrice: string;
  total: string;
  thanks: string;
  voided: string;
};

export const RECEIPT_LABELS: Record<DocumentLanguage, ReceiptLabels> = {
  en: {
    receipt: "Receipt",
    date: "Date",
    time: "Time",
    customer: "Customer",
    phone: "Tel",
    persoonsnummer: "Persoonsnummer",
    kvkNumber: "KvK",
    methods: { cash: "Cash", card: "Card", bank: "Transfer", other: "Other" },
    quantity: "Qty",
    description: "Description",
    unitPrice: "Price",
    total: "Total",
    thanks: "Thank you for your purchase!",
    voided: "Void",
  },
  nl: {
    receipt: "Bon",
    date: "Datum",
    time: "Tijd",
    customer: "Klant",
    phone: "Tel",
    persoonsnummer: "Persoonsnummer",
    kvkNumber: "KvK",
    methods: { cash: "Contant", card: "Kaart", bank: "Overboeking", other: "Anders" },
    quantity: "Aant",
    description: "Omschrijving",
    unitPrice: "Prijs",
    total: "Totaal",
    thanks: "Bedankt voor uw aankoop!",
    voided: "Vervallen",
  },
  pap: {
    receipt: "Recibo",
    date: "Fecha",
    time: "Ora",
    customer: "Cliente",
    phone: "Tel",
    persoonsnummer: "Persoonsnummer",
    kvkNumber: "KvK",
    methods: { cash: "Cash", card: "Karchi", bank: "Transferencia", other: "Otro" },
    quantity: "Cant",
    description: "Descripcion",
    unitPrice: "Prijs",
    total: "Total",
    thanks: "Danki pa bo compra!",
    voided: "Anula",
  },
};
