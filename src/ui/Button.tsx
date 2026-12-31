import type { Href } from "expo-router";
import { Link } from "./Link";
import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, View } from "./primitives";
import { Icon, type IconName } from "./Icon";
import { fade, press } from "./motion";
import { Text } from "./Text";
import { color, CONTROL_HEIGHT, radius, space } from "./theme";

type Kind = "brand" | "primary" | "secondary" | "ghost" | "danger";

type Look = { background: string; hover: string; border: string; text: string };
const LOOKS: Record<Kind, Look> = {
  /** For making something new, always at hand, and for the main action on a dark surface. */
  brand: { background: color.sun, hover: color.sunHover, border: color.sun, text: color.onSun },
  primary: { background: color.ink, hover: color.inkHover, border: color.ink, text: color.onInk },
  secondary: {
    background: color.surface,
    hover: color.tint,
    border: color.lineStrong,
    text: color.ink,
  },
  ghost: { background: "transparent", hover: color.sunken, border: "transparent", text: color.ink },
  danger: {
    background: color.danger,
    hover: color.dangerHover,
    border: color.danger,
    text: color.onInk,
  },
};

export type ButtonProps = {
  /** To move the focus here from somewhere else. */
  id?: string;
  label: string;
  kind?: Kind;
  icon?: IconName;
  onPress?: () => void;
  /** Turns the button into a link, with everything a browser offers for links. */
  href?: Href;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  /** For the one thing to do on a whole screen. */
  large?: boolean;
  stretch?: boolean;
  /** For screen readers, when the label alone does not say what it does. */
  spoken?: string;
  /** Of what it opens, such as a menu. */
  expanded?: boolean;
};

/** How tall a large one is. */
export const LARGE = 52;

/** What a Pressable reports in a browser. */
export type WebState = { pressed: boolean; hovered?: boolean };

export function Button({
  id,
  label,
  kind = "primary",
  icon,
  onPress,
  href,
  loading = false,
  disabled = false,
  small = false,
  large = false,
  stretch = false,
  spoken,
  expanded,
}: ButtonProps) {
  const look = LOOKS[kind];
  const off = disabled || loading;
  const button = (
    <Pressable
      {...press()}
      id={id}
      role={href ? "link" : "button"}
      aria-label={spoken}
      aria-expanded={expanded}
      aria-busy={loading}
      disabled={off}
      onPress={onPress}
      style={StyleSheet.flatten([
        styles.button,
        small && styles.small,
        large && styles.large,
        stretch && styles.stretch,
        { backgroundColor: look.background, borderColor: look.border },
        off && styles.disabled,
      ])}
    >
      {(state: WebState) => (
        <>
          <View
            style={[
              styles.hover,
              { backgroundColor: look.hover },
              (state.hovered || state.pressed) && !off && styles.hovered,
            ]}
          />
          {loading ? (
            <ActivityIndicator size="small" color={look.text} />
          ) : icon ? (
            <Icon name={icon} size={small ? 16 : 18} tint={look.text} />
          ) : null}
          <Text variant={small ? "label" : "strong"} style={{ color: look.text }} lines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {button}
    </Link>
  ) : (
    button
  );
}

type IconButtonProps = Pick<PressableProps, "onPress" | "disabled"> & {
  icon: IconName;
  href?: Href;
  /** Read by screen readers and shown as a tooltip. */
  label: string;
  tint?: string;
  expanded?: boolean;
  /** With a round surface of its own, where nothing else holds it. The sun is for making something. */
  framed?: boolean | "sun";
  /** Next to a large button. */
  large?: boolean;
};

export function IconButton({
  icon,
  label,
  href,
  onPress,
  disabled,
  framed = false,
  large = false,
  tint = framed === "sun" ? color.onSun : framed ? color.ink : color.muted,
  expanded,
}: IconButtonProps) {
  const button = (
    <Pressable
      {...press("icon")}
      role={href ? "link" : "button"}
      aria-label={label}
      aria-expanded={expanded}
      disabled={disabled}
      onPress={onPress}
      {...{ title: label }}
      style={StyleSheet.flatten([
        styles.iconButton,
        framed && styles.framed,
        framed === "sun" && styles.sun,
        large && styles.largeIcon,
        disabled && styles.disabled,
      ])}
    >
      {(state: WebState) => (
        <>
          <View
            style={[
              styles.hover,
              styles.iconHover,
              { backgroundColor: framed === "sun" ? color.sunHover : color.sunken },
              state.hovered && styles.hovered,
            ]}
          />
          <Icon name={icon} tint={tint} />
        </>
      )}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {button}
    </Link>
  ) : (
    button
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: CONTROL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    paddingHorizontal: space.xl - 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    overflow: "hidden",
  },
  small: { minHeight: 38, paddingHorizontal: space.lg - 2 },
  large: { minHeight: LARGE },
  stretch: { alignSelf: "stretch" },
  hover: { position: "absolute", inset: 0, opacity: 0, ...fade },
  hovered: { opacity: 1 },
  iconHover: { borderRadius: radius.pill },
  disabled: { opacity: 0.5 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  framed: { backgroundColor: color.surface },
  largeIcon: { width: LARGE, height: LARGE, borderWidth: 1, borderColor: color.lineStrong },
  sun: { backgroundColor: color.sun },
});
