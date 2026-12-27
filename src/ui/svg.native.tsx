/** The pieces of a drawing, with the colours of the theme. */
import type { ComponentType } from "react";
import * as Native from "react-native-svg";
import type { LinearGradientProps, StopProps } from "react-native-svg";
import { resolve } from "./css";
import { themed, useValues } from "./scope.native";

export { Defs, Image, Stop } from "react-native-svg";

const TINTS = ["fill", "stroke", "stopColor", "color"] as const;

/** Any of them, with its colours looked up. */
function tinted<Props extends object>(Shape: ComponentType<Props>): ComponentType<Props> {
  function Tinted(props: Props) {
    const values = useValues();
    const own = { ...props } as Record<string, unknown>;
    for (const name of TINTS) {
      if (typeof own[name] === "string") own[name] = resolve(own[name], values);
    }
    if (own.style) own.style = themed(own.style as object, values);
    return <Shape {...(own as Props)} />;
  }
  return Tinted;
}

const Svg = tinted(Native.Svg);
export default Svg;
export const Circle = tinted(Native.Circle);
export const Line = tinted(Native.Line);
export const Path = tinted(Native.Path);
export const Rect = tinted(Native.Rect);
export const Text = tinted(Native.Text);

/** Reads the props of its stops instead of drawing them, so it looks their colours up itself. */
export function LinearGradient({ children, ...props }: LinearGradientProps) {
  const values = useValues();
  return (
    <Native.LinearGradient {...props}>
      {children?.map((stop, index) => {
        const { stopColor, ...rest } = stop.props as StopProps;
        const tint = typeof stopColor === "string" ? resolve(stopColor, values) : stopColor;
        return <Native.Stop key={index} {...rest} stopColor={tint} />;
      })}
    </Native.LinearGradient>
  );
}
