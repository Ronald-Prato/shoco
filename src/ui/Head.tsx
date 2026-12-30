import type { Href } from "expo-router";
import { type ReactNode, useMemo, useState } from "react";
import { measure } from "@shared/invoice/text";
import { useWide } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { IconButton } from "./Button";
import { type Collapse, type Fold, FoldingView, PinnedView, unfold } from "./collapse";
import { FrameView, type MotionViewProps, type Pose, Rise } from "./motion";
import { StyleSheet, View } from "./primitives";
import Svg, { Path } from "./svg";
import { Text } from "./Text";
import { color, space, type } from "./theme";

/** What is left of the night when the page is read down. */
export const BAR = 60;
/** The radius of the curve between the night and the sheet, before it folds. */
export const SWEEP = 40;
const SWEEP_WIDE = 56;
/** And after it. */
const TIGHT = 20;
/** Of the title in the bar. */
const SMALL_TITLE = 19;
/** A long name gets smaller down to this, and then takes a second line. */
const SMALLEST_TITLE = 20;

/** From 0, open, to 1, folded. */
const folded = ({ y, end }: Fold, over = 1) => {
  "worklet";
  return Math.min(1, y / Math.max(48, end * over));
};
const leaving = (fold: Fold): Pose => {
  "worklet";
  const gone = folded(fold, 0.75);
  return { opacity: 1 - gone, scaleX: 1 - 0.04 * gone, scaleY: 1 - 0.04 * gone };
};

/** The light behind the sheet goes out, so the bar is as plain as the one of the phone. */
const setting = (fold: Fold): Pose => {
  "worklet";
  return { opacity: 1 - folded(fold, 0.5) };
};

/** What leaves goes under the bar, not through its title. */
const covering = ({ y }: Fold): Pose => {
  "worklet";
  return { opacity: Math.min(1, y / 20) };
};

export type Back = { label?: string } & (
  { href: Href; onPress?: undefined } | { onPress: () => void; href?: undefined }
);

export type HeadProps = {
  title: string;
  /** Takes the place of the title in the bar, such as the logo. The title goes under it. */
  brand?: ReactNode;
  /** The title is already among the children, as large as they want it. */
  titled?: boolean;
  /** Next to the title, to where this page comes from. */
  back?: Back;
  /** At the other end. They stay in sight while the page is read. */
  actions?: ReactNode;
  /** Right under the title. */
  text?: string;
  status?: ReactNode;
  /** Under all of that: the sections of the page, or what matters most in it. */
  children?: ReactNode;
  /** A task has a smaller title from the start. */
  compact?: boolean;
  arrival?: MotionViewProps;
  /** As wide as what is on the sheet, so that both start at the same line. */
  width?: number | "all";
};

/**
 * The night at the top of every page. While the page is read down it folds into a bar: the
 * title gets smaller, what is under it goes, and the curve over the sheet tightens.
 */
export function Head({
  collapse,
  title,
  brand,
  titled = false,
  back,
  actions,
  text,
  status,
  children,
  compact = false,
  arrival,
  width = 1080,
}: HeadProps & { collapse: Collapse }) {
  const { t } = useI18n();
  const wide = useWide();
  const { frames } = collapse;
  const sweep = wide ? SWEEP_WIDE : SWEEP;
  const side = !wide ? space.lg : width === "all" ? space.xxl : space.xxxl;
  const frame = [
    styles.frame,
    { paddingHorizontal: side, maxWidth: width === "all" ? "100%" : width + 2 * side } as const,
  ];
  const curve = useMemo(
    () => ({
      plate: (fold: Fold): Pose => {
        "worklet";
        return { sweep: sweep + (TIGHT - sweep) * folded(fold) };
      },
      corner: (fold: Fold): Pose => {
        "worklet";
        const scale = 1 + (TIGHT / sweep - 1) * folded(fold);
        return { scaleX: scale, scaleY: scale };
      },
    }),
    [sweep],
  );
  const heading = (
    <Title collapse={collapse} size={compact ? 21 : wide ? 32 : 28} status={status}>
      {title}
    </Title>
  );
  const under = Boolean(brand || text || children);
  return (
    <FoldingView collapse={collapse}>
      {/* Where the page bounces at its top. */}
      <View aria-hidden style={styles.beyond} />
      <FrameView aria-hidden frames={frames} pose={curve.plate} style={styles.plate}>
        <FrameView frames={frames} pose={setting} style={styles.glow}>
          {null}
        </FrameView>
      </FrameView>
      <FrameView
        aria-hidden
        frames={frames}
        pose={curve.corner}
        style={[styles.corner, { width: sweep, height: sweep + 1 }]}
      >
        <Svg width={sweep} height={sweep + 1} aria-hidden>
          <Path d={`M0 0H${sweep}V${sweep + 1}A${sweep} ${sweep} 0 0 0 0 1Z`} fill={color.night} />
        </Svg>
      </FrameView>
      <PinnedView collapse={collapse}>
        <FrameView aria-hidden frames={frames} pose={covering} style={styles.cover}>
          {null}
        </FrameView>
        <View style={[frame, styles.bar]}>
          {back ? (
            <IconButton
              framed
              icon="chevron-left"
              label={back.label ?? t.common.back}
              href={back.href}
              onPress={back.onPress}
            />
          ) : null}
          {brand ? (
            <View style={styles.brand}>{brand}</View>
          ) : (
            <Rise {...arrival} style={styles.title}>
              {heading}
            </Rise>
          )}
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
      </PinnedView>
      {under ? (
        <FrameView frames={frames} pose={leaving} onFocus={unfold} style={styles.leaving}>
          <Rise order={1} {...arrival} style={[frame, styles.under]}>
            {(brand && !titled) || text ? (
              <View>
                {brand && !titled ? heading : null}
                {text ? <Text tone="muted">{text}</Text> : null}
              </View>
            ) : null}
            {children}
          </Rise>
        </FrameView>
      ) : (
        <View style={styles.end} />
      )}
    </FoldingView>
  );
}

/** On one line while it fits. It ends in the bar, small. */
function Title({
  collapse,
  size: natural,
  status,
  children,
}: {
  collapse: Collapse;
  size: number;
  status?: ReactNode;
  children: string;
}) {
  const [room, setRoom] = useState<number | null>(null);
  const fits = room === null ? 1 : room / measure(children, "sans", "bold", natural);
  const size = Math.max(SMALLEST_TITLE, Math.floor(natural * Math.min(1, fits)));
  const shrinking = useMemo(
    () =>
      (fold: Fold): Pose => {
        "worklet";
        const scale = 1 + (Math.min(1, SMALL_TITLE / size) - 1) * folded(fold);
        return { scaleX: scale, scaleY: scale };
      },
    [size],
  );
  return (
    <FrameView
      frames={collapse.frames}
      pose={shrinking}
      style={styles.shrinking}
      onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)}
    >
      <Text
        level={1}
        lines={2}
        style={[
          type.title,
          { fontSize: size, lineHeight: Math.round(size * 1.18), letterSpacing: -0.025 * size },
        ]}
      >
        {children}
      </Text>
      {status}
    </FrameView>
  );
}

const styles = StyleSheet.create({
  frame: { width: "100%", alignSelf: "center" },
  beyond: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: "100%",
    height: 800,
    // Without a gap of a fraction of a pixel, which would show as a line.
    marginBottom: -1,
    backgroundColor: color.night,
  },
  plate: {
    position: "absolute",
    inset: 0,
    overflow: "hidden",
    backgroundColor: color.night,
  },
  // It has gone out before the top, where the night goes on behind the bar of the phone.
  glow: { position: "absolute", inset: 0, backgroundImage: color.nightGlow } as object,
  cover: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: BAR,
    // Folded, it is all there is of the night, and it has the same curve.
    borderBottomLeftRadius: TIGHT,
    backgroundColor: color.night,
  },
  corner: {
    position: "absolute",
    top: "100%",
    right: 0,
    marginTop: -1,
    transformOrigin: "top right",
  },
  bar: { minHeight: BAR, flexDirection: "row", alignItems: "center", gap: space.md },
  brand: { flex: 1, minWidth: 0, alignItems: "flex-start" },
  title: { flex: 1, minWidth: 0 },
  shrinking: { transformOrigin: "left center" },
  actions: { flexDirection: "row", alignItems: "center", gap: space.sm },
  leaving: { transformOrigin: "top left" },
  under: { gap: space.lg, paddingTop: space.xs, paddingBottom: space.xl - 4 },
  end: { height: space.md },
});
