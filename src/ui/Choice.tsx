import { type Href, Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Icon } from "./Icon";
import { choiceKeys } from "./keyboard";
import { shimmer } from "./shimmer";
import { Text } from "./Text";
import { color, radius, space } from "./theme";

/** Around options with role "radio". Only the chosen one is a Tab stop; arrows reach the rest. */
export function RadioGroup({
  label,
  style,
  children,
}: {
  label: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View role="radiogroup" aria-label={label} style={style} {...choiceKeys}>
      {children}
    </View>
  );
}

/** What every option in a RadioGroup needs. */
export function radio(selected: boolean) {
  return { role: "radio", "aria-checked": selected, tabIndex: selected ? 0 : -1 } as const;
}

type SegmentedProps<Value extends string> = {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  /** For when the options explain themselves. Screen readers still hear the label. */
  hideLabel?: boolean;
  /** Two by two, for four options that do not fit in one row. */
  paired?: boolean;
  /** It is about to choose by itself. */
  changing?: boolean;
};

/** A few exclusive options, all visible. */
export function Segmented<Value extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel,
  paired,
  changing,
}: SegmentedProps<Value>) {
  return (
    <View style={styles.group}>
      {hideLabel ? null : <Text variant="label">{label}</Text>}
      <RadioGroup
        label={label}
        style={[styles.segments, paired && styles.pairs, changing && [shimmer, styles.changing]]}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              {...radio(selected)}
              onPress={() => onChange(option.value)}
              style={[styles.segment, paired && styles.half, selected && styles.segmentSelected]}
            >
              <Text variant="label" tone={selected ? "ink" : "muted"}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </RadioGroup>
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
    <RadioGroup label={label} style={styles.chips}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            {...radio(selected)}
            onPress={() => onChange(option.value)}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <Text variant="label" tone={selected ? "inverse" : "muted"}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </RadioGroup>
  );
}

/** Links that look like FilterChips, to move between the sections of a page. */
export function SectionLinks({
  label,
  sections,
}: {
  label: string;
  sections: readonly { label: string; href: Href; current: boolean }[];
}) {
  return (
    <View role="navigation" aria-label={label} style={styles.chips}>
      {sections.map((section) => (
        <Link key={section.label} href={section.href} replace asChild>
          <Pressable
            role="link"
            aria-current={section.current ? "page" : undefined}
            style={StyleSheet.flatten([styles.chip, section.current && styles.chipSelected])}
          >
            <Text variant="label" tone={section.current ? "inverse" : "muted"}>
              {section.label}
            </Text>
          </Pressable>
        </Link>
      ))}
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
  invalid?: boolean;
};

export function Checkbox({ checked, onChange, label, children, hint, invalid }: CheckboxProps) {
  return (
    <View style={styles.checkRow} {...choiceKeys}>
      <Pressable
        role="checkbox"
        aria-checked={checked}
        aria-label={label}
        {...{ "aria-invalid": invalid }}
        onPress={() => onChange(!checked)}
        hitSlop={10}
        style={[styles.box, checked && styles.boxChecked, invalid && styles.boxInvalid]}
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
      {...radio(selected)}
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
  changing: { borderRadius: radius.md },
  pairs: { alignSelf: "stretch" },
  half: { flexGrow: 1, flexBasis: "45%", alignItems: "center" },
  segmentSelected: {
    backgroundColor: color.thumb,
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
  boxInvalid: { borderColor: color.danger },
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
