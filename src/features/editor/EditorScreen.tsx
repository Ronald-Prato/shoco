import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { blockers, checkDocument } from "@shared/invoice/compliance";
import { creditProblem, formatNumber } from "@shared/invoice/totals";
import { formatMoney } from "@shared/money";
import { type Company, useCompany } from "@/features/company/CompanyContext";
import { ReadablePreview } from "@/features/invoices/InvoicePreview";
import { useI18n } from "@/i18n";
import { useTask, useToday, useWide } from "@/lib/hooks";
import { newKey } from "@/lib/key";
import { Button, IconButton } from "@/ui/Button";
import { Segmented } from "@/ui/Choice";
import { ConfirmDialog } from "@/ui/Dialog";
import { Loading, Notice } from "@/ui/Feedback";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { EditorFields } from "./EditorFields";
import {
  type EditorForm,
  formFromDraft,
  hasInvalidNumber,
  newForm,
  toDocument,
  toDraft,
} from "./form";
import { type SaveState, useAutosave } from "./useAutosave";

type SavedDraft = NonNullable<FunctionReturnType<typeof api.invoices.draft>>;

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

function DraftLoader({ draftKey, clientId }: { draftKey: string; clientId?: Id<"clients"> }) {
  const company = useCompany();
  const today = useToday();
  const saved = useQuery(api.invoices.draft, { key: draftKey });
  // What the editor starts from. Later updates are its own saves coming back.
  const [start, setStart] = useState<{ form: EditorForm; saved: SavedDraft | null } | null>(null);
  if (!start) {
    if (saved === undefined) return <Loading fill />;
    if (saved && saved.status !== "draft") {
      return <Redirect href={{ pathname: "/invoices/[id]", params: { id: saved._id } }} />;
    }
    setStart({
      saved,
      form: saved ? formFromDraft(saved.input, company) : newForm(company, today, clientId),
    });
    return null;
  }
  return <Editor draftKey={draftKey} company={company} {...start} />;
}

type EditorProps = {
  draftKey: string;
  company: Company;
  form: EditorForm;
  saved: SavedDraft | null;
};

function Editor({ draftKey, company, form: initial, saved }: EditorProps) {
  const { t, locale } = useI18n();
  const e = t.editor;
  const router = useRouter();
  const wide = useWide();
  const today = useToday();
  const { notify } = useToast();
  const issue = useMutation(api.invoices.issue);
  const deleteDraft = useMutation(api.invoices.deleteDraft);

  const [form, setForm] = useState(initial);
  const [tab, setTab] = useState<"details" | "preview">("details");
  /** Failed tries to issue. The problems show after the first one. */
  const [attempts, setAttempts] = useState(0);
  const attempted = attempts > 0;
  const summary = useRef<ComponentRef<typeof View>>(null);
  const [dialog, setDialog] = useState<"issue" | "delete" | null>(null);

  const creditOf = saved?.creditOf ?? null;
  const isCredit = creditOf !== null;
  const client = useQuery(api.clients.get, form.clientId ? { id: form.clientId } : "skip");
  const draft = toDraft(form, company);
  const badNumber = hasInvalidNumber(form);
  const autosave = useAutosave(draftKey, draft, !badNumber);

  const document = useMemo(
    () => toDocument(toDraft(form, company), company, client, creditOf?.number),
    [form, company, client, creditOf],
  );
  const lastIssueDate = isCredit ? company.lastCreditDate : company.lastInvoiceDate;
  const findings = checkDocument(document, { today, lastIssueDate: lastIssueDate ?? undefined });
  const missing = blockers(findings);
  const warnings = findings.filter((finding) => finding.severity === "warning");
  const creditable = saved?.creditable ?? null;
  const badCredit = creditable && creditProblem(document.totals, creditable);
  const ready = missing.length === 0 && !badNumber && !badCredit;

  const number = isCredit
    ? formatNumber(company.invoicing.creditPrefix, company.nextCredit)
    : formatNumber(company.invoicing.prefix, company.nextInvoice);
  const title = creditOf ? e.creditFor(creditOf.number) : saved ? e.editInvoice : e.newInvoice;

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
    autosave.pause(true);
    try {
      const { id } = await issue({ key: draftKey, draft });
      router.replace({ pathname: "/invoices/[id]", params: { id, issued: "1" } });
    } catch (error) {
      autosave.pause(false);
      setDialog(null);
      throw error;
    }
  });
  const [confirmDelete, deleting] = useTask(async () => {
    autosave.pause(true);
    await deleteDraft({ key: draftKey });
    notify(e.deleted);
    router.replace("/invoices");
  });

  const issueButton = <Button label={isCredit ? e.issueCredit : e.issue} onPress={review} />;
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
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/invoices"))}
        />
        <View style={styles.barTitle}>
          <Text variant="heading" level={1} lines={1}>
            {title}
          </Text>
          <SaveStatus state={autosave.state} onRetry={() => void autosave.retry()} />
        </View>
        {saved || autosave.state === "saved" ? (
          <IconButton icon="trash-2" label={e.delete} onPress={() => setDialog("delete")} />
        ) : null}
        {wide ? issueButton : null}
      </View>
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
        {showForm ? (
          <ScrollView
            style={styles.pane}
            contentContainerStyle={wide ? styles.formWide : styles.formNarrow}
          >
            <View role="main" style={styles.form}>
              {attempted && !ready ? (
                <Notice tone="danger" ref={summary}>
                  <Text variant="strong">{e.missingTitle}</Text>
                  {[...new Set(missing.map(({ code }) => t.findings[code]))].map((text) => (
                    <Text key={text}>{`• ${text}`}</Text>
                  ))}
                  {badNumber ? <Text>{`• ${e.invalidNumber}`}</Text> : null}
                  {badCredit ? <Text>{`• ${t.errors[badCredit]}`}</Text> : null}
                  {missing.some(({ code }) => code.startsWith("issuer")) ? (
                    <TextLink href="/settings">{e.completeCompany}</TextLink>
                  ) : null}
                </Notice>
              ) : null}
              <EditorFields
                form={form}
                onChange={setForm}
                document={document}
                client={client ?? null}
                findings={attempted ? missing : []}
                isCredit={isCredit}
                creditableCents={creditable && creditable.totalCents}
                roomy={wide}
              />
              {warnings.map(({ code }) => (
                <Notice key={code} tone="warning">
                  {t.findings[code]}
                </Notice>
              ))}
            </View>
          </ScrollView>
        ) : null}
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
        <Text>{e.confirmText}</Text>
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

function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const { t } = useI18n();
  if (state === "untouched") return null;
  if (state === "invalid") {
    return (
      <Text variant="small" tone="danger" live>
        {t.editor.waiting}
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
  failed: { flexDirection: "row", alignItems: "center" },
  tabs: { alignItems: "center", padding: space.sm },
  panes: { flex: 1, flexDirection: "row" },
  pane: { flex: 1 },
  previewPane: { backgroundColor: color.canvas },
  formWide: { padding: space.xxl, paddingBottom: 96 },
  formNarrow: { padding: space.lg, paddingBottom: space.xxxl },
  form: { width: "100%", maxWidth: 640, alignSelf: "center", gap: space.xxl },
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
