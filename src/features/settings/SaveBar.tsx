import { View } from "react-native";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";

export function SaveBar({
  changed,
  saving,
  onSave,
  blocked = false,
}: {
  changed: boolean;
  saving: boolean;
  onSave: () => void;
  blocked?: boolean;
}) {
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.lg }}>
      <Button
        label={t.common.save}
        onPress={onSave}
        loading={saving}
        disabled={!changed || blocked}
      />
      {changed ? <Text tone="muted">{t.settings.unsaved}</Text> : null}
    </View>
  );
}
