import type { FunctionReturnType } from "convex/server";
import type { ReactNode } from "react";
import type { api } from "@convex/_generated/api";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Headline } from "@/ui/Headline";
import { StyleSheet, View } from "@/ui/primitives";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";

type Overview = FunctionReturnType<typeof api.reports.overview>;
type Props = {
  overview: Pick<Overview, "outstandingCents" | "openCount" | "overdueCents" | "overdueCount">;
  /** Under the amounts. */
  children?: ReactNode;
};

/** On the night of a page: what customers have to pay, and how much of it is late. */
export function Owed({ overview, children }: Props) {
  const { t, locale } = useI18n();
  const money = (cents: number) => formatMoney(cents, "AWG", locale);
  const { outstandingCents, openCount, overdueCents, overdueCount } = overview;
  return (
    <View style={styles.all}>
      <View style={styles.amounts}>
        <View style={styles.owed}>
          <Text tone="muted">{t.home.outstanding}</Text>
          <Headline>{money(outstandingCents)}</Headline>
          <Text tone="muted">
            {openCount > 0 ? t.home.openInvoices(openCount) : t.home.nothingOpen}
          </Text>
        </View>
        {overdueCount > 0 ? (
          <View style={styles.overdue}>
            <View style={styles.flex}>
              <Text variant="strong" tone="danger">
                {t.home.overdue(overdueCount)}
              </Text>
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
  all: { gap: space.lg },
  /** Side by side when there is room for both. */
  amounts: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.lg,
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
    paddingLeft: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.dangerSoft,
  },
});
