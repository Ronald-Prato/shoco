import { View } from "react-native";
import { BareInput } from "./Field";
import { color, radius, space } from "./theme";

/** The colour picker of the browser next to a box for typing a code. */
export function ColorInput({
  label,
  codeLabel,
  value,
  text,
  invalid,
  onChange,
}: {
  label: string;
  codeLabel: string;
  value: string;
  text: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      <input
        type="color"
        aria-label={label}
        title={label}
        value={value}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        style={{
          width: 40,
          height: 40,
          padding: 3,
          border: `1px solid ${color.outline}`,
          borderRadius: radius.md,
          background: color.surface,
          cursor: "pointer",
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
