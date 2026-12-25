import { useMutation } from "convex/react";
import { View } from "react-native";
import { api } from "@convex/_generated/api";
import { unprintableAnywhere } from "@shared/invoice/text";
import { formatNumber } from "@shared/invoice/totals";
import { LIMITS } from "@shared/limits";
import { RATE_SCALE } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { Segmented } from "@/ui/Choice";
import { TextField } from "@/ui/Field";
import { Column, Row, Section } from "@/ui/Section";
import { space } from "@/ui/theme";
import { SaveBar } from "./SaveBar";
import { useSettingsForm } from "./useSettingsForm";

const wholeNumber = (text: string, min: number, max: number): number | null => {
  const value = Number(text);
  return /^\d+$/.test(text.trim()) && value >= min && value <= max ? value : null;
};

export function InvoicingSettings() {
  const { t } = useI18n();
  const s = t.settings;
  const { invoicing, nextInvoice, lastInvoiceDate } = useCompany();
  const update = useMutation(api.companies.updateInvoicing);
  const form = useSettingsForm(
    {
      prefix: invoicing.prefix,
      creditPrefix: invoicing.creditPrefix,
      nextInvoice: String(nextInvoice),
      termsDays: String(invoicing.termsDays),
      currency: invoicing.currency,
      language: invoicing.language,
      paymentInstructions: invoicing.paymentInstructions ?? "",
      footer: invoicing.footer ?? "",
    },
    async ({ nextInvoice: next, termsDays, ...rest }) => {
      await update({
        nextInvoice: Number(next),
        invoicing: { ...rest, termsDays: Number(termsDays), usdRate: invoicing.usdRate },
      });
    },
  );
  const { value, set } = form;
  const locked = lastInvoiceDate !== null;
  const next = wholeNumber(value.nextInvoice, 1, 99_999_999);
  const terms = wholeNumber(value.termsDays, 0, 365);
  const samePrefix = value.prefix.trim() === value.creditPrefix.trim();
  const noCreditPrefix = value.creditPrefix.trim() === "";
  const oddPrefix = (text: string) => {
    const found = unprintableAnywhere(text);
    return found.length > 0 ? `${t.findings.unprintable}: ${found.join(" ")}` : undefined;
  };
  const prefixError = oddPrefix(value.prefix);
  const creditPrefixError = noCreditPrefix
    ? t.common.required
    : samePrefix
      ? s.samePrefix
      : oddPrefix(value.creditPrefix);
  return (
    <View style={{ maxWidth: 640, gap: space.xxl }}>
      <Section
        title={s.numbering}
        text={next === null ? undefined : s.nextPreview(formatNumber(value.prefix, next))}
      >
        <Row>
          <Column basis={150}>
            <TextField
              label={s.prefix}
              value={value.prefix}
              onChangeText={set("prefix")}
              error={prefixError}
              maxLength={LIMITS.prefix}
            />
          </Column>
          <Column basis={150}>
            <TextField
              label={s.nextNumber}
              value={value.nextInvoice}
              onChangeText={set("nextInvoice")}
              inputMode="numeric"
              editable={!locked}
              hint={locked ? s.nextNumberLocked : s.nextNumberHint}
              error={next === null ? t.editor.invalidNumber : undefined}
            />
          </Column>
          <Column basis={150}>
            <TextField
              label={s.creditPrefix}
              value={value.creditPrefix}
              onChangeText={set("creditPrefix")}
              maxLength={LIMITS.prefix}
              error={creditPrefixError}
            />
          </Column>
        </Row>
      </Section>
      <Section title={s.defaults} text={s.defaultsText}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xl }}>
          <Segmented
            label={t.editor.language}
            value={value.language}
            onChange={set("language")}
            options={[
              { value: "en", label: t.languages.en },
              { value: "nl", label: t.languages.nl },
              { value: "pap", label: t.languages.pap },
            ]}
          />
          <Segmented
            label={t.editor.currency}
            value={value.currency}
            onChange={set("currency")}
            options={[
              { value: "AWG", label: "AWG" },
              { value: "USD", label: `USD (${invoicing.usdRate / RATE_SCALE})` },
            ]}
          />
        </View>
        <View style={{ maxWidth: 160 }}>
          <TextField
            label={s.terms}
            value={value.termsDays}
            onChangeText={set("termsDays")}
            inputMode="numeric"
            error={terms === null ? t.editor.invalidNumber : undefined}
          />
        </View>
        <TextField
          label={t.editor.paymentInstructions}
          placeholder={s.paymentPlaceholder}
          value={value.paymentInstructions}
          onChangeText={set("paymentInstructions")}
          multiline
          maxLength={LIMITS.text}
        />
        <TextField
          label={s.footer}
          hint={s.footerHint}
          value={value.footer}
          onChangeText={set("footer")}
          maxLength={LIMITS.footer}
        />
      </Section>
      <SaveBar
        form={form}
        blocked={next === null || terms === null || Boolean(prefixError ?? creditPrefixError)}
      />
    </View>
  );
}
