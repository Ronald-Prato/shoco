import { StyleSheet, View } from "react-native";
import type { InvoiceStatus } from "@shared/invoice/model";
import { type Dictionary, useI18n } from "@/i18n";
import { useToday } from "@/lib/hooks";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";

type Look = { dot: string; background: string };
const NEUTRAL: Look = { dot: color.faint, background: color.canvas };
const LOOKS: Record<keyof Dictionary["status"], Look> = {
  draft: NEUTRAL,
  open: { dot: color.sun, background: color.sunSoft },
  overdue: { dot: color.danger, background: color.dangerSoft },
  paid: { dot: color.sea, background: color.seaSoft },
  credited: NEUTRAL,
  issued: { dot: color.sea, background: color.seaSoft },
  refundDue: { dot: color.sun, background: color.sunSoft },
};

type Props = { status: InvoiceStatus; dueDate?: string | null; balanceCents: number };

export function StatusTag({ status, dueDate, balanceCents }: Props) {
  const { t } = useI18n();
  const today = useToday();
  const shown =
    balanceCents < 0
      ? "refundDue"
      : status === "open" && dueDate && dueDate < today
        ? "overdue"
        : status;
  const look = LOOKS[shown];
  return (
    <View style={[styles.tag, { backgroundColor: look.background }]}>
      <View style={[styles.dot, { backgroundColor: look.dot }]} />
      <Text variant="label" lines={1}>
        {t.status[shown]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingVertical: 3,
    paddingHorizontal: space.sm + 1,
    borderRadius: radius.pill,
  },
  dot: { width: 7, height: 7, borderRadius: radius.pill },
});
