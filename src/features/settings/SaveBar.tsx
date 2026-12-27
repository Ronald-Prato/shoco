import { type ComponentRef, useEffect, useRef } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { useI18n } from "@/i18n";
import { keepFocusInSight } from "@/lib/fields";
import { useLeaveGuard } from "@/lib/leaveGuard";
import { useLate } from "@/lib/online";
import { Button } from "@/ui/Button";
import { ConflictNotice, type FieldNames } from "@/ui/ConflictNotice";
import { LeaveDialog } from "@/ui/LeaveDialog";
import { Rise, useFarewell } from "@/ui/motion";
import { PageDock } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import type { SettingsForm } from "./useSettingsForm";

/**
 * Nothing in the settings is saved until this bar says so. It stays below the page while
 * there are changes, and asks before leaving would lose them.
 */
export function SaveBar<Value extends object>({
  form,
  names,
  blocked = false,
}: {
  form: SettingsForm<Value>;
  /** For the fields that another window changed too. */
  names: FieldNames<Value>;
  /** Something in the form has to be corrected first. */
  blocked?: boolean;
}) {
  const { changed } = form;
  const asking = form.conflicts.length > 0;
  const late = useLate(form.saving);
  const guard = useLeaveGuard(changed);
  // The page gets shorter, maybe by the field that is being edited.
  useEffect(() => {
    if (changed) keepFocusInSight();
  }, [changed, asking]);
  if (!changed) return null;
  return (
    <PageDock>
      {asking ? (
        <ConflictNotice form={form} names={names} />
      ) : (
        <Unsaved form={form} blocked={blocked} late={late} />
      )}
      <LeaveDialog guard={guard} sending={form.saving} />
    </PageDock>
  );
}

function Unsaved<Value extends object>({
  form,
  blocked,
  late,
}: {
  form: SettingsForm<Value>;
  blocked: boolean;
  late: boolean;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const bar = useRef<ComponentRef<typeof View>>(null);
  useFarewell(bar);
  return (
    <Rise ref={bar} from={28} style={styles.bar}>
      <Text variant="strong" tone="onDark" style={styles.text} live>
        {late ? t.common.late : s.unsaved}
      </Text>
      <View style={styles.actions}>
        <Button
          small
          kind="secondary"
          label={s.discard}
          onPress={form.discard}
          disabled={form.saving}
        />
        <Button
          small
          kind="brand"
          label={t.common.save}
          onPress={form.submit}
          loading={form.saving}
          disabled={blocked}
        />
      </View>
    </Rise>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    padding: space.md,
    paddingLeft: space.lg,
    borderRadius: radius.md + 2,
    backgroundColor: color.panel,
  },
  text: { flexShrink: 1 },
  actions: { flexDirection: "row", gap: space.sm, marginLeft: "auto" },
});
