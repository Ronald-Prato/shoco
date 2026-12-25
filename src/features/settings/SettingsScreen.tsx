import { useLocalSearchParams, useRouter } from "expo-router";
import type { ComponentType } from "react";
import { useI18n } from "@/i18n";
import { FilterChips } from "@/ui/Choice";
import { Page } from "@/ui/Page";
import { AccountSettings } from "./AccountSettings";
import { BusinessSettings } from "./BusinessSettings";
import { DesignSettings } from "./DesignSettings";
import { InvoicingSettings } from "./InvoicingSettings";
import { TaxSettings } from "./TaxSettings";

const SECTIONS = {
  business: BusinessSettings,
  design: DesignSettings,
  invoicing: InvoicingSettings,
  taxes: TaxSettings,
  account: AccountSettings,
} satisfies Record<string, ComponentType>;
type SectionName = keyof typeof SECTIONS;
const NAMES = Object.keys(SECTIONS) as SectionName[];

export function SettingsScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const section = NAMES.find((name) => name === params.section) ?? "business";
  const Section = SECTIONS[section];
  return (
    <Page title={t.settings.title}>
      <FilterChips
        label={t.settings.title}
        value={section}
        onChange={(next) => router.setParams({ section: next })}
        options={NAMES.map((name) => ({ value: name, label: t.settings.sections[name] }))}
      />
      <Section />
    </Page>
  );
}
