import { type ReactNode, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { Id } from "@convex/_generated/dataModel";
import { addDays } from "@shared/dates";
import type { Finding, FindingCode } from "@shared/invoice/compliance";
import type { ClientSnapshot, Currency, InvoiceDocument } from "@shared/invoice/model";
import { type FontFamily, unprintable } from "@shared/invoice/text";
import { LIMITS } from "@shared/limits";
import { formatMoney, formatQuantity, parseMoney } from "@shared/money";
import { ClientDialog } from "@/features/clients/ClientDialog";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Checkbox, Segmented } from "@/ui/Choice";
import { DateField } from "@/ui/DateField";
import { Notice } from "@/ui/Feedback";
import { TextField } from "@/ui/Field";
import { Icon } from "@/ui/Icon";
import { Column, Row, Section } from "@/ui/Section";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { convertPrices, type EditorForm, isInvalid, parseRate } from "./form";
import { LinesEditor } from "./LinesEditor";
import { ClientPicker } from "./Pickers";

type Props = {
  form: EditorForm;
  /** Takes a function, so an answer that arrives late never undoes newer typing. */
  onChange: (update: (form: EditorForm) => EditorForm) => void;
  document: InvoiceDocument;
  /** The chosen client, or the one on the invoice that a credit note corrects. */
  client: ClientSnapshot | null;
  /** Empty until the first attempt to issue. */
  findings: readonly Finding[];
  isCredit: boolean;
  creditableCents: number | null;
  /** Of the form, in pixels. */
  width: number;
};

const DUE_IN_DAYS = [0, 7, 14, 30];

export function EditorFields({
  form,
  onChange,
  document,
  client,
  findings,
  isCredit,
  creditableCents,
  width,
}: Props) {
  const { t, locale } = useI18n();
  const e = t.editor;
  const { tax, invoicing } = useCompany();
  const usdRate = parseRate(form.rate) ?? invoicing.usdRate;
  const { totals, currency } = document;
  const [offerExempt, setOfferExempt] = useState(false);
  // A saved item may bring its own exemption.
  const showExempt = offerExempt || form.lines.some((line) => line.exempt);
  const set = <Key extends keyof EditorForm>(key: Key) => {
    return (value: EditorForm[Key]) => onChange((before) => ({ ...before, [key]: value }));
  };
  const toggleExempt = (shown: boolean) => {
    setOfferExempt(shown);
    if (!shown) {
      onChange((before) => ({
        ...before,
        lines: before.lines.map((line) => ({ ...line, exempt: false })),
      }));
    }
  };
  const errorFor = (...codes: FindingCode[]) => {
    const found = findings.find(({ code }) => codes.includes(code));
    return found ? t.findings[found.code] : undefined;
  };
  const textError = useTextError(document.branding.font);
  // Moving the invoice date keeps the days the customer has to pay.
  const setIssueDate = (issueDate: string) => {
    const days = form.dueDate && form.issueDate ? daysBetween(form.issueDate, form.dueDate) : null;
    onChange((before) => ({
      ...before,
      issueDate,
      dueDate: days !== null && issueDate ? addDays(issueDate, days) : before.dueDate,
    }));
  };
  return (
    <>
      <ClientField
        client={client}
        clientId={isCredit ? undefined : form.clientId}
        error={errorFor("clientName", "clientAddress")}
        onPick={set("clientId")}
      />
      <View style={styles.group}>
        <Row>
          <Column basis={150}>
            <DateField
              label={isCredit ? e.creditDate : e.issueDate}
              value={form.issueDate}
              onChange={setIssueDate}
              error={errorFor("issueDate", "futureIssueDate", "creditBeforeInvoice")}
            />
          </Column>
          <Column basis={150}>
            <DateField
              label={e.supplyDate}
              value={form.supplyDate}
              onChange={set("supplyDate")}
              error={errorFor("supplyDate")}
              hint={e.supplyHint}
            />
          </Column>
          {isCredit ? null : (
            <Column basis={150}>
              <DateField
                label={e.dueDate}
                value={form.dueDate}
                min={form.issueDate}
                onChange={set("dueDate")}
                error={errorFor("dueBeforeIssue")}
              />
            </Column>
          )}
        </Row>
        {isCredit || !form.issueDate ? null : (
          <View role="group" aria-label={e.termsLabel} style={styles.chips}>
            {DUE_IN_DAYS.map((days) => {
              const date = addDays(form.issueDate, days);
              const selected = date === form.dueDate;
              return (
                <Pressable
                  key={days}
                  role="button"
                  aria-pressed={selected}
                  onPress={() => set("dueDate")(date)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text variant="label" tone={selected ? "sea" : "muted"}>
                    {days === 0 ? e.sameDay : e.days(days)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
      {isCredit ? (
        <TextField
          label={e.reason}
          hint={e.reasonHint}
          value={form.creditReason}
          onChangeText={set("creditReason")}
          error={errorFor("creditReason") ?? textError(form.creditReason)}
          maxLength={LIMITS.creditReason}
        />
      ) : null}
      <Section
        title={isCredit ? e.creditItems : e.items}
        text={
          creditableCents !== null
            ? e.creditHint(formatMoney(creditableCents, currency, locale))
            : tax.regime === "standard"
              ? e.priceHint
              : undefined
        }
      >
        <LinesEditor
          lines={form.lines}
          onChange={set("lines")}
          findings={findings}
          showExempt={showExempt}
          currency={currency}
          usdRate={usdRate}
          width={width}
        />
        <View style={styles.totals}>
          <DiscountField value={form.discount} onChange={set("discount")} />
          <View style={styles.sums}>
            {totals.discountCents > 0 ? (
              <>
                <Sum
                  label={e.subtotal}
                  value={formatMoney(totals.subtotalCents, currency, locale)}
                />
                <Sum
                  label={e.discount.replace(" (%)", "")}
                  value={formatMoney(-totals.discountCents, currency, locale)}
                />
              </>
            ) : null}
            <Sum strong label={e.total} value={formatMoney(totals.totalCents, currency, locale)} />
          </View>
        </View>
      </Section>
      <MoreOptions
        form={form}
        onChange={onChange}
        isCredit={isCredit}
        font={document.branding.font}
        usdRate={usdRate}
        exemption={
          tax.regime === "standard" ? (
            <Checkbox label={e.someExempt} checked={showExempt} onChange={toggleExempt} />
          ) : null
        }
      />
    </>
  );
}

/** Says which characters of a text the PDF cannot print. */
function useTextError(font: FontFamily) {
  const { t } = useI18n();
  return (text: string) => {
    const found = unprintable(text, font);
    return found.length > 0 ? `${t.findings.unprintable}: ${found.join(" ")}` : undefined;
  };
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

function ClientField({
  client,
  clientId,
  error,
  onPick,
}: {
  client: ClientSnapshot | null;
  /** Absent when the client is not to be changed. */
  clientId: Id<"clients"> | undefined;
  error: string | undefined;
  onPick: (id: Id<"clients">) => void;
}) {
  const { t } = useI18n();
  const e = t.editor;
  const [dialog, setDialog] = useState<"pick" | "edit" | null>(null);
  return (
    <View style={styles.field}>
      <Text variant="label">{e.client}</Text>
      {client ? (
        <View style={[styles.client, error && styles.clientError]}>
          <View style={styles.flex}>
            <Text variant="strong">{client.name}</Text>
            <Text variant="small" tone="muted">
              {client.address}
            </Text>
          </View>
          {clientId ? (
            <>
              <Button small kind="ghost" label={t.common.edit} onPress={() => setDialog("edit")} />
              <Button small kind="ghost" label={e.changeClient} onPress={() => setDialog("pick")} />
            </>
          ) : null}
        </View>
      ) : (
        <Pressable
          role="button"
          onPress={() => setDialog("pick")}
          style={[styles.client, styles.choose, error && styles.clientError]}
        >
          <Icon name="users" tint={color.sea} />
          <Text variant="strong" tone="sea">
            {e.chooseClient}
          </Text>
        </Pressable>
      )}
      {error ? (
        <Text variant="small" tone="danger" live>
          {error}
        </Text>
      ) : null}
      {dialog === "pick" ? <ClientPicker onPick={onPick} onClose={() => setDialog(null)} /> : null}
      {dialog === "edit" && client && clientId ? (
        <ClientDialog id={clientId} client={client} onClose={() => setDialog(null)} />
      ) : null}
    </View>
  );
}

function DiscountField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(value !== "");
  if (!open) {
    return (
      <Button
        small
        kind="ghost"
        icon="percent"
        label={t.editor.addDiscount}
        onPress={() => setOpen(true)}
      />
    );
  }
  return (
    <View style={styles.discount}>
      <TextField
        label={t.editor.discount}
        value={value}
        onChangeText={onChange}
        inputMode="decimal"
        placeholder="0"
        error={isInvalid.discount(value) ? t.editor.invalidNumber : undefined}
        autoFocus={value === ""}
      />
    </View>
  );
}

function Sum({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.sum}>
      <Text variant={strong ? "heading" : "body"} tone={strong ? "ink" : "muted"}>
        {label}
      </Text>
      <Text variant={strong ? "heading" : "body"} align="right">
        {value}
      </Text>
    </View>
  );
}

function MoreOptions({
  form,
  onChange,
  isCredit,
  font,
  usdRate,
  exemption,
}: {
  form: EditorForm;
  /** Takes a function, so an answer that arrives late never undoes newer typing. */
  onChange: (update: (form: EditorForm) => EditorForm) => void;
  isCredit: boolean;
  font: FontFamily;
  /** Florins per dollar. */
  usdRate: number;
  exemption: ReactNode;
}) {
  const { t, locale } = useI18n();
  const e = t.editor;
  const latePrepayment = form.prepaidDate > form.issueDate;
  const [opened, setOpen] = useState(false);
  const open = opened || latePrepayment;
  /** The currency that the prices were typed in, once the document has another. */
  const [typedIn, setTypedIn] = useState<Currency | null>(null);
  const setCurrency = (currency: Currency) => {
    const priced = form.lines.some((line) => parseMoney(line.price));
    if (priced && currency !== form.currency) {
      setTypedIn(typedIn === null ? form.currency : null);
    }
    set("currency")(currency);
  };
  const textError = useTextError(font);
  const set = <Key extends keyof EditorForm>(key: Key) => {
    return (value: EditorForm[Key]) => onChange((before) => ({ ...before, [key]: value }));
  };
  return (
    <View style={styles.more}>
      <Pressable
        role="button"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={styles.moreHead}
      >
        <View style={styles.flex}>
          <Text variant="heading">{open ? e.fewerOptions : e.moreOptions}</Text>
          {open ? null : <Text tone="muted">{e.moreOptionsText}</Text>}
        </View>
        <View style={open ? styles.flipped : undefined}>
          <Icon name="chevron-down" tint={color.muted} />
        </View>
      </Pressable>
      {open ? (
        <>
          <View style={styles.choices}>
            <Segmented
              label={e.language}
              value={form.language}
              onChange={set("language")}
              options={[
                { value: "en", label: t.languages.en },
                { value: "nl", label: t.languages.nl },
                { value: "pap", label: t.languages.pap },
              ]}
            />
            {isCredit ? null : (
              <Segmented
                label={e.currency}
                value={form.currency}
                onChange={setCurrency}
                options={[
                  { value: "AWG", label: "AWG" },
                  { value: "USD", label: "USD" },
                ]}
              />
            )}
          </View>
          {typedIn ? (
            <Notice>
              <Text>{e.pricesKept(form.currency)}</Text>
              <Button
                small
                kind="secondary"
                label={e.convertPrices(form.currency, formatQuantity(usdRate / 10, locale))}
                onPress={() => {
                  onChange((before) => convertPrices(before, typedIn, usdRate));
                  setTypedIn(null);
                }}
              />
            </Notice>
          ) : null}
          <Row>
            {form.currency === "USD" && !isCredit ? (
              <Column>
                <TextField
                  label={e.rate}
                  hint={e.rateHint}
                  value={form.rate}
                  onChangeText={set("rate")}
                  inputMode="decimal"
                  error={isInvalid.rate(form.rate) ? e.invalidNumber : undefined}
                />
              </Column>
            ) : null}
            <Column>
              <TextField
                label={e.reference}
                hint={e.referenceHint}
                value={form.reference}
                onChangeText={set("reference")}
                error={textError(form.reference)}
                maxLength={LIMITS.reference}
              />
            </Column>
            {isCredit ? null : (
              <Column>
                <DateField
                  label={e.prepaidDate}
                  hint={e.prepaidHint}
                  value={form.prepaidDate}
                  max={form.issueDate}
                  onChange={set("prepaidDate")}
                  error={latePrepayment ? t.findings.prepaidAfterIssue : undefined}
                />
              </Column>
            )}
          </Row>
          {isCredit ? null : (
            <TextField
              label={e.paymentInstructions}
              placeholder={t.settings.paymentPlaceholder}
              value={form.paymentInstructions}
              onChangeText={set("paymentInstructions")}
              error={textError(form.paymentInstructions)}
              multiline
              maxLength={LIMITS.text}
            />
          )}
          <TextField
            label={e.notes}
            value={form.notes}
            onChangeText={set("notes")}
            error={textError(form.notes)}
            multiline
            maxLength={LIMITS.text}
          />
          {exemption}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  group: { gap: space.md },
  field: { gap: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: space.md + 2,
    borderRadius: radius.pill,
    backgroundColor: color.canvas,
  },
  chipSelected: { backgroundColor: color.seaSoft },
  client: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.outline,
  },
  choose: { gap: space.md, borderStyle: "dashed" },
  clientError: { borderColor: color.danger },
  totals: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: space.lg,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  discount: { width: 160 },
  sums: { flexGrow: 1, maxWidth: 300, minWidth: 220, marginLeft: "auto", gap: 6 },
  sum: { flexDirection: "row", justifyContent: "space-between", gap: space.lg },
  more: { gap: space.lg, paddingTop: space.lg, borderTopWidth: 1, borderTopColor: color.line },
  moreHead: { flexDirection: "row", alignItems: "center", minHeight: 44 },
  flipped: { transform: [{ rotate: "180deg" }] },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: space.xl },
});
