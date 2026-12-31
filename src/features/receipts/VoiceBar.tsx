import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "@/ui/primitives";
import { useI18n } from "@/i18n";
import { IconButton } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { MotionView, press, Rise } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { PAPER_WIDTH } from "./Paper";
import type { VoiceNote } from "./useVoiceNote";

const BARS = 28;
const STEP = 90;

/** Takes the place of the buttons while a note is recorded and read. */
export function VoiceBar({ voice, hint }: { voice: VoiceNote; hint: string }) {
  const { t } = useI18n();
  const v = t.voice;
  const { phase } = voice;
  return (
    <Rise style={styles.frame}>
      <View style={styles.bar} role="group" aria-label={v.button}>
        <IconButton icon="x" label={v.cancel} onPress={voice.cancel} />
        {phase === "recording" ? (
          <Waves level={voice.level} cost={voice.cost} />
        ) : (
          <View style={styles.status}>
            <ActivityIndicator size="small" color={color.sun} />
            <Text variant="strong" tone="onDark" live>
              {phase === "working" ? v.working : v.starting}
            </Text>
          </View>
        )}
        {phase === "recording" ? (
          <Pressable
            {...press("icon")}
            role="button"
            aria-label={v.send}
            onPress={voice.send}
            style={styles.send}
          >
            <Icon name="arrow-up" size={22} tint={color.onSun} />
          </Pressable>
        ) : null}
      </View>
      <Text variant="small" tone="muted" align="center">
        {phase === "working" ? v.privacy : `${hint} ${v.privacy}`}
      </Text>
    </Rise>
  );
}

/** For how long it has been recording, how loud it was, moving to the left, and what it costs. */
function Waves({ level, cost }: Pick<VoiceNote, "level" | "cost">) {
  const { t } = useI18n();
  const [levels, setLevels] = useState<readonly number[]>(() => Array(BARS).fill(0));
  const [steps, setSteps] = useState(0);
  const [credits, setCredits] = useState(1);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      setLevels((before) => [...before.slice(1), level()]);
      setSteps(Math.floor((Date.now() - started) / 1000));
      setCredits(cost());
    }, STEP);
    return () => clearInterval(timer);
  }, [level, cost]);
  const time = `${Math.floor(steps / 60)}:${String(steps % 60).padStart(2, "0")}`;
  return (
    <>
      <MotionView
        style={styles.dot}
        animate={{ opacity: [1, 0.3, 1] }}
        transition={{ duration: 1.4, repeat: Infinity }}
      />
      <Text variant="strong" tone="onDark" style={styles.time}>
        {time}
      </Text>
      <View style={styles.waves} aria-hidden>
        {levels.map((value, index) => (
          <View key={index} style={[styles.wave, { height: 3 + value * 25 }]} />
        ))}
      </View>
      <Text variant="small" tone="onDark">
        {t.credits.count(credits)}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  frame: { width: "100%", maxWidth: PAPER_WIDTH, alignSelf: "center", gap: space.sm },
  bar: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.panel,
  },
  status: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.sm },
  dot: { width: 9, height: 9, borderRadius: radius.pill, backgroundColor: color.danger },
  time: { minWidth: 36, fontVariant: ["tabular-nums"] },
  waves: {
    flex: 1,
    minWidth: 0,
    height: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  wave: {
    width: 3,
    borderRadius: radius.pill,
    backgroundColor: color.sun,
    // From one level to the next, with no stop in between.
    transitionProperty: "height",
    transitionDuration: `${STEP}ms`,
  } as object,
  send: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.sun,
  },
});
