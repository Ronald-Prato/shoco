import { useAuthActions } from "@convex-dev/auth/react";
import { useConvex, useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@convex/_generated/api";
import { forgetUnsent } from "@/features/editor/unsent";
import { SignOutButton } from "@/features/session/SignOutButton";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { saveFile } from "@/lib/browser";
import { useTask, useToday } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { ConfirmDialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";
import { Section } from "@/ui/Section";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { exportRecords, PdfPendingError } from "./exportRecords";

export function AccountSettings() {
  const { t } = useI18n();
  const s = t.settings;
  const me = useQuery(api.users.me);
  const [deleting, setDeleting] = useState(false);
  return (
    <View style={{ maxWidth: 640, gap: space.xxxl }}>
      <Section title={s.account} text={me?.email ?? undefined}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginLeft: -space.md }}>
          <LanguageSwitch />
          <SignOutButton />
        </View>
      </Section>
      <Records />
      <Section title={s.legal}>
        <View style={{ flexDirection: "row", gap: space.xl }}>
          <TextLink href="/terms">{t.landing.terms}</TextLink>
          <TextLink href="/privacy">{t.landing.privacy}</TextLink>
        </View>
      </Section>
      <Section title={s.delete} text={s.deleteText}>
        <View style={{ alignItems: "flex-start" }}>
          <Button kind="danger" label={s.delete} onPress={() => setDeleting(true)} />
        </View>
      </Section>
      {deleting ? <DeleteAccount onClose={() => setDeleting(false)} /> : null}
    </View>
  );
}

function Records() {
  const { t } = useI18n();
  const s = t.settings;
  const { notify } = useToast();
  const convex = useConvex();
  const today = useToday();
  const [progress, setProgress] = useState(0);
  const [run, busy] = useTask(async () => {
    setProgress(0);
    try {
      saveFile(await exportRecords(convex, setProgress), `shoco-${today}.zip`);
      notify(s.exportDone);
    } catch (error) {
      if (!(error instanceof PdfPendingError)) throw error;
      notify(s.exportPending);
    }
  });
  return (
    <Section title={s.records} text={s.recordsText}>
      <View style={{ alignItems: "flex-start", gap: space.sm }}>
        <Button kind="secondary" icon="download" label={s.export} onPress={run} loading={busy} />
        {busy ? (
          <Text variant="small" tone="muted" live>
            {s.exporting(progress)}
          </Text>
        ) : null}
      </View>
    </Section>
  );
}

function DeleteAccount({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const s = t.settings;
  const { notify } = useToast();
  const { signOut } = useAuthActions();
  const remove = useMutation(api.account.remove);
  const [word, setWord] = useState("");
  const [confirm, busy] = useTask(async () => {
    await remove();
    forgetUnsent();
    notify(s.deleted);
    // The session is already gone on the server. This forgets it here too.
    await signOut();
  });
  return (
    <ConfirmDialog
      visible
      danger
      title={s.deleteTitle}
      confirmLabel={s.delete}
      onClose={onClose}
      onConfirm={confirm}
      loading={busy}
      disabled={word.trim().toUpperCase() !== s.deleteWord}
    >
      <Text>{s.deleteWarning}</Text>
      <TextField
        label={s.deleteConfirm(s.deleteWord)}
        value={word}
        onChangeText={setWord}
        autoCapitalize="characters"
        autoComplete="off"
      />
    </ConfirmDialog>
  );
}
