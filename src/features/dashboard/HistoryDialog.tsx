import { useConvex } from "convex/react";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { addDays, addMonths, monthOf } from "@shared/dates";
import type { Span } from "@shared/receipt/sales";
import { useI18n } from "@/i18n";
import { saveFile } from "@/lib/browser";
import { useTask, useToday } from "@/lib/hooks";
import { FilterChips, Segmented } from "@/ui/Choice";
import { ConfirmDialog } from "@/ui/Dialog";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { exportHistory, type HistoryFormat } from "./exportHistory";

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
  const [format, setFormat] = useState<HistoryFormat>("xlsx");
  const [download, busy] = useTask(async () => {
    const span = spanOf(range, today);
    const texts = { ...h.columns, methods: t.receipts.methods };
    const file = await exportHistory(convex, span, format, texts, locale);
    if (!file) return notify(h.nothing, "error");
    const days = range === "all" ? today : `${span.from}_${span.to}`;
    await saveFile(file, `shoco-${h.fileName}-${days}.${format}`);
    notify(h.done);
    onClose();
  });
  return (
    <ConfirmDialog
      visible
      title={h.title}
      confirmLabel={t.common.download}
      onClose={onClose}
      onConfirm={download}
      loading={busy}
    >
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
        ]}
      />
      <Text variant="small" tone="muted">
        {format === "xlsx" ? h.excelText : h.csvText}
      </Text>
    </ConfirmDialog>
  );
}
