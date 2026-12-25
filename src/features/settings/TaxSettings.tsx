import { useMutation } from "convex/react";
import { View } from "react-native";
import { api } from "@convex/_generated/api";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { Segmented } from "@/ui/Choice";
import { Notice } from "@/ui/Feedback";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { SaveBar } from "./SaveBar";
import { useSettingsForm } from "./useSettingsForm";

export function TaxSettings() {
  const { t } = useI18n();
  const s = t.settings;
  const { tax } = useCompany();
  const update = useMutation(api.companies.updateTax);
  const form = useSettingsForm(tax, (next) => update({ tax: next }));
  return (
    <View style={{ maxWidth: 640, gap: space.xl }}>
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
      {form.changed ? <Notice>{s.taxChangeNote}</Notice> : null}
      <SaveBar changed={form.changed} saving={form.saving} onSave={form.submit} />
    </View>
  );
}
