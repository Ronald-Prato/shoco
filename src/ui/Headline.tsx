import { useState } from "react";
import { View } from "react-native";
import { measure } from "@shared/invoice/text";
import { Rise } from "./motion";
import { Text } from "./Text";
import { type } from "./theme";

const SMALLEST = 20;

/** The main amount of a page, on one line: long amounts get smaller instead of breaking. */
export function Headline({
  children,
  variant = "display",
  tone,
}: {
  children: string;
  variant?: "display" | "title";
  tone?: "ink" | "onDark";
}) {
  const [room, setRoom] = useState<number | null>(null);
  const { fontSize, lineHeight, letterSpacing } = type[variant];
  const natural = measure(children, "sans", "bold", fontSize);
  const scale = room ? Math.min(1, room / natural) : 1;
  const size = Math.max(SMALLEST, Math.floor(fontSize * scale));
  return (
    <View
      style={{ alignSelf: "stretch" }}
      onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
    >
      {/* Another amount is another arrival. */}
      <Rise key={children} from={10}>
        <Text
          variant={variant}
          tone={tone}
          style={{ fontSize: size, lineHeight, letterSpacing: (letterSpacing * size) / fontSize }}
        >
          {children}
        </Text>
      </Rise>
    </View>
  );
}
