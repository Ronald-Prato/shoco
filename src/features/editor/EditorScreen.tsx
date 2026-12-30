import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { formatMonth, isIsoDate, monthOf } from "@shared/dates";
import { blockers, checkDocument } from "@shared/invoice/compliance";
import type { ClientSnapshot, Reviewed } from "@shared/invoice/model";
import { creditProblem, formatNumber } from "@shared/invoice/totals";
import { formatMoney } from "@shared/money";
import { taxDateOf, taxSettingsFor } from "@shared/tax";
import { type Company, useCompany } from "@/features/company/CompanyContext";
import { ReadablePreview } from "@/features/invoices/InvoicePreview";
import { useI18n } from "@/i18n";
import { useTask, useToday, useWide } from "@/lib/hooks";
import { newKey } from "@/lib/key";
import { useLeaveGuard } from "@/lib/leaveGuard";
import { useMutation, useRequireConnection } from "@/lib/online";
import { Button, IconButton } from "@/ui/Button";
import { Tabs } from "@/ui/Choice";
import { useCollapse } from "@/ui/collapse";
import { ConfirmDialog } from "@/ui/Dialog";
import { Notice } from "@/ui/Feedback";
import { BAR, Head } from "@/ui/Head";
import { LeaveDialog } from "@/ui/LeaveDialog";
import { Dock, LoadingPage, PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { focusOn } from "@/ui/focus";
import { color, SAFE_TOP, space } from "@/ui/theme";
import { CARD_INSET } from "@/ui/Card";
import { useToast } from "@/ui/Toast";
import { EditorFields } from "./EditorFields";
import {
  type EditorForm,
  formFromDraft,
  hasInvalidDate,
  hasUnfinishedDate,
  inLocale,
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
  const { key, client } = useLocalSearchParams<{ key: string; client?: string }>();
  const [fresh] = useState(newKey);
  if (key === "new") {
    return (
      <Redirect
        href={{ pathname: "/editor/[key]", params: { key: fresh, ...(client ? { client } : {}) } }}
      />
    );
  }
  return <DraftLoader key={key} draftKey={key} clientId={client as Id<"clients"> | undefined} />;
}

type Start = {
  /** Changes every time the editor starts again. */
  id: string;
  form: EditorForm;
  /** The saved draft that the form was based on. */
  base: { text: string; version: string | null };
};

function DraftLoader({ draftKey, clientId }: { draftKey: string; clientId?: Id<"clients"> }) {
  const { locale } = useI18n();
  const company = useCompany();
  const today = useToday();
  const saved = useQuery(api.invoices.draft, { key: draftKey });
  /** What the editor starts from. It starts again to show changes made in another window. */
  const [start, setStart] = useState<Start | null>(null);
  const unsent = useMemo(() => unsentStore(company._id, draftKey), [company._id, draftKey]);
  const creditOf = start?.form.creditOf;
  const credited = useQuery(api.invoices.credited, creditOf ? { id: creditOf } : "skip");
  if (saved === undefined || (creditOf && !credited)) return <LoadingPage />;
  const open = () => {
    const form = saved
      ? formFromDraft(saved.input, locale)
      : newForm(company, today, locale, clientId);
    const base = {
      text: JSON.stringify(toDraft(form)),
      version: saved?.version ?? null,
    };
    // Typed in this tab before a reload, and maybe on an older version.
    const typed = unsent.read();
    setStart({
      id: newKey(),
      form: inLocale({ ...form, ...typed?.form }, locale),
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
  onReopen: () => void;
};

function Editor(props: EditorProps) {
  const { draftKey, company, start, remote, credited, unsent, onReopen } = props;
  const { t, locale } = useI18n();
  const e = t.editor;
  // It stays as it is: the form and the preview scroll on their own.
  const { collapse } = useCollapse(BAR);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = useWide();
  const today = useToday();
  const { notify } = useToast();
  const issue = useMutation(api.invoices.issue);
  const requireConnection = useRequireConnection();
  const deleteDraft = useMutation(api.invoices.deleteDraft);

  const [form, setForm] = useState(start.form);
  const [tab, setTab] = useState<"details" | "preview">("details");
  /** Failed tries to issue. The problems show after the first one. */
  const [attempts, setAttempts] = useState(0);
  const attempted = attempts > 0;
  const summary = useRef<ComponentRef<typeof View>>(null);
  /** What was on screen when the person asked to issue it: they agree to that. */
  const [reviewed, setReviewed] = useState<Reviewed | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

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
      : hasUnfinishedDate(form)
        ? t.common.unfinishedDate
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
  // Issued late, it belongs to a month whose return may be filed already.
  const taxDate = isIsoDate(form.supplyDate) ? taxDateOf(form) : form.issueDate;
  const taxMonth = monthOf(taxDate);
  const { basis, regime } = taxSettingsFor(taxMonth, company.tax, company.taxHistory);
  if (!isCredit && basis === "invoice" && regime === "standard" && taxDate < form.issueDate) {
    warnings.push(e.lateTax(formatMonth(taxMonth, locale)));
  }
  const misfit = credited && creditProblem(document.totals, credited.creditable);
  const problems = listProblems(form, blockers(findings), misfit ? t.errors[misfit] : null, t);
  const ready = problems.length === 0 && !invalid;

  const title = credited
    ? e.creditFor(credited.number)
    : start.base.version === null
      ? e.newInvoice
      : e.editInvoice;

  const review = () => {
    if (ready) {
      const { issuer, client, branding, footer } = document;
      const { name, address, email, phone, taxId } = client;
      const to = { name, address, email, phone, taxId };
      setReviewed({ number, issuer, client: to, branding, footer, logoId: company.logoId });
      return;
    }
    setTab("details");
    setAttempts((count) => count + 1);
  };
  // The list of problems is at the top, maybe far above what is on screen.
  useEffect(() => {
    if (attempts > 0) focusOn(summary);
  }, [attempts]);
  const [confirmIssue, issuing] = useTask(async () => {
    if (!reviewed) return;
    // First, or it would wait for the last save and go on by itself much later.
    await requireConnection();
    try {
      const base = await hold();
      const { id } = await issue({ key: draftKey, draft, base, reviewed });
      await finish();
      router.replace({ pathname: "/invoices/[id]", params: { id, issued: "1" } });
    } catch (error) {
      release();
      setReviewed(null);
      throw error;
    }
  });
  const [confirmDelete, deleting] = useTask(async () => {
    await requireConnection();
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

  const issueButton = (
    <Button
      kind="brand"
      icon="file-text"
      label={isCredit ? e.issueCredit : e.issue}
      onPress={review}
    />
  );
  const formWidth =
    Math.min(FORM_WIDTH, wide ? width / 2 - space.xxl * 2 : width - space.lg * 2) - 2 * CARD_INSET;
  const showForm = wide || tab === "details";
  const showPreview = wide || tab === "preview";
  return (
    <View style={styles.screen}>
      <PageTitle>{title}</PageTitle>
      <View style={styles.head}>
        <Head
          compact
          width="all"
          collapse={collapse}
          title={title}
          back={{
            onPress: () =>
              guard.ask(() => (router.canGoBack() ? router.back() : router.replace("/invoices"))),
          }}
          status={
            <SaveStatus
              state={autosave.state}
              problem={invalid}
              onRetry={() => void autosave.retry()}
            />
          }
          actions={
            <>
              {autosave.deletable ? (
                <IconButton
                  framed
                  icon="trash-2"
                  label={e.delete}
                  onPress={() => setConfirmingDelete(true)}
                />
              ) : null}
              {wide ? issueButton : null}
            </>
          }
        >
          {wide ? null : (
            <Tabs
              label={e.preview}
              value={tab}
              onChange={setTab}
              options={[
                { value: "details", label: e.details },
                { value: "preview", label: e.preview },
              ]}
            />
          )}
        </Head>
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
      <View style={styles.panes}>
        {/* Only hidden behind the preview, so it keeps its place and what is open in it. */}
        <ScrollView
          style={[styles.pane, !showForm && styles.hidden]}
          contentContainerStyle={wide ? styles.formWide : styles.formNarrow}
        >
          <View role="main" style={styles.form}>
            {attempted && !ready ? <ProblemList problems={problems} ref={summary} /> : null}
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
            style={styles.pane}
            contentContainerStyle={wide ? styles.previewWide : styles.previewNarrow}
          >
            <ReadablePreview document={document} logo={company.logo} label={e.preview} />
          </ScrollView>
        ) : null}
      </View>
      {wide ? null : (
        <Dock>
          <View style={styles.bottom}>
            <Text variant="heading" style={styles.flex}>
              {formatMoney(document.totals.totalCents, document.currency, locale)}
            </Text>
            {issueButton}
          </View>
        </Dock>
      )}
      <LeaveDialog guard={guard} />
      <ConfirmDialog
        visible={reviewed !== null}
        title={e.confirmTitle(reviewed?.number ?? number)}
        confirmLabel={isCredit ? e.issueCredit : e.issue}
        loading={issuing}
        onClose={() => setReviewed(null)}
        onConfirm={confirmIssue}
      >
        <Text variant="strong">
          {e.confirmFor(
            reviewed?.client.name ?? "",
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
        visible={confirmingDelete}
        title={e.deleteTitle}
        confirmLabel={e.delete}
        danger
        loading={deleting}
        onClose={() => setConfirmingDelete(false)}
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
  screen: { flex: 1, paddingTop: SAFE_TOP as never, backgroundColor: color.night },
  // What the curve of the night lets through.
  head: { zIndex: 2, backgroundColor: color.canvas },
  conflict: { padding: space.lg, paddingTop: space.xl, backgroundColor: color.canvas },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  failed: { flexDirection: "row", alignItems: "center" },
  panes: { flex: 1, flexDirection: "row", backgroundColor: color.canvas },
  pane: { flex: 1 },
  hidden: { display: "none" },
  formWide: { padding: space.xxl, paddingBottom: 96 },
  formNarrow: { padding: space.lg, paddingTop: space.xl, paddingBottom: space.xxxl },
  form: { width: "100%", maxWidth: FORM_WIDTH, alignSelf: "center", gap: space.lg },
  previewWide: {
    padding: space.xxl,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  },
  previewNarrow: { padding: space.lg, paddingTop: space.xl },
  bottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
});
