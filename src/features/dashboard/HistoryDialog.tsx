import { useConvex } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { addDays, addMonths, monthOf } from "@shared/dates";
import { formatQuantity, QUANTITY_SCALE } from "@shared/money";
import type { Span } from "@shared/receipt/sales";
import { useI18n } from "@/i18n";
import { saveFile } from "@/lib/browser";
import { useTask, useToday } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { FilterChips, Segmented } from "@/ui/Choice";
import { Dialog } from "@/ui/Dialog";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { exportHistory, type HistoryFormat } from "./exportHistory";
import { exportPdfs, type PdfProgress } from "./exportPdfs";

const RANGES = ["all", "year", "month", "lastMonth"] as const;
type Range = (typeof RANGES)[number];

function spanOf(range: Range, today: string): Span {
  const month = monthOf(today);
  switch (range) {
    case "all":
      return { from: "2000-01-01", to: today };
    case "year":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    case "month":
      return { from: `${month}-01`, to: today };
    case "lastMonth":
      return { from: `${addMonths(month, -1)}-01`, to: addDays(`${month}-01`, -1) };
  }
}

export function HistoryDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useI18n();
  const h = t.history;
  const convex = useConvex();
  const today = useToday();
  const { notify } = useToast();
  const [range, setRange] = useState<Range>("all");
  const [format, setFormat] = useState<HistoryFormat | "pdf">("xlsx");
  const [progress, setProgress] = useState<PdfProgress | null>(null);
  const making = useRef<AbortController>(null);
  // Closing stops it, also when the whole page is left behind.
  useEffect(() => () => making.current?.abort(), []);

  const save = async (file: Blob, name: string, ending: string) => {
    const { from, to } = spanOf(range, today);
    const days = range === "all" ? today : `${from}_${to}`;
    await saveFile(file, `shoco-${name}-${days}.${ending}`);
    notify(h.done);
    onClose();
  };
  const downloadPdfs = async () => {
    const { signal } = (making.current = new AbortController());
    setProgress({ done: 0, total: 0 });
    try {
      const file = await exportPdfs(convex, spanOf(range, today), h.folders, setProgress, signal);
      if (signal.aborted) return;
      if (file) await save(file, h.folders.all, "zip");
      else notify(h.noDocuments, "error");
    } catch (error) {
      // Nobody is waiting for it any more.
      if (!signal.aborted) throw error;
    } finally {
      setProgress(null);
    }
  };
  const [download, busy] = useTask(async () => {
    if (format === "pdf") return downloadPdfs();
    const texts = { ...h.columns, methods: t.receipts.methods };
    const file = await exportHistory(convex, spanOf(range, today), format, texts, locale);
    if (!file) return notify(h.nothing, "error");
    await save(file, h.fileName, format);
  });
  return (
    <Dialog
      visible
      title={h.title}
      onClose={onClose}
      // The PDFs say how far they are, and closing really stops them.
      busy={busy && !progress}
      actions={
        <>
          <Button
            kind="secondary"
            label={t.common.cancel}
            onPress={onClose}
            disabled={busy && !progress}
          />
          <Button label={t.common.download} onPress={download} loading={busy} />
        </>
      }
    >
      {progress ? (
        <Preparing {...progress} />
      ) : (
        <>
          <View style={{ gap: space.sm }}>
            <Text variant="label">{h.range}</Text>
            <FilterChips
              label={h.range}
              value={range}
              onChange={setRange}
              options={RANGES.map((value) => ({ value, label: h.ranges[value] }))}
            />
          </View>
          <Segmented
            label={h.format}
            value={format}
            onChange={setFormat}
            options={[
              { value: "xlsx", label: "Excel" },
              { value: "csv", label: "CSV" },
              { value: "pdf", label: "PDF" },
            ]}
          />
          <Text variant="small" tone="muted">
            {{ xlsx: h.excelText, csv: h.csvText, pdf: h.pdfText }[format]}
          </Text>
        </>
      )}
    </Dialog>
  );
}

/** Thousands of PDFs take a while, so it says how far they are. */
function Preparing({ done, total }: PdfProgress) {
  const { t, locale } = useI18n();
  const h = t.history;
  const count = (value: number) => formatQuantity(value * QUANTITY_SCALE, locale);
  const text = total > 0 ? h.prepared(count(done), count(total)) : h.preparing;
  return (
    <>
      <View style={{ gap: space.sm }}>
        <Text>{text}</Text>
        <View
          role="progressbar"
          aria-label={h.title}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          aria-valuetext={text}
          style={styles.track}
        >
          <View style={[styles.bar, { width: `${total > 0 ? (done / total) * 100 : 0}%` }]} />
        </View>
      </View>
      <Text variant="small" tone="muted">
        {h.keepOpen}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: color.sunken,
    overflow: "hidden",
  },
  bar: { height: "100%", borderRadius: radius.pill, backgroundColor: color.accent },
});
