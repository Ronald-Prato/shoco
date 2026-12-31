import { useI18n } from "@/i18n";
import type { WebState } from "@/ui/Button";
import { press } from "@/ui/motion";
import { Pressable, StyleSheet } from "@/ui/primitives";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import type { Credits } from "./useCredits";

/** What is left, next to the microphone that spends it. It opens the explanation. */
export function CreditsLine({ credits, onPress }: { credits: Credits; onPress: () => void }) {
  const { t } = useI18n();
  const { left, few } = credits;
  return (
    <Pressable {...press()} role="button" onPress={onPress} style={styles.line}>
      {({ hovered }: WebState) => (
        <Text
          variant="small"
          tone={left === 0 ? "danger" : "muted"}
          style={[few && left > 0 && styles.few, hovered && styles.hovered]}
        >
          {left === 0 ? t.credits.none : t.credits.forNotes(left)}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: {
    alignSelf: "center",
    paddingVertical: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
  },
  few: { color: color.sunText },
  hovered: { textDecorationLine: "underline" },
});
