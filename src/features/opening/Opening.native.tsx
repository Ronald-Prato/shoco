import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedProps } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { type Frames, FrameView, type Pose, useFrames, useStill } from "@/ui/motion.native";
import { font } from "@/ui/theme";
import {
  CLOSE,
  EYES,
  type Flight,
  flightAt,
  GROUND,
  OPENING_SECONDS,
  PIVOT,
  type Place,
  placeOn,
  PUPIL,
  RESTS_SECONDS,
} from "./flight";
import { isAwaited, openingIsOver } from "./handover";

/** The same in both themes. The night is also the screen of the system before it, in app.json. */
const NIGHT = "#0a1d33";
const SUN = "#ffc93c";
const WHITE = "#ffffff";
const GLOW = "radial-gradient(circle closest-side, #1f5f86 0%, rgba(31, 95, 134, 0) 100%)";
const SHINE = "linear-gradient(180deg, #ffe7a3 0%, rgba(255, 201, 60, 0) 50%, #dc9a12 100%)";

/** The next screen is the same colour, so there is nothing to fade. */
SplashScreen.setOptions({ duration: 0, fade: false });

/** Over the app while it gets ready. `named` when there is a font to write its name with. */
export function Opening({ named }: { named: boolean }) {
  const still = useStill();
  const [place, setPlace] = useState<Place | null>(null);
  const [over, setOver] = useState(still);
  const end = useCallback(() => setOver(true), []);
  useEffect(() => {
    if (over) openingIsOver();
  }, [over]);
  if (over) return null;
  return (
    <View
      aria-hidden
      style={[styles.all, styles.over]}
      onLayout={({ nativeEvent }) => {
        // Turning the phone does not start it again.
        if (place) return;
        setPlace(placeOn(nativeEvent.layout.width, nativeEvent.layout.height));
      }}
    >
      {place ? <Scene place={place} named={named} onEnd={end} /> : null}
    </View>
  );
}

const one =
  (name: "all" | "glow" | "sun" | "shine" | "disc" | "shadow" | "bird" | "brow" | "beak") =>
  (flight: Flight): Pose => {
    "worklet";
    return flight[name];
  };
const many =
  (name: "eyes" | "pupils" | "letters", index: number) =>
  (flight: Flight): Pose => {
    "worklet";
    return flight[name][index]!;
  };
const POSES = {
  all: one("all"),
  glow: one("glow"),
  sun: one("sun"),
  shine: one("shine"),
  disc: one("disc"),
  shadow: one("shadow"),
  bird: one("bird"),
  brow: one("brow"),
  beak: one("beak"),
  eyes: EYES.map((_, index) => many("eyes", index)),
  pupils: EYES.map((_, index) => many("pupils", index)),
  letters: [..."Shoco"].map((_, index) => many("letters", index)),
};

function Scene({ place, named, onEnd }: { place: Place; named: boolean; onEnd: () => void }) {
  const [running, setRunning] = useState(false);
  const frames = useFrames(
    useCallback(
      (seconds: number) => {
        "worklet";
        return flightAt(place, seconds);
      },
      [place],
    ),
    { seconds: OPENING_SECONDS, running, onEnd },
  );
  useEffect(() => {
    if (!running) return;
    // A page that is not ready yet finds the opening fading, or gone.
    const rest = setTimeout(() => {
      if (isAwaited()) onEnd();
    }, RESTS_SECONDS * 1000);
    return () => clearTimeout(rest);
  }, [running, onEnd]);
  const { unit, left, top, sun } = place;
  const at = useMemo(() => {
    const round = (x: number, y: number, radius: number) => ({
      position: "absolute" as const,
      left: x - radius,
      top: y - radius,
      width: 2 * radius,
      height: 2 * radius,
      borderRadius: radius,
    });
    return {
      glow: round(16 * unit, 15 * unit, 2.5 * sun),
      disc: round(16 * unit, 15 * unit, sun),
      pupils: EYES.map((eye) => round(eye.pupilX * unit, eye.pupilY * unit, PUPIL * unit)),
    };
  }, [unit, sun]);
  return (
    <FrameView
      frames={frames}
      pose={POSES.all}
      style={styles.all}
      // Only now is there something of ours on the screen.
      onLayout={() => {
        SplashScreen.hide();
        setRunning(true);
      }}
    >
      <View style={{ position: "absolute", left, top, width: 32 * unit, height: 32 * unit }}>
        <FrameView
          frames={frames}
          pose={POSES.glow}
          style={[at.glow, { backgroundImage: GLOW } as object]}
        />
        <FrameView
          frames={frames}
          pose={POSES.sun}
          style={[StyleSheet.absoluteFill, { transformOrigin: ["50%", GROUND * unit, 0] }]}
        >
          {EYES.map((eye, index) => (
            <FrameView
              key={eye.x}
              frames={frames}
              pose={POSES.eyes[index]!}
              style={[at.disc, { backgroundColor: SUN }]}
            >
              <FrameView
                frames={frames}
                pose={POSES.shine}
                style={[
                  StyleSheet.absoluteFill,
                  { borderRadius: sun, backgroundImage: SHINE } as object,
                ]}
              />
            </FrameView>
          ))}
          <FrameView frames={frames} pose={POSES.disc} style={[at.disc, { overflow: "hidden" }]}>
            <Wings
              frames={frames}
              pose={POSES.shadow}
              unit={unit}
              size={CLOSE}
              x={sun}
              y={sun}
              fill="#dc9a12"
            />
          </FrameView>
          {EYES.map((eye, index) => (
            <FrameView
              key={eye.x}
              frames={frames}
              pose={POSES.pupils[index]!}
              style={[at.pupils[index]!, { backgroundColor: NIGHT }]}
            />
          ))}
        </FrameView>
        <FrameView
          frames={frames}
          pose={POSES.beak}
          style={{
            position: "absolute",
            left: 14.2 * unit,
            top: 19.2 * unit,
            transformOrigin: "50% 0%",
          }}
        >
          <Svg width={3.6 * unit} height={4.4 * unit} viewBox="0 0 3.6 4.4">
            <Path d="M0 0H3.6L1.8 4.4Z" fill={WHITE} />
          </Svg>
        </FrameView>
        {(
          [
            [POSES.bird, CLOSE],
            [POSES.brow, 1],
          ] as const
        ).map(([pose, size]) => (
          <Wings
            key={size}
            frames={frames}
            pose={pose}
            unit={unit}
            size={size}
            x={PIVOT.x * unit}
            y={PIVOT.y * unit}
            fill={WHITE}
          />
        ))}
        {named ? <Name frames={frames} unit={unit} /> : null}
      </View>
    </FrameView>
  );
}

const MovingPath = Animated.createAnimatedComponent(Path);
/** What a beat of the wings takes, around the point they turn on. */
const WINGS = { width: 24, height: 16 };

/** The wings around a point, drawn `size` times as large as the brow. */
function Wings({
  frames,
  pose,
  unit,
  size,
  x,
  y,
  fill,
}: {
  frames: Frames<Flight>;
  pose: (flight: Flight) => Pose;
  unit: number;
  size: number;
  x: number;
  y: number;
  fill: string;
}) {
  const beating = useAnimatedProps(() => ({ d: frames.get().wings }));
  const width = WINGS.width * unit * size;
  const height = WINGS.height * unit * size;
  return (
    <FrameView
      frames={frames}
      pose={pose}
      style={{ position: "absolute", left: x - width / 2, top: y - height / 2, width, height }}
    >
      <Svg
        width={width}
        height={height}
        viewBox={`${PIVOT.x - WINGS.width / 2} ${PIVOT.y - WINGS.height / 2} ${WINGS.width} ${WINGS.height}`}
      >
        <MovingPath animatedProps={beating} fill={fill} />
      </Svg>
    </FrameView>
  );
}

/** It comes up letter by letter, into a window as tall as itself. */
function Name({ frames, unit }: { frames: Frames<Flight>; unit: number }) {
  const size = 4.2 * unit;
  return (
    <View style={[styles.name, { top: 25.55 * unit, height: 4.9 * unit }]}>
      {[..."Shoco"].map((letter, index) => (
        <FrameView key={index} frames={frames} pose={POSES.letters[index]!}>
          <Text
            allowFontScaling={false}
            style={[
              styles.letter,
              { fontSize: size, lineHeight: 4.9 * unit, letterSpacing: -0.02 * size },
            ]}
          >
            {letter}
          </Text>
        </FrameView>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { position: "absolute", inset: 0, backgroundColor: NIGHT, overflow: "hidden" },
  // Android sorts by it what is in the pages together with this.
  over: { zIndex: 100 },
  name: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    overflow: "hidden",
  },
  letter: { fontFamily: font.bold, color: WHITE, includeFontPadding: false },
});
