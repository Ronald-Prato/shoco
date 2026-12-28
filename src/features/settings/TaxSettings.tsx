import { Card } from "@/ui/Card";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { useMutation } from "@/lib/online";
import { Segmented } from "@/ui/Choice";
import { Notice } from "@/ui/Feedback";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { SaveBar } from "./SaveBar";
import { useSettingsForm } from "./useSettingsForm";

type From = "now" | "always";

export function TaxSettings() {
  const { t } = useI18n();
  const s = t.settings;
  const { tax, lastInvoiceDate } = useCompany();
  const update = useMutation(api.companies.updateTax);
  // Before the first invoice there are no past months to keep.
  const from: From = lastInvoiceDate ? "now" : "always";
  const form = useSettingsForm({ ...tax, from }, async ({ before, after }) => {
    const settings = ({ regime, basis }: typeof before) => ({ regime, basis });
    await update({ before: settings(before), after: settings(after), from: after.from });
  });
  return (
    <Card style={{ maxWidth: 720, gap: space.xl }}>
      <View style={{ gap: space.sm }}>
        <Segmented
          label={s.regime}
          value={form.value.regime}
          onChange={form.set("regime")}
          options={[
            { value: "standard", label: s.regimes.standard },
            { value: "small", label: s.regimes.small },
          ]}
        />
        <Text variant="small" tone="muted">
          {s.regimeHint}
        </Text>
      </View>
      <View style={{ gap: space.sm }}>
        <Segmented
          label={s.basis}
          value={form.value.basis}
          onChange={form.set("basis")}
          options={[
            { value: "cash", label: s.bases.cash },
            { value: "invoice", label: s.bases.invoice },
          ]}
        />
        <Text variant="small" tone="muted">
          {s.basisHint}
        </Text>
      </View>
      {form.changed && lastInvoiceDate ? (
        <Notice>
          <Segmented
            label={s.taxFrom}
            value={form.value.from}
            onChange={form.set("from")}
            options={[
              { value: "now", label: s.taxFromNow },
              { value: "always", label: s.taxFromAlways },
            ]}
          />
          <Text variant="small">
            {form.value.from === "now" ? s.taxFromNowText : s.taxFromAlwaysText}
          </Text>
        </Notice>
      ) : null}
      <SaveBar
        form={form}
        names={{
          regime: { label: s.regime, options: s.regimes },
          basis: { label: s.basis, options: s.bases },
          from: { label: s.taxFrom },
        }}
      />
    </Card>
  );
}
