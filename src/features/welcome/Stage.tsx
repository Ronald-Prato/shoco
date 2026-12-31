import { type ReactNode, useEffect, useState } from "react";
import { keepFocusInSight } from "@/lib/fields";
import { useWide } from "@/lib/hooks";
import { SWEEP } from "@/ui/Head";
import { InSight, useKeyboardOpen } from "@/ui/InSight";
import { Logo } from "@/ui/Logo";
import { morph, MotionView, TIME, useStill } from "@/ui/motion";
import { Image, ScrollView, StyleSheet, View } from "@/ui/primitives";
import Svg, { Path } from "@/ui/svg";
import { color, onNight, SAFE_TOP, space, TAB_BAR } from "@/ui/theme";
import { PHOTOS } from "./photos";
import { BAR, photoAbove, photoBeside, type Place, ROOMY } from "./stage";

/** Of a wide screen, for the photo. */
const HALF = 0.46;

/**
 * A photo over a question, and beside it on a wide screen. What is in the page decides how big
 * the photo is, so with the keyboard open it gets out of the way without being cut.
 */
export function Stage({
  step,
  bar,
  actions,
  children,
}: {
  /** From 0. */
  step: number;
  /** At the end of the bar. */
  bar: ReactNode;
  /** The way back and the way on, always in sight. */
  actions: ReactNode;
  children: ReactNode;
}) {
  const wide = useWide();
  const still = useStill();
  const typing = useKeyboardOpen();
  const [screen, setScreen] = useState<{ width: number; height: number } | null>(null);
  const [content, setContent] = useState<number | null>(null);
  const [dock, setDock] = useState<number | null>(null);
  const moves = still ? null : morph;
  const { aspect } = PHOTOS[step]!;

  const height = screen?.height;
  useEffect(() => {
    // Once the photo has made room.
    const timer = setTimeout(keepFocusInSight, still ? 0 : TIME.morph * 1000);
    return () => clearTimeout(timer);
  }, [height, still]);

  const above =
    screen && content !== null && dock !== null
      ? photoAbove({ ...screen, needed: content + dock, typing }, aspect)
      : null;
  const half = screen ? Math.round(screen.width * HALF) : 0;
  const place = wide ? screen && photoBeside({ ...screen, width: half }, aspect) : above?.place;
  /** The questions go on behind the buttons. */
  const more = screen !== null && above !== null && content! > screen.height - above.night - dock!;
  /** A small photo takes the place of the rest of the bar when there is not enough for both. */
  const alone = !wide && above?.small === true && screen!.width < ROOMY;

  const buttons = (
    <View
      onLayout={({ nativeEvent }) => setDock(nativeEvent.layout.height)}
      style={wide ? styles.under : [styles.dock, more && styles.over]}
    >
      {actions}
    </View>
  );
  return (
    <InSight style={styles.page}>
      <View
        style={[styles.all, wide && styles.beside]}
        onLayout={({ nativeEvent }) => {
          const { width, height } = nativeEvent.layout;
          setScreen({ width, height });
        }}
      >
        <View
          {...onNight}
          style={[
            styles.night,
            wide ? { width: half } : [styles.curved, { height: above?.night ?? BAR }],
            moves,
          ]}
        >
          <View aria-hidden style={styles.glow} />
          <View style={styles.bar}>
            <Logo />
            {wide || alone ? null : (
              <MotionView initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={styles.barEnd}>
                {bar}
              </MotionView>
            )}
          </View>
          {place ? <Photo step={step} place={place} moves={moves} /> : null}
          {wide ? null : (
            <Svg width={SWEEP} height={SWEEP + 1} aria-hidden style={styles.corner}>
              <Path
                d={`M0 0H${SWEEP}V${SWEEP + 1}A${SWEEP} ${SWEEP} 0 0 0 0 1Z`}
                fill={color.night}
              />
            </Svg>
          )}
        </View>
        <View style={styles.sheet}>
          {wide ? <View style={styles.corners}>{bar}</View> : null}
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrolled}>
            <View
              role="main"
              onLayout={({ nativeEvent }) => setContent(nativeEvent.layout.height)}
              style={[styles.content, wide && styles.contentWide]}
            >
              {children}
              {wide ? buttons : null}
            </View>
          </ScrollView>
          {wide ? null : buttons}
        </View>
      </View>
    </InSight>
  );
}

/** They are all there from the start, one over the other, so the next one never has to load. */
function Photo({ step, place, moves }: { step: number; place: Place; moves: object | null }) {
  const round = Math.min(place.width, place.height) / 2;
  return (
    <View testID="step-photo" style={[styles.place, place, moves]}>
      <MotionView
        aria-hidden
        initial={{ opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: TIME.morph }}
        style={styles.fill}
      >
        <View style={[styles.frame, { borderRadius: round }, moves]}>
          {PHOTOS.map(({ name, source }, index) => (
            <View
              key={name}
              style={[
                styles.photo,
                index === step ? styles.shown : index < step ? styles.before : styles.after,
                moves,
              ]}
            >
              <Image source={source} resizeMode="cover" fadeDuration={0} style={styles.image} />
            </View>
          ))}
        </View>
        <View style={[styles.rim, { borderRadius: round + 5 }, moves]} />
      </MotionView>
    </View>
  );
}

const styles = StyleSheet.create({
  // The night goes on behind the bar of the phone.
  page: { paddingTop: SAFE_TOP as never, backgroundColor: color.night },
  all: { flex: 1, backgroundColor: color.canvas },
  beside: { flexDirection: "row" },
  night: { zIndex: 2, backgroundColor: color.night },
  curved: { borderBottomLeftRadius: SWEEP },
  glow: {
    position: "absolute",
    inset: 0,
    borderBottomLeftRadius: SWEEP,
    backgroundImage: color.nightGlow,
  } as object,
  corner: { position: "absolute", top: "100%", right: 0, marginTop: -1 },
  bar: {
    height: BAR,
    paddingHorizontal: space.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  barEnd: { flexDirection: "row", alignItems: "center", gap: space.sm },
  corners: {
    height: BAR,
    paddingHorizontal: space.xl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: space.sm,
  },
  place: { position: "absolute" },
  fill: { flex: 1 },
  frame: { flex: 1, overflow: "hidden", backgroundColor: color.nightRaised },
  // The line around the photo of the way in, on a phone.
  rim: { position: "absolute", inset: -5, borderWidth: 2, borderColor: color.sun },
  photo: { position: "absolute", inset: 0 },
  image: { width: "100%", height: "100%" },
  // One pushes the other out. Mixed, two faces would be on top of each other.
  shown: { transform: [{ translateX: "0%" }] },
  before: { transform: [{ translateX: "-100%" }] },
  after: { transform: [{ translateX: "100%" }] },
  sheet: { flex: 1, minWidth: 0 },
  // What gets the focus does not stop under the curve or against the buttons.
  scroll: { flex: 1, scrollPaddingTop: SWEEP, scrollPaddingBottom: space.lg } as object,
  scrolled: { flexGrow: 1 },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: space.lg,
    paddingTop: space.xl,
    paddingBottom: space.sm,
  },
  contentWide: { maxWidth: 520, marginVertical: "auto", paddingBottom: BAR },
  dock: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    flexDirection: "row",
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopWidth: 1,
    borderColor: "transparent",
    paddingBottom: TAB_BAR.bottom as never,
  },
  over: { borderColor: color.lineStrong },
  under: { flexDirection: "row", paddingTop: space.xl },
});
