import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatNumber, isPrefix } from "@shared/invoice/totals";
import { LIMITS } from "@shared/limits";
import { parseRate, RATE_SCALE, tidy, toInput } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useTextError } from "@/features/company/useTextError";
import { useI18n } from "@/i18n";
import { useMutation } from "@/lib/online";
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
  const { t, locale } = useI18n();
  const s = t.settings;
  const { invoicing, nextInvoice, lastInvoiceDate } = useCompany();
  const textError = useTextError();
  const update = useMutation(api.companies.updateInvoicing);
  const form = useSettingsForm(
    {
      prefix: invoicing.prefix,
      creditPrefix: invoicing.creditPrefix,
      nextInvoice: String(nextInvoice),
      termsDays: String(invoicing.termsDays),
      currency: invoicing.currency,
      usdRate: toInput(invoicing.usdRate, RATE_SCALE, locale),
      language: invoicing.language,
      paymentInstructions: invoicing.paymentInstructions ?? "",
      footer: invoicing.footer ?? "",
    },
    async ({ before, after }) => {
      const settings = ({ nextInvoice: next, termsDays, usdRate, ...rest }: typeof before) => ({
        ...rest,
        nextInvoice: Number(next),
        termsDays: Number(termsDays),
        usdRate: parseRate(usdRate) ?? invoicing.usdRate,
      });
      await update({ before: settings(before), after: settings(after) });
    },
  );
  const { value, set } = form;
  const locked = lastInvoiceDate !== null;
  const next = wholeNumber(value.nextInvoice, 1, 99_999_999);
  const terms = wholeNumber(value.termsDays, 0, 365);
  const badRate = parseRate(value.usdRate) === null;
  const paymentError = textError(value.paymentInstructions);
  const footerError = textError(value.footer);
  const samePrefix = value.prefix.trim().toLowerCase() === value.creditPrefix.trim().toLowerCase();
  const noCreditPrefix = value.creditPrefix.trim() === "";
  const oddPrefix = (text: string) => (isPrefix(text.trim()) ? undefined : s.prefixCharacters);
  const prefixError = oddPrefix(value.prefix);
  const creditPrefixError = noCreditPrefix
    ? t.common.required
    : samePrefix
      ? s.samePrefix
      : oddPrefix(value.creditPrefix);
  return (
    <View style={{ maxWidth: 720, gap: space.lg }}>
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
        </View>
        <Row>
          <Column basis={150}>
            <TextField
              label={s.terms}
              value={value.termsDays}
              onChangeText={set("termsDays")}
              inputMode="numeric"
              error={terms === null ? t.editor.invalidNumber : undefined}
            />
          </Column>
          <Column basis={320}>
            <TextField
              label={t.editor.rate}
              hint={s.rateHint}
              value={value.usdRate}
              onBlur={() =>
                form.setValue((typed) => ({
                  ...typed,
                  usdRate: tidy(typed.usdRate, parseRate, (rate) =>
                    toInput(rate, RATE_SCALE, locale),
                  ),
                }))
              }
              onChangeText={set("usdRate")}
              inputMode="decimal"
              error={badRate ? t.editor.invalidRate : undefined}
            />
          </Column>
        </Row>
        <TextField
          label={t.editor.paymentInstructions}
          placeholder={s.paymentPlaceholder}
          value={value.paymentInstructions}
          onChangeText={set("paymentInstructions")}
          error={paymentError}
          multiline
          maxLength={LIMITS.text}
        />
        <TextField
          label={s.footer}
          hint={s.footerHint}
          value={value.footer}
          onChangeText={set("footer")}
          error={footerError}
          maxLength={LIMITS.footer}
        />
      </Section>
      <SaveBar
        form={form}
        names={{
          prefix: s.prefix,
          creditPrefix: s.creditPrefix,
          nextInvoice: s.nextNumber,
          termsDays: s.terms,
          currency: t.editor.currency,
          usdRate: t.editor.rate,
          language: { label: t.editor.language, options: t.languages },
          paymentInstructions: t.editor.paymentInstructions,
          footer: s.footer,
        }}
        blocked={
          next === null ||
          terms === null ||
          badRate ||
          Boolean(prefixError ?? creditPrefixError ?? paymentError ?? footerError)
        }
      />
    </View>
  );
}
