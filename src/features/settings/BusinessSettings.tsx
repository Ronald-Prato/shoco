import { useMutation } from "convex/react";
import { View } from "react-native";
import { api } from "@convex/_generated/api";
import { useCompany } from "@/features/company/CompanyContext";
import { EMPTY_ISSUER, issuerComplete, IssuerForm } from "@/features/company/IssuerForm";
import { useI18n } from "@/i18n";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { SaveBar } from "./SaveBar";
import { useSettingsForm } from "./useSettingsForm";

export function BusinessSettings() {
  const { t } = useI18n();
  const { issuer } = useCompany();
  const update = useMutation(api.companies.updateIssuer);
  const form = useSettingsForm({ ...EMPTY_ISSUER, ...issuer }, (next) => update({ issuer: next }));
  return (
    <View style={{ maxWidth: 640, gap: space.xl }}>
      <Text tone="muted">{t.settings.businessText}</Text>
      <IssuerForm value={form.value} onChange={form.setValue} showErrors={form.changed} />
      <SaveBar
        changed={form.changed}
        saving={form.saving}
        onSave={form.submit}
        blocked={!issuerComplete(form.value)}
      />
    </View>
  );
}
