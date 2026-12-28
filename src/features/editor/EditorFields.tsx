import { type ReactNode, useState } from "react";
import { Pressable, StyleSheet, View } from "@/ui/primitives";
import type { Id } from "@convex/_generated/dataModel";
import { addDays, isIsoDate } from "@shared/dates";
import type { ClientSnapshot, Currency, InvoiceDocument } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { formatMoney, parseMoney } from "@shared/money";
import { ClientDialog } from "@/features/clients/ClientDialog";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Checkbox, Segmented } from "@/ui/Choice";
import { DateField } from "@/ui/DateField";
import { UNFINISHED_DATE } from "@/ui/DateField.types";
import { TextField } from "@/ui/Field";
import { Notice } from "@/ui/Feedback";
import { Icon } from "@/ui/Icon";
import { Column, Row, Section } from "@/ui/Section";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { CurrencyDialog } from "./CurrencyDialog";
import { type EditorForm, tidyDiscount } from "./form";
import { LinesEditor } from "./LinesEditor";
import { ClientPicker } from "./Pickers";
import { controlId, type Problem, type ProblemField } from "./problems";

type Props = {
  form: EditorForm;
  /** Takes a function, so an answer that arrives late never undoes newer typing. */
  onChange: (update: (form: EditorForm) => EditorForm) => void;
  document: InvoiceDocument;
  /** The chosen client, or the one on the invoice that a credit note corrects. */
  client: ClientSnapshot | null;
  onPickClient: (id: Id<"clients">, client: ClientSnapshot) => void;
  /** To show next to the fields. */
  problems: readonly Problem[];
  /** About the dates. They do not stop the document from being issued. */
  warnings: readonly string[];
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
  onPickClient,
  problems,
  warnings,
  isCredit,
  creditableCents,
  width,
}: Props) {
  const { t, locale } = useI18n();
  const e = t.editor;
  const { tax } = useCompany();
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
  const at = (field: ProblemField) => ({
    id: controlId(field),
    error: problems.find((problem) => problem.field === field)?.text,
  });
  const issueDate = form.issueDate === UNFINISHED_DATE ? form.lastIssueDate : form.issueDate;
  // Moving the invoice date keeps the days the customer has to pay.
  const setIssueDate = (issueDate: string) =>
    onChange((before) => {
      if (!isIsoDate(issueDate)) return { ...before, issueDate };
      const { lastIssueDate, dueDate } = before;
      const moves = isIsoDate(lastIssueDate) && isIsoDate(dueDate);
      return {
        ...before,
        issueDate,
        lastIssueDate: issueDate,
        dueDate: moves ? addDays(issueDate, daysBetween(lastIssueDate, dueDate)) : dueDate,
      };
    });
  return (
    <>
      <Card>
        <ClientField
          client={client}
          clientId={isCredit ? undefined : form.clientId}
          {...at("client")}
          onPick={onPickClient}
        />
        <View style={styles.group}>
          <Row>
            <Column basis={150}>
              <DateField
                label={isCredit ? e.creditDate : e.issueDate}
                value={form.issueDate}
                onChange={setIssueDate}
                {...at("issueDate")}
              />
            </Column>
            <Column basis={150}>
              <DateField
                label={e.supplyDate}
                value={form.supplyDate}
                onChange={set("supplyDate")}
                {...at("supplyDate")}
                hint={e.supplyHint}
              />
            </Column>
            {isCredit ? null : (
              <Column basis={150}>
                <DateField
                  label={e.dueDate}
                  value={form.dueDate}
                  min={issueDate}
                  onChange={set("dueDate")}
                  {...at("dueDate")}
                />
              </Column>
            )}
          </Row>
          {isCredit || !isIsoDate(issueDate) ? null : (
            <View role="group" aria-label={e.termsLabel} style={styles.chips}>
              {DUE_IN_DAYS.map((days) => {
                const date = addDays(issueDate, days);
                const selected = date === form.dueDate;
                return (
                  <Pressable
                    key={days}
                    role="button"
                    aria-pressed={selected}
                    onPress={() => set("dueDate")(date)}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text variant="label" tone={selected ? "accent" : "muted"}>
                      {days === 0 ? e.sameDay : e.days(days)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {warnings.map((warning) => (
            <Notice key={warning} tone="warning">
              {warning}
            </Notice>
          ))}
          {isCredit ? null : (
            <Checkbox
              label={e.prepaid}
              checked={form.prepaidDate !== null}
              onChange={(prepaid) => set("prepaidDate")(prepaid ? "" : null)}
            />
          )}
          {form.prepaidDate !== null ? (
            <View style={styles.prepaid}>
              <DateField
                label={e.prepaidDate}
                hint={e.prepaidHint}
                value={form.prepaidDate}
                max={issueDate || undefined}
                onChange={set("prepaidDate")}
                {...at("prepaidDate")}
              />
            </View>
          ) : null}
        </View>
        {isCredit ? (
          <TextField
            label={e.reason}
            hint={e.reasonHint}
            value={form.creditReason}
            onChangeText={set("creditReason")}
            {...at("creditReason")}
            maxLength={LIMITS.creditReason}
          />
        ) : null}
      </Card>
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
          locale={form.locale}
          onChange={(update) => onChange((before) => ({ ...before, lines: update(before.lines) }))}
          problems={problems}
          showExempt={showExempt}
          currency={currency}
          width={width}
        />
        <View style={styles.totals}>
          <DiscountField
            {...at("discount")}
            value={form.discount}
            onChange={set("discount")}
            onBlur={() =>
              onChange((before) => ({
                ...before,
                discount: tidyDiscount(before.discount, before.locale),
              }))
            }
          />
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
        at={at}
        exemption={
          tax.regime === "standard" ? (
            <Checkbox label={e.someExempt} checked={showExempt} onChange={toggleExempt} />
          ) : null
        }
      />
    </>
  );
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

function ClientField({
  id,
  client,
  clientId,
  error,
  onPick,
}: {
  /** Of the button to correct it. */
  id: string;
  client: ClientSnapshot | null;
  /** Absent when the client is not to be changed. */
  clientId: Id<"clients"> | undefined;
  error: string | undefined;
  onPick: (id: Id<"clients">, client: ClientSnapshot) => void;
}) {
  const { t } = useI18n();
  const e = t.editor;
  const [dialog, setDialog] = useState<"pick" | "edit" | null>(null);
  return (
    <View style={styles.field}>
      <Text variant="label">{e.client}</Text>
      {clientId && !client ? (
        // On its way. The rest of the form does not move when it arrives.
        <View style={styles.client} aria-busy>
          <Text>{"\n"}</Text>
        </View>
      ) : client ? (
        <View style={[styles.client, error && styles.clientError]}>
          <View style={styles.flex}>
            <Text variant="strong">{client.name}</Text>
            <Text variant="small" tone="muted">
              {client.address}
            </Text>
          </View>
          {clientId ? (
            <>
              <Button
                id={id}
                small
                kind="ghost"
                label={t.common.edit}
                onPress={() => setDialog("edit")}
              />
              <Button small kind="ghost" label={e.changeClient} onPress={() => setDialog("pick")} />
            </>
          ) : null}
        </View>
      ) : (
        <Pressable
          id={id}
          role="button"
          onPress={() => setDialog("pick")}
          style={[styles.client, styles.choose, error && styles.clientError]}
        >
          <Icon name="users" tint={color.accent} />
          <Text variant="strong" tone="accent">
            {e.chooseClient}
          </Text>
        </Pressable>
      )}
      {error ? (
        <Text variant="small" tone="danger" live>
          {error}
        </Text>
      ) : null}
      {dialog === "pick" ? (
        <ClientPicker forInvoice onPick={onPick} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "edit" && client && clientId ? (
        <ClientDialog forInvoice id={clientId} client={client} onClose={() => setDialog(null)} />
      ) : null}
    </View>
  );
}

function DiscountField({
  id,
  error,
  value,
  onChange,
  onBlur,
}: {
  id: string;
  error: string | undefined;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(value !== "");
  if (!open) {
    return (
      <Button
        small
        kind="secondary"
        icon="percent"
        label={t.editor.addDiscount}
        onPress={() => setOpen(true)}
      />
    );
  }
  return (
    <View style={styles.discount}>
      <TextField
        id={id}
        label={t.editor.discount}
        value={value}
        onChangeText={onChange}
        onBlur={onBlur}
        inputMode="decimal"
        placeholder="0"
        error={error}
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

const FOLDED = ["reference", "paymentInstructions", "notes"] as const;

function MoreOptions({
  form,
  onChange,
  isCredit,
  at,
  exemption,
}: {
  form: EditorForm;
  /** Takes a function, so an answer that arrives late never undoes newer typing. */
  onChange: (update: (form: EditorForm) => EditorForm) => void;
  isCredit: boolean;
  /** The id and the error of a field. */
  at: (field: ProblemField) => { id: string; error: string | undefined };
  exemption: ReactNode;
}) {
  const { t } = useI18n();
  const e = t.editor;
  const [open, setOpen] = useState(false);
  // Nothing to correct is hidden, and correcting it does not close them.
  if (!open && FOLDED.some((field) => at(field).error)) setOpen(true);
  const [changingTo, setChangingTo] = useState<Currency | null>(null);
  const setCurrency = (currency: Currency) => {
    if (currency === form.currency) return;
    if (form.lines.some((line) => parseMoney(line.price))) setChangingTo(currency);
    else set("currency")(currency);
  };
  const set = <Key extends keyof EditorForm>(key: Key) => {
    return (value: EditorForm[Key]) => onChange((before) => ({ ...before, [key]: value }));
  };
  return (
    <Card>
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
          {changingTo ? (
            <CurrencyDialog
              to={changingTo}
              onChange={onChange}
              onClose={() => setChangingTo(null)}
            />
          ) : null}
          <TextField
            label={e.reference}
            hint={e.referenceHint}
            value={form.reference}
            onChangeText={set("reference")}
            {...at("reference")}
            maxLength={LIMITS.reference}
          />
          {isCredit ? null : (
            <TextField
              label={e.paymentInstructions}
              placeholder={t.settings.paymentPlaceholder}
              value={form.paymentInstructions}
              onChangeText={set("paymentInstructions")}
              {...at("paymentInstructions")}
              multiline
              maxLength={LIMITS.text}
            />
          )}
          <TextField
            label={e.notes}
            value={form.notes}
            onChangeText={set("notes")}
            {...at("notes")}
            multiline
            maxLength={LIMITS.text}
          />
          {exemption}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  group: { gap: space.md },
  field: { gap: 6 },
  prepaid: { width: "100%", maxWidth: 320 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: space.md + 2,
    borderRadius: radius.pill,
    backgroundColor: color.sunken,
  },
  chipSelected: { backgroundColor: color.accentSoft },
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
    alignItems: "center",
    gap: space.lg,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  discount: { width: 160 },
  // Under the discount when they do not fit next to it, and then as wide as the card.
  sums: { flexGrow: 1, flexBasis: 220, gap: 6 },
  sum: { flexDirection: "row", justifyContent: "space-between", gap: space.lg },
  moreHead: { flexDirection: "row", alignItems: "center", minHeight: 44 },
  flipped: { transform: [{ rotate: "180deg" }] },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: space.xl },
});
