import { View } from "./primitives";
import { BareInput } from "./Field";
import type { ColorInputProps } from "./ColorInput.types";
import { color, radius, space } from "./theme";

/** A phone has no colour picker, so it only shows the colour of the code. */
export function ColorInput({ codeLabel, value, text, invalid, onChange }: ColorInputProps) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      <View
        aria-hidden
        style={{
          width: 40,
          height: 40,
          borderWidth: 1,
          borderColor: color.outline,
          borderRadius: radius.md,
          backgroundColor: value,
        }}
      />
      <View style={{ width: 112 }}>
        <BareInput
          aria-label={codeLabel}
          value={text}
          invalid={invalid}
          maxLength={7}
          autoCapitalize="characters"
          onChangeText={onChange}
        />
      </View>
    </View>
  );
}
