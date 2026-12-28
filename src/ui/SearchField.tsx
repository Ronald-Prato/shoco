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
  /** As wide as the dialog it is in, instead of growing up to a size that is easy to read. */
  stretch?: boolean;
}) {
  return (
    <View
      style={stretch ? undefined : { flexGrow: 1, flexBasis: "auto", width: "100%", maxWidth: 480 }}
    >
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
