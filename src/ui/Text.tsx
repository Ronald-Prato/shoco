import type { ReactNode } from "react";
import { Text as NativeText, type StyleProp, type TextStyle } from "./primitives";
import { color, type } from "./theme";

type Tone =
  "ink" | "muted" | "faint" | "danger" | "accent" | "good" | "inverse" | "onThumb" | "onDark";
const TONES: Record<Tone, string> = {
  ink: color.ink,
  muted: color.muted,
  faint: color.faint,
  danger: color.danger,
  accent: color.accent,
  good: color.good,
  /** On ink, which is light in the dark theme. */
  inverse: color.onInk,
  /** On what is chosen, in a sunken track. */
  onThumb: color.onThumb,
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
