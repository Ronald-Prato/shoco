import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useOpeningOver } from "@/features/opening/handover";
import { wingsPath } from "@/features/opening/flight";
import { GoogleButton } from "@/features/session/GoogleButton";
import { TestSignIn, testSignInEnabled } from "@/features/session/TestSignIn";
import { useGoogle } from "@/features/session/useGoogle";
import { useI18n } from "@/i18n";
import { type Frames, FrameView, MotionView, type Pose, useStill } from "@/ui/motion.native";
import { Ground } from "@/ui/primitives.native";
import { font } from "@/ui/theme";
import photo from "../../../assets/sign-in.jpg";
import { COMES_SECONDS, type Gate, gateAt, gateOn, OPENS_SECONDS, type Scene } from "./gate";

/** The same in both themes, as in the opening. */
const NIGHT = "#0a1d33";
const SUN = "#ffc93c";
const WHITE = "#ffffff";
/** The sky is bright behind a white logo. */
const SHADE = "linear-gradient(180deg, rgba(10, 29, 51, 0.4) 0%, rgba(10, 29, 51, 0) 34%)";

/** The eyes of the logo: what is behind them shows through the pupils. */
const EYES = [
  "M5 15a5.6 5.6 0 1 0 11.2 0a5.6 5.6 0 1 0-11.2 0ZM8.9 15.4a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0Z",
  "M15.8 15a5.6 5.6 0 1 0 11.2 0a5.6 5.6 0 1 0-11.2 0ZM18.1 15.4a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0Z",
];
/** All in white, there has to be a gap between them and the brow. */
const WHITE_EYES = [
  "M7.4 10.9L15.69 13.92A5.2 5.2 0 1 1 7.4 10.9ZM8.9 15.4a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0Z",
  "M24.6 10.9L16.31 13.92A5.2 5.2 0 1 0 24.6 10.9ZM18.1 15.4a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0Z",
];
/** How far what comes out of the finger goes. */
const RIPPLE = 190;
const BROW = wingsPath({ tip: 0, elbow: 0, body: 0 });
const BEAK = "M14.2 19.2H17.8L16 23.6Z";

const one =
  (name: Exclude<keyof Scene, "frame">) =>
  (scene: Scene): Pose => {
    "worklet";
    return scene[name];
  };
const POSES = {
  photo: one("photo"),
  night: one("night"),
  logo: one("logo"),
  coloured: one("coloured"),
  white: one("white"),
  hint: one("hint"),
  ripple: one("ripple"),
  button: one("button"),
};
/** The way in on a phone. gate.ts says how it moves; Landing.tsx is the page on the web. */
export function Landing() {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      style={styles.all}
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        setSize({ width, height });
      }}
    >
      {size ? <Way gate={gateOn(size.width, size.height, insets.top, insets.bottom)} /> : null}
    </View>
  );
}

/** Seconds, from when it is `running`. All of them at once for who asks the phone for less motion. */
function useClock(seconds: number, running: boolean, atOnce: boolean) {
  const time = useSharedValue(running && atOnce ? seconds : 0);
  useEffect(() => {
    if (!running) return;
    if (atOnce) time.set(seconds);
    else time.set(withTiming(seconds, { duration: seconds * 1000, easing: Easing.linear }));
    return () => cancelAnimation(time);
  }, [time, seconds, running, atOnce]);
  return time;
}

function Way({ gate }: { gate: Gate }) {
  const { t } = useI18n();
  const still = useStill();
  // Back from Google with a problem, which is under the button.
  const { problem } = useGoogle();
  const [drawn, setDrawn] = useState(false);
  const [finger, setFinger] = useState({ x: gate.width / 2, y: gate.height / 2 });
  const [open, setOpen] = useState(problem !== undefined);
  const coming = useOpeningOver(drawn) && drawn;
  const atOnce = still || problem !== undefined;
  const came = useClock(COMES_SECONDS, coming, atOnce);
  const opened = useClock(OPENS_SECONDS, coming && open, atOnce);
  const scene: Frames<Scene> = useDerivedValue(
    () => gateAt(gate, came.get(), opened.get()),
    [gate],
  );
  const { unit, left, top, width, height } = gate;
  const screen = { position: "absolute", left: 0, top: 0, width, height } as const;
  const logo = 32 * unit;
  const frame = useAnimatedStyle(() => {
    const { radius, ...place } = scene.get().frame;
    return { ...place, borderRadius: radius };
  });
  const rim = useAnimatedStyle(() => ({ opacity: scene.get().rim.opacity }));
  /** What covers the photo moves with it, and does not grow with it. */
  const cover = useAnimatedStyle(() => {
    const { left: x, top: y } = scene.get().frame;
    return { transform: [{ translateX: -x }, { translateY: -y }] };
  });
  return (
    <>
      <Animated.View style={[styles.frame, frame]}>
        <FrameView frames={scene} pose={POSES.photo} style={screen}>
          <Image
            source={photo}
            style={screen}
            resizeMode="cover"
            fadeDuration={0}
            // Without the photo there is still a way in.
            onLoadEnd={() => setDrawn(true)}
          />
        </FrameView>
        <Animated.View style={[screen, cover]}>
          <View style={[screen, { backgroundImage: SHADE } as object]} />
          <FrameView
            frames={scene}
            pose={POSES.night}
            style={[screen, { backgroundColor: NIGHT }]}
          />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.rim, frame, rim]} />
      <FrameView
        frames={scene}
        pose={POSES.logo}
        role="img"
        aria-label="Shoco"
        style={{ position: "absolute", left, top, width: logo, height: logo }}
      >
        <FrameView frames={scene} pose={POSES.coloured} style={StyleSheet.absoluteFill}>
          <Owl size={logo} eyes={EYES} fill={SUN} />
        </FrameView>
        <FrameView frames={scene} pose={POSES.white} style={StyleSheet.absoluteFill}>
          <Owl size={logo} eyes={WHITE_EYES} fill={WHITE} />
        </FrameView>
        <Svg width={logo} height={logo} viewBox="0 0 32 32" style={StyleSheet.absoluteFill}>
          <Path d={BROW} fill={WHITE} />
          <Path d={BEAK} fill={WHITE} />
        </Svg>
        <View style={[styles.name, { top: 25.55 * unit }]}>
          {/* Letter by letter, as the opening leaves them. */}
          {[..."Shoco"].map((letter, index) => (
            <Text
              key={index}
              allowFontScaling={false}
              style={[
                styles.letter,
                { fontSize: 4.2 * unit, lineHeight: 4.9 * unit, letterSpacing: -0.084 * unit },
              ]}
            >
              {letter}
            </Text>
          ))}
        </View>
      </FrameView>
      <FrameView
        frames={scene}
        pose={POSES.hint}
        aria-hidden
        style={[styles.hint, { bottom: gate.below + height * 0.04 }]}
      >
        <View style={styles.ring}>
          {/* It repeats: once nobody sees it, it stops. */}
          {open ? null : (
            <MotionView
              style={styles.wave}
              initial={{ opacity: 0.8, scale: 1 }}
              animate={{ opacity: [0.8, 0], scale: [1, 1.7] }}
              transition={{ duration: 1.6, repeat: Infinity }}
            />
          )}
          <View style={styles.dot} />
        </View>
        <Text style={styles.begin}>{t.landing.begin}</Text>
      </FrameView>
      <FrameView
        frames={scene}
        pose={POSES.ripple}
        aria-hidden
        style={[styles.ripple, { left: finger.x - RIPPLE, top: finger.y - RIPPLE }]}
      />
      {open ? (
        <FrameView
          frames={scene}
          pose={POSES.button}
          style={[
            styles.button,
            {
              left: (width - gate.button.width) / 2,
              width: gate.button.width,
              bottom: gate.button.bottom,
            },
          ]}
        >
          {/* On a photo it is the same in both themes. */}
          <Ground name="light">
            {testSignInEnabled ? <TestSignIn /> : null}
            <GoogleButton />
          </Ground>
        </FrameView>
      ) : (
        <Pressable
          role="button"
          aria-label={t.landing.begin}
          disabled={!coming}
          onPress={({ nativeEvent }) => {
            // A screen reader opens it without a finger.
            const { locationX: x, locationY: y } = nativeEvent;
            if (x && y) setFinger({ x, y });
            setOpen(true);
          }}
          style={StyleSheet.absoluteFill}
        />
      )}
    </>
  );
}

function Owl({ size, eyes, fill }: { size: number; eyes: string[]; fill: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {eyes.map((eye) => (
        <Path key={eye} d={eye} fill={fill} fillRule="evenodd" />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  /** The night is around the photo when it draws back, as it is around every page. */
  all: { flex: 1, backgroundColor: NIGHT, overflow: "hidden" },
  frame: { position: "absolute", overflow: "hidden", backgroundColor: NIGHT },
  rim: { position: "absolute", borderWidth: 3, borderColor: SUN },
  name: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
  },
  letter: { fontFamily: font.bold, color: WHITE, includeFontPadding: false },
  hint: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: 14 },
  ring: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.75)",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
  wave: {
    position: "absolute",
    inset: -1.5,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: SUN,
  },
  dot: { width: 15, height: 15, borderRadius: 8, backgroundColor: SUN },
  begin: { fontFamily: font.medium, fontSize: 15, lineHeight: 22, color: WHITE },
  ripple: {
    position: "absolute",
    width: 2 * RIPPLE,
    height: 2 * RIPPLE,
    borderRadius: RIPPLE,
    borderWidth: 2,
    borderColor: SUN,
  },
  button: { position: "absolute", gap: 12 },
});
