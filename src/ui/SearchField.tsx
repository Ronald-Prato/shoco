import { View } from "react-native";
import { BareInput } from "./Field";

export function SearchField({
  label,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 220, maxWidth: 420 }}>
      <BareInput
        icon="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChangeText={onChange}
        autoFocus={autoFocus}
        inputMode="search"
        autoComplete="off"
      />
    </View>
  );
}
