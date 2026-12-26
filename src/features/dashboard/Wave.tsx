import Svg, { Path } from "react-native-svg";
import { color } from "@/ui/theme";

const EDGE = "M0 5C120 5 118 46 245 47C325 48 372 50 400 60";

/** The edge between the night above and the sheet below. */
export function Wave() {
  return (
    <Svg
      width="100%"
      height={64}
      viewBox="0 0 400 64"
      preserveAspectRatio="none"
      aria-hidden
      // A gap of a fraction of a pixel would show as a line.
      style={{ marginBottom: -1 }}
    >
      <Path d={`${EDGE}V64H0Z`} fill={color.mist} />
      <Path
        d={EDGE}
        fill="none"
        stroke={color.mistEdge}
        strokeWidth={3}
        vectorEffect="non-scaling-stroke"
      />
    </Svg>
  );
}
