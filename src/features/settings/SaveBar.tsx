import { StyleSheet, View } from "react-native";
import { useI18n } from "@/i18n";
import { useLeaveGuard } from "@/lib/leaveGuard";
import { Button } from "@/ui/Button";
import { ConfirmDialog } from "@/ui/Dialog";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import type { SettingsForm } from "./useSettingsForm";

/**
 * Nothing in the settings is saved until this bar says so. It stays in view while
 * there are changes, and asks before a link would lose them.
 */
export function SaveBar({
  form,
  blocked = false,
}: {
  form: Pick<SettingsForm<unknown>, "changed" | "saving" | "submit" | "discard">;
  /** Something in the form has to be corrected first. */
  blocked?: boolean;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const guard = useLeaveGuard(form.changed);
  if (!form.changed) return null;
  return (
    <View style={styles.bar}>
      <Text variant="strong" tone="inverse" style={styles.text} live>
        {s.unsaved}
      </Text>
      <View style={styles.actions}>
        <Button small kind="secondary" label={s.discard} onPress={form.discard} />
        <Button
          small
          kind="brand"
          label={t.common.save}
          onPress={form.submit}
          loading={form.saving}
          disabled={blocked}
        />
      </View>
      <ConfirmDialog
        visible={guard.asking}
        title={s.leaveTitle}
        confirmLabel={s.leave}
        danger
        onClose={guard.stay}
        onConfirm={guard.leave}
      >
        <Text>{s.leaveText}</Text>
      </ConfirmDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "sticky" as never,
    bottom: space.lg,
    zIndex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    padding: space.md,
    paddingLeft: space.lg,
    borderRadius: radius.md + 2,
    backgroundColor: color.ink,
    boxShadow: "0 12px 32px rgba(19, 33, 30, 0.24)",
  },
  text: { flexShrink: 1 },
  actions: { flexDirection: "row", gap: space.sm, marginLeft: "auto" },
});
