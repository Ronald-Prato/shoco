import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { Text } from "./Text";
import { color, space } from "./theme";

/** The shoco, Aruba's burrowing owl. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <Rect width={32} height={32} rx={9} fill={color.panel} />
      <Circle cx={10.6} cy={15} r={5.6} fill={color.sun} />
      <Circle cx={21.4} cy={15} r={5.6} fill={color.sun} />
      <Circle cx={11.4} cy={15.4} r={2.5} fill={color.onSun} />
      <Circle cx={20.6} cy={15.4} r={2.5} fill={color.onSun} />
      <Path d="M4.5 9.2 L16 13.4 L27.5 9.2 L16 10.4 Z" fill={color.onDark} />
      <Path d="M14.2 19.2 H17.8 L16 23.6 Z" fill={color.onDark} />
    </Svg>
  );
}

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm + 1 }}>
      <LogoMark size={size} />
      <Text variant="heading" style={{ fontSize: size * 0.66, letterSpacing: -0.6 }}>
        Shoco
      </Text>
    </View>
  );
}
