import { useRouter } from "expo-router";
import { type ReactNode, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import type { PaymentMethod } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, convert, formatMoney } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { ItemPicker } from "@/features/editor/Pickers";
import { useI18n } from "@/i18n";
import { focusFirstError } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { Button, IconButton } from "@/ui/Button";
import { Segmented } from "@/ui/Choice";
import { Icon } from "@/ui/Icon";
import { Page, PageDock } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { color, font, radius, space } from "@/ui/theme";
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
import { Desk } from "./Desk";
import { Paper, PAPER_WIDTH } from "./Paper";
import { Blank, PaperLine } from "./PaperLine";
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
  const [attempted, setAttempted] = useState(form.heard !== undefined);
  const [picking, setPicking] = useState(false);
  const { lines, customer, badCustomer, totalCents, errors, problem, valid } = readForm(form);

  // Leaving a field and what comes next may be one gesture: neither undoes the other.
  const latest = useRef(form);
  const show = (next: ReceiptForm) => {
    latest.current = next;
    setForm(next);
    store.write(next);
  };
  const update = (change: Partial<ReceiptForm>) => {
    const { heard, ...rest } = latest.current;
    // Undoing the note would undo this too, so that is over.
    show({ ...rest, ...change, heard: heard && { transcript: heard.transcript } });
  };
  const voice = useVoiceNote({
    sale: () => toSale(latest.current),
    onHeard: (changes, transcript) => {
      show(applyNote(latest.current, changes, transcript));
      setAdded("");
      setAttempted(true);
    },
  });
  const undo = form.heard?.before;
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
    const { key, token, currency, method } = form;
    const id = await create({ key, token, currency, method, customer, lines });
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
    <Page title={r.new} text={r.newText}>
      <Desk>
        {form.heard ? (
          <View style={styles.heard}>
            <Icon name="mic" size={18} tint={color.sea} />
            <View style={styles.transcript}>
              <Text variant="label" tone="sea">
                {t.voice.heard}
              </Text>
              <Text live>{`“${form.heard.transcript}”`}</Text>
            </View>
            {undo ? (
              <Button
                small
                kind="ghost"
                icon="undo-2"
                label={t.voice.undo}
                onPress={() => {
                  show(undo);
                  setAttempted(false);
                }}
              />
            ) : null}
          </View>
        ) : null}
        <Paper>
          <View style={styles.paper}>
            <View style={styles.header}>
              <Mono big>{(issuer.tradeName ?? issuer.legalName).toUpperCase()}</Mono>
              <Mono>{issuer.address}</Mono>
              {issuer.phone ? <Mono>{issuer.phone}</Mono> : null}
            </View>
            <Rule />
            <View style={styles.customer}>
              <Text style={styles.mono}>{`${r.customer}:`}</Text>
              <Blank
                aria-label={r.customer}
                placeholder={r.customerPlaceholder}
                value={form.customer}
                onChangeText={(customer) => update({ customer })}
                invalid={attempted && badCustomer}
                maxLength={LIMITS.name}
                style={styles.customerName}
              />
            </View>
            <View style={styles.lines}>
              {form.lines.map((line, index) => (
                <PaperLine
                  key={line.id}
                  line={line}
                  locale={form.locale}
                  position={index + 1}
                  errors={attempted ? (errors.get(line.id) ?? []) : []}
                  autoFocus={line.id === added}
                  onChange={(change) => changeLine(line.id, change)}
                  onRemove={
                    form.lines.length > 1
                      ? () => updateLines((all) => all.filter(({ id }) => id !== line.id))
                      : undefined
                  }
                  onNext={addLine}
                />
              ))}
            </View>
            <View style={styles.adders}>
              <Button
                small
                kind="ghost"
                icon="plus"
                label={r.addLine}
                onPress={addLine}
                disabled={full}
              />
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
            options={METHODS.map((value) => ({ value, label: r.methods[value] }))}
          />
          <Segmented
            label={t.editor.currency}
            value={form.currency}
            onChange={(currency) => update({ currency })}
            options={[
              { value: "AWG", label: "AWG" },
              { value: "USD", label: "USD" },
            ]}
          />
        </View>
      </Desk>
      <PageDock>
        {voice.phase === "off" ? null : <VoiceBar voice={voice} hint={t.voice.changeHint} />}
        <View style={[styles.dock, voice.phase !== "off" && styles.hidden]}>
          {message ? (
            <Text variant="small" tone="danger" align="center" live>
              {message}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            <View style={styles.mic}>
              <IconButton
                icon="mic"
                label={form.lines.every(isUntouched) ? t.voice.button : t.voice.change}
                tint={color.surface}
                onPress={voice.start}
                disabled={busy}
                dark
              />
            </View>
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
        </View>
      </PageDock>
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
  customer: { flexDirection: "row", alignItems: "center", gap: space.sm },
  customerName: { flex: 1 },
  lines: { gap: space.lg },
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
  heard: {
    width: "100%",
    maxWidth: PAPER_WIDTH,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.seaSoft,
  },
  transcript: { flex: 1, minWidth: 0 },
  dock: { width: "100%", maxWidth: PAPER_WIDTH, alignSelf: "center", gap: space.sm },
  hidden: { display: "none" },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.sm },
  create: { flex: 1, minWidth: 0 },
  mic: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.ink,
  },
});
