import { useLocalSearchParams } from "expo-router";
import type { ComponentType } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { useI18n } from "@/i18n";
import { SectionLinks } from "@/ui/Choice";
import { Rise } from "@/ui/motion";
import { Page } from "@/ui/Page";
import { space } from "@/ui/theme";
import { AccountSettings } from "./AccountSettings";
import { BusinessSettings } from "./BusinessSettings";
import { DesignSettings } from "./DesignSettings";
import { InvoicingSettings } from "./InvoicingSettings";
import { ReceiptSettings } from "./ReceiptSettings";
import { TaxSettings } from "./TaxSettings";
import { ThemeSwitch } from "./ThemeSwitch";

const SECTIONS = {
  business: BusinessSettings,
  receipts: ReceiptSettings,
  design: DesignSettings,
  invoicing: InvoicingSettings,
  taxes: TaxSettings,
  account: AccountSettings,
} satisfies Record<string, ComponentType>;
type SectionName = keyof typeof SECTIONS;
const NAMES = Object.keys(SECTIONS) as SectionName[];
/** The one of the taxes goes with their page, which is put away for now. */
const LISTED: readonly SectionName[] = ["business", "receipts", "invoicing", "design", "account"];

export function SettingsScreen() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ section?: string }>();
  const section = NAMES.find((name) => name === params.section) ?? "business";
  const Section = SECTIONS[section];
  return (
    <Page title={t.settings.title}>
      <View style={styles.top}>
        <SectionLinks
          label={t.settings.title}
          sections={LISTED.map((name) => ({
            label: t.settings.sections[name],
            href: { pathname: "/settings", params: { section: name } },
            current: name === section,
          }))}
        />
        <ThemeSwitch />
      </View>
      <Rise key={section}>
        <Section />
      </Rise>
    </Page>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    // The sections take two lines on a phone, and the switch stays on the first one.
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: space.md,
  },
});
