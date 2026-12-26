import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { type IconName, ICONS } from "./icons";
import { color } from "./theme";

export type { IconName };

const SHAPES = { path: Path, circle: Circle, rect: Rect, line: Line } as const;

/** Decorative: the control around it carries the accessible name. */
export function Icon({
  name,
  size = 18,
  tint = color.ink,
  weight = 1.9,
}: {
  name: IconName;
  size?: number;
  tint?: string;
  weight?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={tint}
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      // Without a position it would be painted under the hover background of its button.
      style={{ position: "relative" }}
    >
      {ICONS[name].map(([tag, attributes], index) => {
        const Shape = SHAPES[tag] as React.ComponentType<object>;
        return <Shape key={index} {...attributes} />;
      })}
    </Svg>
  );
}
