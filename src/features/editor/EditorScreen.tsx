import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { blockers, checkDocument } from "@shared/invoice/compliance";
import type { ClientSnapshot } from "@shared/invoice/model";
import { creditProblem, formatNumber } from "@shared/invoice/totals";
import { formatMoney } from "@shared/money";
import { type Company, useCompany } from "@/features/company/CompanyContext";
import { ReadablePreview } from "@/features/invoices/InvoicePreview";
import { useI18n } from "@/i18n";
import { useTask, useToday, useWide } from "@/lib/hooks";
import { newKey } from "@/lib/key";
import { useLeaveGuard } from "@/lib/leaveGuard";
import { Button, IconButton } from "@/ui/Button";
import { Segmented } from "@/ui/Choice";
import { ConfirmDialog } from "@/ui/Dialog";
import { Loading, Notice } from "@/ui/Feedback";
import { LeaveDialog } from "@/ui/LeaveDialog";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { color, space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { EditorFields } from "./EditorFields";
import {
  type EditorForm,
  formFromDraft,
  hasInvalidDate,
  invalidNumbers,
  isTotalTooLarge,
  newForm,
  toDocument,
  toDraft,
} from "./form";
import { ProblemList } from "./ProblemList";
import { listProblems } from "./problems";
import { unsentStore } from "./unsent";
import { type SaveState, useAutosave } from "./useAutosave";

type SavedDraft = NonNullable<FunctionReturnType<typeof api.invoices.draft>>;
type Credited = FunctionReturnType<typeof api.invoices.credited>;

const FORM_WIDTH = 640;

/** "/editor/new" gets a key of its own at once, so reloading keeps the same draft. */
export function EditorScreen() {
  const { key, client, next, after, paid } = useLocalSearchParams<
    { key: string; client?: string } & Replacement
  >();
  const [fresh] = useState(newKey);
  if (key === "new") {
    return (
      <Redirect
        href={{ pathname: "/editor/[key]", params: { key: fresh, ...(client ? { client } : {}) } }}
      />
    );
  }
  return (
    <DraftLoader
      key={key}
      draftKey={key}
      clientId={client as Id<"clients"> | undefined}
      replacement={{ next, after, paid }}
    />
  );
}

/** The two steps that replace an issued invoice: its credit note and the new invoice. */
type Replacement = {
  /** In the first step: the draft of the new invoice. */
  next?: string;
  /** In the second step: the number of the credit note. */
  after?: string;
  /** The advance payment, in cents, to record at the end. */
  paid?: string;
};

type Start = {
  /** Changes every time the editor starts again. */
  id: string;
  form: EditorForm;
  /** The saved draft that the form was based on. */
  base: { text: string; version: string | null };
};

function DraftLoader({
  draftKey,
  clientId,
  replacement,
}: {
  draftKey: string;
  clientId?: Id<"clients">;
  replacement: Replacement;
}) {
  const { locale } = useI18n();
  const company = useCompany();
  const today = useToday();
  const saved = useQuery(api.invoices.draft, { key: draftKey });
  /** What the editor starts from. It starts again to show changes made in another window. */
  const [start, setStart] = useState<Start | null>(null);
  const unsent = useMemo(() => unsentStore(company._id, draftKey), [company._id, draftKey]);
  const creditOf = start?.form.creditOf;
  const credited = useQuery(api.invoices.credited, creditOf ? { id: creditOf } : "skip");
  if (saved === undefined || (creditOf && !credited)) return <Loading fill />;
  const open = () => {
    const form = saved ? formFromDraft(saved.input, locale) : newForm(company, today, clientId);
    const base = {
      text: JSON.stringify(toDraft(form)),
      version: saved?.version ?? null,
    };
    // Typed in this tab before a reload, and maybe on an older version.
    const typed = unsent.read();
    setStart({
      id: newKey(),
      form: { ...form, ...typed?.form },
      base: typed ? { ...base, version: typed.version } : base,
    });
  };
  if (!start) {
    if (saved && saved.status !== "draft") {
      unsent.clear();
      return <Redirect href={{ pathname: "/invoices/[id]", params: { id: saved._id } }} />;
    }
    open();
    return null;
  }
  return (
    <Editor
      key={start.id}
      draftKey={draftKey}
      company={company}
      start={start}
      remote={saved}
      credited={credited ?? null}
      unsent={unsent}
      replacement={replacement}
      onReopen={open}
    />
  );
}

type EditorProps = {
  draftKey: string;
  company: Company;
  start: Start;
  /** The draft on the server now, with the saves of this and other windows. */
  remote: SavedDraft | null;
  /** For a credit note: the invoice it corrects. */
  credited: Credited | null;
  unsent: ReturnType<typeof unsentStore>;
  replacement: Replacement;
  onReopen: () => void;
};

function Editor(props: EditorProps) {
  const { draftKey, company, start, remote, credited, unsent, onReopen } = props;
  const { next, after, paid } = props.replacement;
  const { t, locale } = useI18n();
  const e = t.editor;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = useWide();
  const today = useToday();
  const { notify } = useToast();
  const issue = useMutation(api.invoices.issue);
  const deleteDraft = useMutation(api.invoices.deleteDraft);

  const [form, setForm] = useState(start.form);
  const [tab, setTab] = useState<"details" | "preview">("details");
  /** Failed tries to issue. The problems show after the first one. */
  const [attempts, setAttempts] = useState(0);
  const attempted = attempts > 0;
  const summary = useRef<ComponentRef<typeof View>>(null);
  const [dialog, setDialog] = useState<"issue" | "delete" | null>(null);

  const isCredit = credited !== null;
  const chosen = useQuery(
    api.clients.get,
    form.clientId && !isCredit ? { id: form.clientId } : "skip",
  );
  // Shown at once, before the answer of the query: nothing below moves later under a press.
  const [picked, setPicked] = useState<{ id: string; client: ClientSnapshot } | null>(null);
  const known = picked?.id === form.clientId ? picked?.client : null;
  const client = credited?.client ?? chosen ?? known;
  const draft = toDraft(form);
  /** Until it is corrected, nothing is saved. */
  const invalid = isTotalTooLarge(form)
    ? t.errors.totalTooLarge
    : invalidNumbers(form).length > 0
      ? e.invalidNumber
      : hasInvalidDate(form)
        ? e.invalidDate
        : null;
  const autosave = useAutosave({
    draftKey,
    form,
    draft,
    valid: !invalid,
    start: start.base,
    remote: remote?.version ?? null,
    unsent,
  });
  const { hold, release, finish, outdated } = autosave;
  const unsaved = ["invalid", "failed", "conflict"].includes(autosave.state) && !autosave.held;
  const guard = useLeaveGuard(unsaved, () => void finish());
  const { leaveBy } = guard;
  useEffect(() => {
    if (outdated) onReopen();
    // Only when a newer version appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outdated]);
  // Issued in another window: there is no draft to edit any more.
  const issuedElsewhere = !autosave.held && remote && remote.status !== "draft" ? remote._id : null;
  useEffect(() => {
    if (!issuedElsewhere) return;
    void finish();
    notify(e.issuedElsewhere);
    leaveBy(() => router.replace({ pathname: "/invoices/[id]", params: { id: issuedElsewhere } }));
  }, [issuedElsewhere, finish, leaveBy, notify, e, router]);

  const document = useMemo(
    () => toDocument(toDraft(form), company, client, credited),
    [form, company, client, credited],
  );
  const lastIssueDate = isCredit ? company.lastCreditDate : company.lastInvoiceDate;
  const number = isCredit
    ? formatNumber(company.invoicing.creditPrefix, company.nextCredit)
    : formatNumber(company.invoicing.prefix, company.nextInvoice);
  const findings = checkDocument(
    { ...document, number },
    {
      today,
      lastIssueDate: lastIssueDate ?? undefined,
      creditedIssueDate: credited?.issueDate,
    },
  );
  const warnings = findings
    .filter((finding) => finding.severity === "warning")
    .map(({ code }) => t.findings[code]);
  const misfit = credited && creditProblem(document.totals, credited.creditable);
  // Replaced by another invoice, whatever is left of it would be charged twice.
  const partial = credited && next && document.totals.totalCents < credited.creditable.totalCents;
  const badCredit = misfit
    ? t.errors[misfit]
    : partial
      ? e.replaceWhole(formatMoney(credited.creditable.totalCents, document.currency, locale))
      : null;
  const problems = listProblems(form, blockers(findings), badCredit, t);
  const ready = problems.length === 0 && !invalid;

  const title = credited
    ? e.creditFor(credited.number)
    : start.base.version === null
      ? e.newInvoice
      : e.editInvoice;

  const review = () => {
    if (ready) {
      setDialog("issue");
      return;
    }
    setTab("details");
    setAttempts((count) => count + 1);
  };
  // The list of problems is at the top, maybe far above what is on screen.
  useEffect(() => {
    if (attempts > 0) summary.current?.focus();
  }, [attempts]);
  const [confirmIssue, issuing] = useTask(async () => {
    try {
      const base = await hold();
      const { id, number: issued } = await issue({ key: draftKey, draft, base });
      await finish();
      if (next) {
        router.replace({ pathname: "/editor/[key]", params: { key: next, after: issued, paid } });
        return;
      }
      router.replace({ pathname: "/invoices/[id]", params: { id, issued: "1", paid } });
    } catch (error) {
      release();
      setDialog(null);
      throw error;
    }
  });
  const [confirmDelete, deleting] = useTask(async () => {
    const base = await hold();
    try {
      await deleteDraft({ key: draftKey, base });
    } catch (error) {
      release();
      throw error;
    }
    await finish();
    notify(e.deleted);
    leaveBy(() => router.replace("/invoices"));
  });

  const leaveDeleted = () => {
    void finish().then(() => leaveBy(() => router.replace("/invoices")));
  };

  const issueButton = <Button label={isCredit ? e.issueCredit : e.issue} onPress={review} />;
  const formWidth = Math.min(FORM_WIDTH, wide ? width / 2 - space.xxl * 2 : width - space.lg * 2);
  const showForm = wide || tab === "details";
  const showPreview = wide || tab === "preview";
  return (
    <View style={styles.screen}>
      <PageTitle>{title}</PageTitle>
      <View style={styles.bar}>
        <Button
          small
          kind="ghost"
          icon="chevron-left"
          label={t.common.back}
          onPress={() =>
            guard.ask(() => (router.canGoBack() ? router.back() : router.replace("/invoices")))
          }
        />
        <View style={styles.barTitle}>
          <Text variant="heading" level={1} lines={1}>
            {title}
          </Text>
          <SaveStatus
            state={autosave.state}
            problem={invalid}
            onRetry={() => void autosave.retry()}
          />
        </View>
        {autosave.deletable ? (
          <IconButton icon="trash-2" label={e.delete} onPress={() => setDialog("delete")} />
        ) : null}
        {wide ? issueButton : null}
      </View>
      {autosave.state === "conflict" ? (
        <View style={styles.conflict}>
          <Notice tone="warning">
            <Text variant="strong">{remote ? e.conflictTitle : e.deletedTitle}</Text>
            <Text>{remote ? e.conflictText : e.conflictDeleted}</Text>
            <View style={styles.choices}>
              <Button small kind="secondary" label={e.keepMine} onPress={autosave.keepMine} />
              {remote ? (
                <Button
                  small
                  kind="ghost"
                  label={e.useOther}
                  onPress={() => void finish().then(onReopen)}
                />
              ) : (
                <Button small kind="ghost" label={t.leave.confirm} onPress={leaveDeleted} />
              )}
            </View>
          </Notice>
        </View>
      ) : null}
      {wide ? null : (
        <View style={styles.tabs}>
          <Segmented
            label={e.preview}
            hideLabel
            value={tab}
            onChange={setTab}
            options={[
              { value: "details", label: e.details },
              { value: "preview", label: e.preview },
            ]}
          />
        </View>
      )}
      <View style={styles.panes}>
        {/* Only hidden behind the preview, so it keeps its place and what is open in it. */}
        <ScrollView
          style={[styles.pane, !showForm && styles.hidden]}
          contentContainerStyle={wide ? styles.formWide : styles.formNarrow}
        >
          <View role="main" style={styles.form}>
            {attempted && !ready ? <ProblemList problems={problems} ref={summary} /> : null}
            {next && credited ? <Notice>{e.replaceStep(credited.number)}</Notice> : null}
            {after && !credited ? <Notice>{e.nowReplace(after)}</Notice> : null}
            <EditorFields
              form={form}
              onChange={setForm}
              document={document}
              client={client ?? null}
              onPickClient={(id, client) => {
                setPicked({ id, client });
                setForm((before) => ({ ...before, clientId: id }));
              }}
              problems={problems.filter(({ wrong }) => wrong || attempted)}
              warnings={warnings}
              isCredit={isCredit}
              creditableCents={credited && credited.creditable.totalCents}
              width={formWidth}
            />
          </View>
        </ScrollView>
        {showPreview ? (
          <ScrollView
            style={[styles.pane, styles.previewPane]}
            contentContainerStyle={wide ? styles.previewWide : styles.previewNarrow}
          >
            <ReadablePreview document={document} logo={company.logo} label={e.preview} />
          </ScrollView>
        ) : null}
      </View>
      {wide ? null : (
        <View style={styles.bottom}>
          <Text variant="heading" style={styles.flex}>
            {formatMoney(document.totals.totalCents, document.currency, locale)}
          </Text>
          {issueButton}
        </View>
      )}
      <LeaveDialog guard={guard} />
      <ConfirmDialog
        visible={dialog === "issue"}
        title={e.confirmTitle(number)}
        confirmLabel={isCredit ? e.issueCredit : e.issue}
        loading={issuing}
        onClose={() => setDialog(null)}
        onConfirm={confirmIssue}
      >
        <Text variant="strong">
          {e.confirmFor(
            document.client.name,
            formatMoney(document.totals.totalCents, document.currency, locale),
          )}
        </Text>
        <Text>{credited ? e.confirmCreditText(credited.number) : e.confirmText}</Text>
        {warnings.map((warning) => (
          <Notice key={warning} tone="warning">
            {warning}
          </Notice>
        ))}
      </ConfirmDialog>
      <ConfirmDialog
        visible={dialog === "delete"}
        title={e.deleteTitle}
        confirmLabel={e.delete}
        danger
        loading={deleting}
        onClose={() => setDialog(null)}
        onConfirm={confirmDelete}
      >
        <Text>{e.deleteText}</Text>
      </ConfirmDialog>
    </View>
  );
}

function SaveStatus({
  state,
  problem,
  onRetry,
}: {
  state: SaveState;
  /** What has to be corrected before saving. */
  problem: string | null;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  if (state === "untouched") return null;
  if (state === "invalid" || state === "conflict") {
    return (
      <Text variant="small" tone="danger" live>
        {t.editor.notSaved}
        {state === "invalid" && problem ? ` · ${problem}` : ""}
      </Text>
    );
  }
  if (state === "failed") {
    return (
      <View style={styles.failed}>
        <Text variant="small" tone="danger" live>
          {t.editor.saveFailed}
        </Text>
        <Button small kind="ghost" label={t.common.retry} onPress={onRetry} />
      </View>
    );
  }
  return (
    <Text variant="small" tone="muted" live>
      {state === "saved" ? t.editor.saved : t.editor.saving}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: color.surface },
  bar: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  barTitle: { flex: 1, minWidth: 0 },
  conflict: { padding: space.md, borderBottomWidth: 1, borderBottomColor: color.line },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  failed: { flexDirection: "row", alignItems: "center" },
  tabs: { alignItems: "center", padding: space.sm },
  panes: { flex: 1, flexDirection: "row" },
  pane: { flex: 1 },
  hidden: { display: "none" },
  previewPane: { backgroundColor: color.canvas },
  formWide: { padding: space.xxl, paddingBottom: 96 },
  formNarrow: { padding: space.lg, paddingBottom: space.xxxl },
  form: { width: "100%", maxWidth: FORM_WIDTH, alignSelf: "center", gap: space.xxl },
  previewWide: {
    padding: space.xxl,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  },
  previewNarrow: { padding: space.md },
  bottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    paddingHorizontal: space.lg,
    borderTopWidth: 1,
    borderTopColor: color.line,
    backgroundColor: color.surface,
  },
});
