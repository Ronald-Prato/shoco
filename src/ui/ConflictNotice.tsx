import { View } from "react-native";
import { useI18n } from "@/i18n";
import type { SyncedForm } from "@/lib/useSyncedForm";
import { Button } from "./Button";
import { Notice } from "./Feedback";
import { Text } from "./Text";
import { space } from "./theme";

/**
 * How to name the fields of a form. The value that is saved is shown next to the name:
 * as it is for a text, with its label for an option, and not at all when it says nothing.
 */
export type FieldNames<Value> = Record<
  keyof Value,
  string | { label: string; options?: Partial<Record<string, string>> }
>;

/** Asks which value stays in the fields that this window and another one changed. */
export function ConflictNotice<Value extends object>({
  form,
  names,
}: {
  form: Pick<SyncedForm<Value>, "conflicts" | "baseline" | "keepMine" | "takeSaved">;
  names: FieldNames<Value>;
}) {
  const { t } = useI18n();
  const c = t.conflict;
  // The colour and its code are two fields with one name.
  const fields = new Map(
    form.conflicts.map((key) => {
      const name = names[key];
      const value = form.baseline[key];
      if (typeof name === "string") return [name, value ? String(value) : c.empty];
      return [name.label, name.options?.[String(value)]];
    }),
  );
  return (
    <Notice tone="warning">
      <Text variant="strong" live>
        {c.title}
      </Text>
      <Text>{c.text}</Text>
      {[...fields].map(([label, value]) => (
        <Text key={label} lines={2}>
          {value ? `• ${c.savedValue(label, value.replace(/\s*\n\s*/g, ", "))}` : `• ${label}`}
        </Text>
      ))}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingTop: space.xs }}>
        <Button small kind="secondary" label={c.keepMine} onPress={form.keepMine} />
        <Button small kind="ghost" label={c.takeSaved} onPress={form.takeSaved} />
      </View>
    </Notice>
  );
}
