import type { FunctionReturnType } from "convex/server";
import type { ReactNode } from "react";
import type { api } from "@convex/_generated/api";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Headline } from "@/ui/Headline";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "@/ui/primitives";
import { Text } from "@/ui/Text";
import { alwaysLight, color, radius, space } from "@/ui/theme";

type Overview = FunctionReturnType<typeof api.reports.overview>;
type Props = {
  overview: Pick<Overview, "outstandingCents" | "openCount" | "overdueCents" | "overdueCount">;
  style?: StyleProp<ViewStyle>;
  /** Under the amounts, on the same dark card. */
  children?: ReactNode;
};

/** What customers have to pay, and how much of it is late. */
export function Owed({ overview, style, children }: Props) {
  const { t, locale } = useI18n();
  const money = (cents: number) => formatMoney(cents, "AWG", locale);
  const { outstandingCents, openCount, overdueCents, overdueCount } = overview;
  return (
    <View style={[styles.card, style]}>
      <View style={styles.amounts}>
        <View style={styles.owed}>
          <Text style={styles.quiet}>{t.home.outstanding}</Text>
          <Headline tone="onDark">{money(outstandingCents)}</Headline>
          <Text style={styles.quiet}>
            {openCount > 0 ? t.home.openInvoices(openCount) : t.home.nothingOpen}
          </Text>
        </View>
        {overdueCount > 0 ? (
          <View {...alwaysLight} style={styles.overdue}>
            <View style={styles.flex}>
              <Text variant="strong">{t.home.overdue(overdueCount)}</Text>
              <Text variant="small">{money(overdueCents)}</Text>
            </View>
            <Button
              small
              kind="secondary"
              label={t.home.seeOverdue}
              href={{ pathname: "/invoices", params: { status: "overdue" } }}
            />
          </View>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    gap: space.xl,
    justifyContent: "space-between",
    padding: space.xl,
    borderRadius: radius.lg,
    backgroundColor: color.panel,
  },
  quiet: { color: color.panelMuted },
  /** Side by side when there is room for both. */
  amounts: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.xl,
  },
  /** The amount is as large as the room it gets. */
  owed: { flexGrow: 1, flexBasis: 240 },
  overdue: {
    flexGrow: 1,
    flexBasis: 280,
    maxWidth: 420,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.sun,
  },
});
