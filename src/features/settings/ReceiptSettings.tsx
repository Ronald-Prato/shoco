import { Card } from "@/ui/Card";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { LIMITS } from "@shared/limits";
import { useCompany } from "@/features/company/CompanyContext";
import { useTextError } from "@/features/company/useTextError";
import { useI18n } from "@/i18n";
import { useMutation } from "@/lib/online";
import { Segmented } from "@/ui/Choice";
import { TextField } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { hearPrinter, printerIsHeard } from "@/features/receipts/printerSetting";
import { SaveBar } from "./SaveBar";
import { useSettingsForm } from "./useSettingsForm";

/** The part of the document settings that receipts use. The rest stays as it is. */
export function ReceiptSettings() {
  const { t } = useI18n();
  const s = t.settings;
  const { invoicing, nextInvoice } = useCompany();
  const textError = useTextError();
  const update = useMutation(api.companies.updateInvoicing);
  const { language, currency, footer = "" } = invoicing;
  const form = useSettingsForm({ language, currency, footer }, async ({ before, after }) => {
    const rest = { ...invoicing, nextInvoice };
    await update({ before: { ...rest, ...before }, after: { ...rest, ...after } });
  });
  const { value, set } = form;
  const footerError = textError(value.footer);
  return (
    <Card style={{ maxWidth: 720, gap: space.xl }}>
      <Text tone="muted">{s.receiptsText}</Text>
      <Segmented
        label={t.receipts.language}
        value={value.language}
        onChange={set("language")}
        options={[
          { value: "en", label: t.languages.en },
          { value: "nl", label: t.languages.nl },
          { value: "pap", label: t.languages.pap },
        ]}
        hint={s.documentLanguages}
      />
      <Segmented
        label={t.editor.currency}
        value={value.currency}
        onChange={set("currency")}
        options={[
          { value: "AWG", label: "AWG" },
          { value: "USD", label: "USD" },
        ]}
      />
      <TextField
        label={s.closing}
        hint={s.closingHint}
        value={value.footer}
        onChangeText={set("footer")}
        error={footerError}
        maxLength={LIMITS.footer}
      />
      <PrinterSound />
      <SaveBar
        form={form}
        names={{
          language: { label: t.receipts.language, options: t.languages },
          currency: t.editor.currency,
          footer: s.closing,
        }}
        blocked={footerError !== undefined}
      />
    </Card>
  );
}

/** It is saved on this device at once, unlike the rest of the settings. */
function PrinterSound() {
  const { t } = useI18n();
  const s = t.settings;
  const [heard, setHeard] = useState(printerIsHeard);
  return (
    <View style={{ gap: space.sm }}>
      <Segmented
        label={s.printerSound}
        value={heard ? "on" : "off"}
        onChange={(value) => {
          hearPrinter(value === "on");
          setHeard(value === "on");
        }}
        options={[
          { value: "on", label: s.printerSounds.on },
          { value: "off", label: s.printerSounds.off },
        ]}
      />
      <Text variant="small" tone="muted">
        {s.printerSoundHint}
      </Text>
    </View>
  );
}
