import { useMemo, useState } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { layoutReceipt } from "@shared/receipt/layout";
import type { ReceiptDocument } from "@shared/receipt/model";
import { LayoutPage } from "@/features/invoices/InvoicePreview";
import { useStill } from "@/ui/motion";
import { Paper } from "./Paper";
import { PrintedPaper } from "./PrintedPaper";

/** A finished receipt, drawn from the same operations as its PDF. */
export function ReceiptPaper({
  document,
  label,
  printing = false,
  sound = false,
}: {
  document: ReceiptDocument;
  /** What screen readers announce before its text. */
  label: string;
  /** Comes out of the printer when it appears. */
  printing?: boolean;
  /** And it is heard. */
  sound?: boolean;
}) {
  const layout = useMemo(() => layoutReceipt(document), [document]);
  const still = useStill();
  const [first] = useState(layout);
  const [moving, setMoving] = useState(printing && !still);
  // What changes meanwhile, such as its link, does not start it again.
  const coming = moving && layout === first;
  const sheet = (
    <View
      role="region"
      aria-label={label}
      style={{ width: "100%", aspectRatio: layout.width / layout.height }}
    >
      <LayoutPage layout={layout} page={layout.pages[0]!} />
    </View>
  );
  return (
    <View>
      {/* It is there from the start for screen readers, and out of sight until it is printed. */}
      <View style={coming && styles.unseen}>
        <Paper>{sheet}</Paper>
      </View>
      {coming ? (
        <View style={styles.over}>
          <PrintedPaper layout={first} sound={sound} onDone={() => setMoving(false)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  unseen: { opacity: 0 },
  over: { position: "absolute", top: 0, left: 0, right: 0 },
});
