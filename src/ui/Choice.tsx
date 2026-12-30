import type { Href } from "expo-router";
import { type ReactNode, type RefObject, useCallback, useId, useRef } from "react";
import { Link } from "./Link";
import {
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "./primitives";
import { Icon } from "./Icon";
import { choiceKeys } from "./keyboard";
import { fade, MotionView, press, Thumb } from "./motion";
import { shimmer } from "./shimmer";
import { Text } from "./Text";
import { color, radius, shadow, space } from "./theme";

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
  hint?: string;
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
  hint,
  value,
  options,
  onChange,
  hideLabel,
  paired,
  changing,
}: SegmentedProps<Value>) {
  const group = useId();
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
              style={[styles.segment, paired && styles.half]}
            >
              {selected ? (
                <Thumb group={group} at={option.value} style={styles.segmentThumb} />
              ) : null}
              <Text variant="label" tone={selected ? "onThumb" : "muted"} style={fade}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </RadioGroup>
      {hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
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
  const group = useId();
  return (
    <RadioGroup label={label} style={styles.chips}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            {...radio(selected)}
            onPress={() => onChange(option.value)}
            {...press()}
            style={styles.chip}
          >
            {selected ? <Thumb group={group} at={option.value} style={styles.chipThumb} /> : null}
            <Text variant="label" tone={selected ? "inverse" : "muted"} style={fade}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </RadioGroup>
  );
}

type Track = { scrollTo: (to: { x: number; animated: boolean }) => void };
type Laid = { nativeEvent: { layout: { x: number } } };

/** Brings the current section into sight, with some of the one before it. */
function useTrack() {
  const track = useRef<Track>(null);
  const reveal = useCallback(({ nativeEvent }: Laid) => {
    track.current?.scrollTo({ x: nativeEvent.layout.x - 56, animated: false });
  }, []);
  return [track, reveal] as const;
}

/** One row of sections, that scrolls sideways where they do not fit. */
function Sections({ track, children }: { track: RefObject<Track | null>; children: ReactNode }) {
  return (
    <ScrollView
      ref={track as never}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.sections}
      contentContainerStyle={styles.track}
    >
      {children}
    </ScrollView>
  );
}

/** Under the title of a page: which part of it is on the sheet. */
export function Tabs<Value extends string>({
  label,
  value,
  options,
  onChange,
}: Pick<SegmentedProps<Value>, "label" | "value" | "options" | "onChange">) {
  const group = useId();
  const [track, reveal] = useTrack();
  return (
    <RadioGroup label={label} style={styles.fit}>
      <Sections track={track}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              {...radio(selected)}
              onLayout={selected ? reveal : undefined}
              onPress={() => onChange(option.value)}
              style={styles.segment}
            >
              {selected ? (
                <Thumb group={group} at={option.value} style={styles.segmentThumb} />
              ) : null}
              <Text variant="label" tone={selected ? "onThumb" : "muted"} style={fade}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </Sections>
    </RadioGroup>
  );
}

/** The same as Tabs, for sections with an address of their own. */
export function SectionLinks({
  label,
  sections,
}: {
  label: string;
  sections: readonly { label: string; href: Href; current: boolean }[];
}) {
  // Every section is a visit of its own, so the group is known by its name.
  const group = `sections ${label}`;
  const [track, reveal] = useTrack();
  return (
    <View role="navigation" aria-label={label} style={styles.fit}>
      <Sections track={track}>
        {sections.map((section) => (
          <Link key={section.label} href={section.href} replace asChild>
            <Pressable
              role="link"
              aria-current={section.current ? "page" : undefined}
              {...press()}
              onLayout={section.current ? reveal : undefined}
              style={styles.segment}
            >
              {section.current ? (
                <Thumb group={group} at={section.label} style={styles.segmentThumb} />
              ) : null}
              <Text variant="label" tone={section.current ? "onThumb" : "muted"} style={fade}>
                {section.label}
              </Text>
            </Pressable>
          </Link>
        ))}
      </Sections>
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
        {checked ? (
          <MotionView initial={{ scale: 0 }} animate={{ scale: 1 }}>
            <Icon name="check" size={14} tint={color.onInk} />
          </MotionView>
        ) : null}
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
      {...press()}
      {...radio(selected)}
      aria-label={label}
      onPress={onPress}
      style={[styles.card, selected && styles.cardSelected]}
    >
      {children}
    </Pressable>
  );
}

/** Half as tall as a row of options, and still round when they take two. */
const TRACK = 22;

const styles = StyleSheet.create({
  group: { gap: 6 },
  segments: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignSelf: "flex-start",
    padding: 3,
    gap: 2,
    borderRadius: TRACK,
    backgroundColor: color.sunken,
  },
  fit: { alignSelf: "flex-start", maxWidth: "100%" },
  sections: { flexGrow: 0, borderRadius: TRACK, backgroundColor: color.sunken },
  track: { flexDirection: "row", padding: 3, gap: 2 },
  segment: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: TRACK - 3,
  },
  changing: { borderRadius: TRACK },
  pairs: { alignSelf: "stretch" },
  half: { flexGrow: 1, flexBasis: "45%", alignItems: "center" },
  segmentThumb: {
    position: "absolute",
    inset: 0,
    borderRadius: TRACK - 3,
    backgroundColor: color.thumb,
    boxShadow: shadow.thumb,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", flexShrink: 1, gap: 5 },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: space.md + 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
  },
  /** Also over the border. */
  chipThumb: {
    position: "absolute",
    inset: -1,
    borderRadius: radius.pill,
    backgroundColor: color.ink,
  },
  checkRow: { flexDirection: "row", gap: space.md },
  box: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: color.outline,
    backgroundColor: color.surface,
    alignItems: "center",
    justifyContent: "center",
    ...fade,
  },
  boxChecked: { backgroundColor: color.accent, borderColor: color.accent },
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
    ...fade,
  },
  cardSelected: { borderColor: color.accent, boxShadow: `0 0 0 1px ${color.accent}` },
});
