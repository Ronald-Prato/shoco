import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { color, radius, space } from "./theme";

type SegmentedProps<Value extends string> = {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  /** For when the options explain themselves. Screen readers still hear the label. */
  hideLabel?: boolean;
};

/** A few exclusive options, all visible. */
export function Segmented<Value extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel,
}: SegmentedProps<Value>) {
  return (
    <View style={styles.group}>
      {hideLabel ? null : <Text variant="label">{label}</Text>}
      <View role="radiogroup" aria-label={label} style={styles.segments}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={selected}
              onPress={() => onChange(option.value)}
              style={[styles.segment, selected && styles.segmentSelected]}
            >
              <Text variant="label" tone={selected ? "ink" : "muted"}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** The same choice as Segmented, for longer lists that wrap. */
export function FilterChips<Value extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<Value>) {
  return (
    <View role="radiogroup" aria-label={label} style={styles.chips}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="radio"
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <Text variant="label" tone={selected ? "inverse" : "muted"}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Spoken name. The children may hold links, so they are not used as the name. */
  label: string;
  children?: ReactNode;
  hint?: string;
};

export function Checkbox({ checked, onChange, label, children, hint }: CheckboxProps) {
  return (
    <View style={styles.checkRow}>
      <Pressable
        role="checkbox"
        aria-checked={checked}
        aria-label={label}
        onPress={() => onChange(!checked)}
        hitSlop={10}
        style={[styles.box, checked && styles.boxChecked]}
      >
        {checked ? <Icon name="check" size={14} tint={color.surface} /> : null}
      </Pressable>
      <Pressable style={styles.checkText} tabIndex={-1} onPress={() => onChange(!checked)}>
        {children ?? <Text>{label}</Text>}
        {hint ? (
          <Text variant="small" tone="faint">
            {hint}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

/** Options that show themselves, such as colours or templates. */
export function OptionCard({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onPress={onPress}
      style={[styles.card, selected && styles.cardSelected]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  segments: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignSelf: "flex-start",
    padding: 3,
    gap: 2,
    borderRadius: radius.md,
    backgroundColor: color.sunken,
  },
  segment: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.md - 3,
  },
  segmentSelected: {
    backgroundColor: color.surface,
    boxShadow: "0 1px 2px rgba(19, 33, 30, 0.12)",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", flexShrink: 1, gap: 5 },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: space.md - 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
  },
  chipSelected: { backgroundColor: color.ink, borderColor: color.ink },
  checkRow: { flexDirection: "row", gap: space.md },
  box: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: color.faint,
    alignItems: "center",
    justifyContent: "center",
  },
  boxChecked: { backgroundColor: color.sea, borderColor: color.sea },
  checkText: { flex: 1, gap: 2 },
  card: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.md,
    gap: space.sm,
  },
  cardSelected: { borderColor: color.sea, boxShadow: `0 0 0 1px ${color.sea}` },
});
