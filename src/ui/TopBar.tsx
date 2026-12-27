import type { ReactNode } from "react";
import { useI18n } from "@/i18n";
import { Button } from "./Button";
import { StyleSheet, View } from "./primitives";
import { Text } from "./Text";
import { color, space } from "./theme";

type TopBarProps = {
  title: string;
  onBack: () => void;
  /** Under the title. */
  status?: ReactNode;
  /** At the other end. */
  children?: ReactNode;
};

/** Above a task that has the whole screen, without the menu: the way back, and what it is. */
export function TopBar({ title, onBack, status, children }: TopBarProps) {
  const { t } = useI18n();
  return (
    <View style={styles.bar}>
      <Button small kind="ghost" icon="chevron-left" label={t.common.back} onPress={onBack} />
      <View style={styles.title}>
        <Text variant="heading" level={1} lines={1}>
          {title}
        </Text>
        {status}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  title: { flex: 1, minWidth: 0 },
});
