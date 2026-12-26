import { useMemo } from "react";
import { addDays } from "@shared/dates";
import { sampleDocument } from "@shared/invoice/fixture";
import { awgRateOf } from "@shared/invoice/model";
import { formatNumber } from "@shared/invoice/totals";
import { EnlargeablePreview, InvoicePreview } from "@/features/invoices/InvoicePreview";
import { useI18n } from "@/i18n";
import { useToday } from "@/lib/hooks";
import { useCompany } from "./CompanyContext";
import type { Design } from "./useDesign";

/** An invented sale on the real letterhead of the business. */
export function SamplePreview({
  design: { branding, logo },
  cropped = false,
}: {
  design: Pick<Design, "branding" | "logo">;
  /** Only its top is in sight, as an illustration. */
  cropped?: boolean;
}) {
  const { t } = useI18n();
  const today = useToday();
  const { issuer, invoicing, nextInvoice } = useCompany();
  const document = useMemo(
    () =>
      sampleDocument({
        issuer,
        branding,
        number: formatNumber(invoicing.prefix, nextInvoice),
        issueDate: today,
        supplyDate: today,
        dueDate: addDays(today, invoicing.termsDays),
        language: invoicing.language,
        currency: invoicing.currency,
        awgRate: awgRateOf(invoicing.currency),
        paymentInstructions: invoicing.paymentInstructions,
        footer: invoicing.footer,
      }),
    [issuer, branding, invoicing, nextInvoice, today],
  );
  const Preview = cropped ? InvoicePreview : EnlargeablePreview;
  return <Preview document={document} logo={logo} label={t.editor.preview} />;
}
