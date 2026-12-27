import { View } from "./primitives";
import { BareInput } from "./Field";

export function SearchField({
  label,
  value,
  onChange,
  autoFocus,
  stretch = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  /** As wide as the dialog it is in, instead of sharing a row. */
  stretch?: boolean;
}) {
  return (
    <View style={stretch ? undefined : { flexGrow: 1, flexBasis: 220, maxWidth: 420 }}>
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
