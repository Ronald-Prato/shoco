import { useMemo } from "react";
import { View } from "@/ui/primitives";
import { layoutReceipt } from "@shared/receipt/layout";
import type { ReceiptDocument } from "@shared/receipt/model";
import { LayoutPage } from "@/features/invoices/InvoicePreview";
import { Paper } from "./Paper";

/** A finished receipt, drawn from the same operations as its PDF. */
export function ReceiptPaper({
  document,
  label,
  printing,
}: {
  document: ReceiptDocument;
  /** What screen readers announce before its text. */
  label: string;
  printing?: boolean;
}) {
  const layout = useMemo(() => layoutReceipt(document), [document]);
  return (
    <Paper printing={printing}>
      <View
        role="region"
        aria-label={label}
        style={{ width: "100%", aspectRatio: layout.width / layout.height }}
      >
        <LayoutPage layout={layout} page={layout.pages[0]!} />
      </View>
    </Paper>
  );
}
