import type { ReactNode } from "react";
import { Text as NativeText, type StyleProp, type TextStyle } from "react-native";
import { color, type } from "./theme";

type Tone = "ink" | "muted" | "faint" | "danger" | "sea" | "inverse" | "onDark";
const TONES: Record<Tone, string> = {
  ink: color.ink,
  muted: color.muted,
  faint: color.faint,
  danger: color.danger,
  sea: color.sea,
  /** On ink, which is light in the dark theme. */
  inverse: color.surface,
  onDark: color.onDark,
};

type Props = {
  children: ReactNode;
  variant?: keyof typeof type;
  tone?: Tone;
  align?: "left" | "right" | "center";
  /** Marks the text as a heading for screen readers. */
  level?: 1 | 2 | 3;
  lines?: number;
  style?: StyleProp<TextStyle>;
  selectable?: boolean;
  id?: string;
  live?: boolean;
};

export function Text({
  children,
  variant = "body",
  tone = "ink",
  align,
  level,
  lines,
  style,
  selectable,
  id,
  live,
}: Props) {
  return (
    <NativeText
      id={id}
      role={level ? "heading" : undefined}
      aria-level={level}
      aria-live={live ? "polite" : undefined}
      numberOfLines={lines}
      selectable={selectable}
      style={[type[variant], { color: TONES[tone], textAlign: align }, style]}
    >
      {children}
    </NativeText>
  );
}
