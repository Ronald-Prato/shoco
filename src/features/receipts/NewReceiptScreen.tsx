import { useRouter } from "expo-router";
import { type ReactNode, useRef, useState } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { PaymentMethod } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, convert, formatMoney } from "@shared/money";
import { LINE_FIELDS, lineField, NEW_LINE } from "@shared/receipt/fields";
import { useCompany } from "@/features/company/CompanyContext";
import { CreditsDialog } from "@/features/credits/CreditsDialog";
import { CreditsLine } from "@/features/credits/CreditsLine";
import { useCredits } from "@/features/credits/useCredits";
import { ItemPicker } from "@/features/editor/Pickers";
import { useI18n } from "@/i18n";
import { focusFirstError } from "@/lib/fields";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { Button, IconButton } from "@/ui/Button";
import { Segmented } from "@/ui/Choice";
import { OpeningRow, Rows } from "@/ui/motion";
import { Page, PageDock } from "@/ui/Page";
import { shimmer } from "@/ui/shimmer";
import { Text } from "@/ui/Text";
import { color, font, space } from "@/ui/theme";
import {
  applyNote,
  isUntouched,
  type LineForm,
  newForm,
  newLine,
  type ReceiptForm,
  readForm,
  saleStore,
  toSale,
} from "./form";
import { CustomerField } from "./CustomerField";
import { Paper, PAPER_WIDTH } from "./Paper";
import { PaperLine } from "./PaperLine";
import { wakePrinter } from "./printerSound";
import { useVoiceNote } from "./useVoiceNote";
import { VoiceBar } from "./VoiceBar";

const METHODS: readonly PaymentMethod[] = ["cash", "card", "bank"];

/** The receipt is the form: what is sold is typed right on the paper. */
export function NewReceiptScreen() {
  const { t, locale } = useI18n();
  const r = t.receipts;
  const router = useRouter();
  const { _id: companyId, issuer, invoicing } = useCompany();
  const create = useMutation(api.receipts.create);
  const store = saleStore(companyId);
  const [form, setForm] = useState(() => store.read(locale) ?? newForm(invoicing.currency, locale));
  /** The line that takes the cursor when it appears. */
  const [added, setAdded] = useState(
    form.lines.length === 1 && isUntouched(form.lines[0]!) ? form.lines[0]!.id : "",
  );
  // After a voice note, what it did not say is what is missing.
  const [attempted, setAttempted] = useState(form.spoken ?? false);
  const [picking, setPicking] = useState(false);
  const { lines, customer, badCustomer, totalCents, errors, problem, valid } = readForm(form);

  // Leaving a field and what comes next may be one gesture: neither undoes the other.
  const latest = useRef(form);
  const show = (next: ReceiptForm) => {
    latest.current = next;
    setForm(next);
    store.write(next);
  };
  const update = (change: Partial<ReceiptForm>) => show({ ...latest.current, ...change });
  const credits = useCredits();
  const [explaining, setExplaining] = useState(false);
  const voice = useVoiceNote({
    sale: () => toSale(latest.current),
    credits: credits?.left,
    onNoCredits: () => setExplaining(true),
    onHeard: (changes) => {
      show(applyNote(latest.current, changes));
      setAdded("");
      setAttempted(true);
    },
  });
  const blank = form.lines.every(isUntouched);
  // What the note adds goes to the empty line, or to a new one.
  const emptyLine = form.lines.find(isUntouched);
  const changingIn = (id: string) =>
    LINE_FIELDS.filter((field) => voice.fields.has(lineField(id, field)));
  const adding = !emptyLine && changingIn(NEW_LINE).length > 0;
  const updateLines = (change: (lines: LineForm[]) => LineForm[]) =>
    update({ lines: change(latest.current.lines) });
  const changeLine = (id: string, change: Partial<LineForm>) =>
    updateLines((all) => all.map((line) => (line.id === id ? { ...line, ...change } : line)));
  const full = form.lines.length >= LIMITS.lines;
  const addLine = () => {
    if (full) return;
    const line = newLine();
    setAdded(line.id);
    updateLines((all) => [...all, line]);
  };
  const [submit, busy] = useTask(async () => {
    setAttempted(true);
    if (!valid) return focusFirstError();
    wakePrinter();
    const { key, token, currency, method, clientId } = form;
    const id = await create({ key, token, currency, method, customer, clientId, lines });
    store.clear();
    router.replace({ pathname: "/receipts/[id]", params: { id, new: "1" } });
  });
  const total = formatMoney(totalCents, form.currency, locale);
  const message = !attempted
    ? undefined
    : errors.size > 0 || badCustomer
      ? r.missing
      : problem === "zero"
        ? t.findings.zeroTotal
        : problem === "tooLarge"
          ? t.errors.totalTooLarge
          : undefined;
  return (
    <Page
      task
      width={PAPER_WIDTH}
      title={r.new}
      text={r.newText}
      // What is typed stays for the next time.
      back={{
        onPress: () => (router.canGoBack() ? router.back() : router.replace("/receipts")),
      }}
    >
      <Paper>
        <View style={styles.paper}>
          <View style={styles.header}>
            <Mono big>{(issuer.tradeName ?? issuer.legalName).toUpperCase()}</Mono>
            <Mono>{issuer.address}</Mono>
            {issuer.phone ? <Mono>{issuer.phone}</Mono> : null}
          </View>
          <Rule />
          <CustomerField
            customer={form.customer}
            clientId={form.clientId}
            onChange={update}
            invalid={badCustomer && attempted}
            changing={voice.fields.has("customer")}
          />
          <View style={styles.lines}>
            <Rows>
              {form.lines.map((line, index) => (
                <OpeningRow key={line.id}>
                  <PaperLine
                    line={line}
                    locale={form.locale}
                    position={index + 1}
                    errors={attempted ? (errors.get(line.id) ?? []) : []}
                    changing={changingIn(line === emptyLine ? NEW_LINE : line.id)}
                    autoFocus={line.id === added}
                    onChange={(change) => changeLine(line.id, change)}
                    onRemove={
                      form.lines.length > 1
                        ? () => updateLines((all) => all.filter(({ id }) => id !== line.id))
                        : undefined
                    }
                    onNext={addLine}
                  />
                </OpeningRow>
              ))}
            </Rows>
          </View>
          <View style={styles.adders}>
            <View style={adding && shimmer}>
              <Button
                small
                kind="ghost"
                icon="plus"
                label={r.addLine}
                onPress={addLine}
                disabled={full}
              />
            </View>
            <Button
              small
              kind="ghost"
              icon="package"
              label={t.editor.savedItems}
              onPress={() => setPicking(true)}
              disabled={full}
            />
          </View>
          <Rule />
          <View style={styles.total}>
            <Text style={styles.totalText}>{r.total.toUpperCase()}</Text>
            <Text style={styles.totalText}>{total}</Text>
          </View>
        </View>
      </Paper>
      <View style={styles.choices}>
        <Segmented
          label={r.paidWith}
          value={form.method}
          onChange={(method) => update({ method })}
          changing={voice.fields.has("method")}
          options={METHODS.map((value) => ({ value, label: r.methods[value] }))}
        />
        <Segmented
          label={t.editor.currency}
          value={form.currency}
          onChange={(currency) => update({ currency })}
          changing={voice.fields.has("currency")}
          options={[
            { value: "AWG", label: "AWG" },
            { value: "USD", label: "USD" },
          ]}
        />
      </View>
      <PageDock>
        {voice.phase === "off" ? null : (
          <VoiceBar voice={voice} hint={blank ? t.voice.hint : t.voice.changeHint} />
        )}
        <View style={[styles.dock, voice.phase !== "off" && styles.hidden]}>
          {message ? (
            <Text variant="small" tone="danger" align="center" live>
              {message}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            <IconButton
              framed
              icon="mic"
              label={blank ? t.voice.button : t.voice.change}
              onPress={voice.start}
              disabled={busy}
            />
            <View style={styles.create}>
              <Button
                kind="brand"
                icon="receipt"
                label={r.create(total)}
                onPress={submit}
                loading={busy}
                stretch
              />
            </View>
          </View>
          {credits ? <CreditsLine credits={credits} onPress={() => setExplaining(true)} /> : null}
        </View>
      </PageDock>
      {explaining && credits ? (
        <CreditsDialog credits={credits} onClose={() => setExplaining(false)} />
      ) : null}
      {picking ? (
        <ItemPicker
          currency={form.currency}
          onClose={() => setPicking(false)}
          onPick={(item) => {
            const { unitPriceCents, currency, description } = item;
            const cents = convert(unitPriceCents, currency, form.currency, invoicing.usdRate);
            const line = newLine({ description, price: centsToInput(cents, form.locale) });
            setAdded("");
            // It takes the place of the lines nobody has typed in.
            updateLines((all) => [...all.filter((other) => !isUntouched(other)), line]);
          }}
        />
      ) : null}
    </Page>
  );
}

function Mono({ children, big = false }: { children: string; big?: boolean }) {
  return (
    <Text align="center" style={big ? styles.name : styles.mono}>
      {children}
    </Text>
  );
}

function Rule(): ReactNode {
  return <View aria-hidden style={styles.rule} />;
}

const styles = StyleSheet.create({
  paper: { padding: space.xl, paddingTop: space.xxl, paddingBottom: space.lg, gap: space.lg },
  header: { gap: 2 },
  name: { fontFamily: font.monoBold, fontSize: 21, lineHeight: 28 },
  mono: { fontFamily: font.monoRegular, fontSize: 13, lineHeight: 19 },
  rule: { borderTopWidth: 1, borderStyle: "dashed", borderColor: color.ink },
  /** Every line has the space below it. */
  lines: { marginBottom: -space.lg },
  adders: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -space.md },
  total: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: space.md,
  },
  totalText: { fontFamily: font.monoBold, fontSize: 19, lineHeight: 28 },
  choices: {
    width: "100%",
    maxWidth: PAPER_WIDTH,
    alignSelf: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: space.lg,
  },
  dock: { width: "100%", maxWidth: PAPER_WIDTH, alignSelf: "center", gap: space.sm },
  hidden: { display: "none" },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.sm },
  create: { flex: 1, minWidth: 0 },
});
