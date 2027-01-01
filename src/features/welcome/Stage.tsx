import { type ReactNode, useEffect, useState } from "react";
import { keepFocusInSight } from "@/lib/fields";
import { useWide } from "@/lib/hooks";
import { CanvasTop } from "@/ui/CanvasTop";
import { InSight, useKeyboardOpen } from "@/ui/InSight";
import { Logo } from "@/ui/Logo";
import { morph, MotionView, TIME, useStill } from "@/ui/motion";
import { Image, ScrollView, StyleSheet, View } from "@/ui/primitives";
import { color, SAFE_TOP, space, TAB_BAR } from "@/ui/theme";
import { PHOTOS } from "./photos";
import { BAR, photoAbove, photoBeside, type Place, ROOMY } from "./stage";

/** Of a wide screen, for the photo. */
const HALF = 0.46;

/**
 * A photo over a question, and beside it on a wide screen. What is in the page decides how big
 * the photo is, so with the keyboard open it gets out of the way without being cut. There is
 * nothing behind it, so the page does not start with a night.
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
  const [read, setRead] = useState(false);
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
  const more = screen !== null && above !== null && content! > screen.height - above.taken - dock!;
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
      <CanvasTop />
      <View
        style={[styles.all, wide && styles.beside]}
        onLayout={({ nativeEvent }) => {
          const { width, height } = nativeEvent.layout;
          setScreen({ width, height });
        }}
      >
        <View
          style={[
            styles.top,
            wide ? { width: half } : { height: above?.taken ?? BAR },
            !wide && more && read && styles.overTop,
            moves,
          ]}
        >
          <View style={styles.bar}>
            <Logo />
            {wide || alone ? null : (
              <MotionView initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={styles.barEnd}>
                {bar}
              </MotionView>
            )}
          </View>
          {place ? <Photo step={step} place={place} moves={moves} /> : null}
        </View>
        <View style={styles.asked}>
          {wide ? <View style={styles.corners}>{bar}</View> : null}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrolled}
            scrollEventThrottle={16}
            onScroll={({ nativeEvent }) => setRead(nativeEvent.contentOffset.y > 1)}
          >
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
      </MotionView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: SAFE_TOP as never, backgroundColor: color.canvas },
  all: { flex: 1 },
  beside: { flexDirection: "row" },
  top: { zIndex: 2, borderBottomWidth: 1, borderColor: "transparent" },
  overTop: { borderColor: color.lineStrong },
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
  frame: { flex: 1, overflow: "hidden", backgroundColor: color.sunken },
  photo: { position: "absolute", inset: 0 },
  image: { width: "100%", height: "100%" },
  // One pushes the other out. Mixed, two faces would be on top of each other.
  shown: { transform: [{ translateX: "0%" }] },
  before: { transform: [{ translateX: "-100%" }] },
  after: { transform: [{ translateX: "100%" }] },
  asked: { flex: 1, minWidth: 0 },
  // What gets the focus does not stop against the photo or the buttons.
  scroll: { flex: 1, scrollPaddingTop: space.lg, scrollPaddingBottom: space.lg } as object,
  scrolled: { flexGrow: 1 },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: space.lg,
    paddingTop: space.xs,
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
