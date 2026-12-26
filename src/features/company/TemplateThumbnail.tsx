import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import type { Branding } from "@shared/invoice/model";
import { alwaysLight, color } from "@/ui/theme";

/** A sketch of each template, coloured with the accent of the business. */
export function TemplateThumbnail({
  template,
  accent,
}: {
  template: Branding["template"];
  accent: string;
}) {
  const bar = (
    x: number,
    y: number,
    width: number,
    height = 3,
    fill: string = color.lineStrong,
  ) => <Rect x={x} y={y} width={width} height={height} rx={1} fill={fill} />;
  return (
    <View {...alwaysLight} style={{ width: "100%", aspectRatio: 84 / 108 }}>
      <Svg width="100%" height="100%" viewBox="0 0 84 108" aria-hidden>
        <Rect
          x={0.5}
          y={0.5}
          width={83}
          height={107}
          rx={3}
          fill={color.surface}
          stroke={color.line}
        />
        {template === "band" ? (
          <Rect x={0} y={0} width={84} height={26} rx={3} fill={accent} />
        ) : null}
        {template === "clean" ? bar(9, 11, 24, 7, accent) : null}
        {template === "band" ? bar(9, 10, 24, 6, color.surface) : null}
        {template === "classic" ? bar(27, 11, 30, 6, color.ink) : null}
        {template === "classic" ? bar(9, 24, 66, 1.5, accent) : null}
        {template === "clean" ? bar(55, 12, 20) : null}
        {bar(9, 36, 22)}
        {bar(9, 42, 16)}
        {bar(53, 36, 22)}
        {bar(9, 56, 66, 1)}
        {bar(9, 62, 34)}
        {bar(63, 62, 12)}
        {bar(9, 70, 28)}
        {bar(63, 70, 12)}
        {bar(9, 78, 66, 1)}
        {bar(53, 86, 22, 5, template === "classic" ? color.ink : accent)}
      </Svg>
    </View>
  );
}
