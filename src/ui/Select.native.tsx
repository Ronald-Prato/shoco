import { useState } from "react";
import { RadioGroup, radio } from "./Choice";
import { Dialog } from "./Dialog";
import { FieldFrame, styles as field } from "./Field";
import { Icon } from "./Icon";
import { press } from "./motion";
import { Pressable, StyleSheet, View } from "./primitives";
import type { SelectProps } from "./Select.types";
import { Text } from "./Text";
import { color, CONTROL_HEIGHT, space } from "./theme";

/** Its options open in a dialog. */
export function Select<Value extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: SelectProps<Value>) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value)?.label ?? "";
  return (
    <FieldFrame label={label} hint={hint}>
      {({ inputId }) => (
        <>
          <Pressable
            {...press("row")}
            id={inputId}
            role="combobox"
            aria-label={label}
            aria-valuetext={chosen}
            aria-expanded={open}
            onPress={() => setOpen(true)}
            style={field.box}
          >
            <Text lines={1} style={styles.fill}>
              {chosen}
            </Text>
            <Icon name="chevron-down" tint={color.faint} />
          </Pressable>
          <Dialog title={label} visible={open} onClose={() => setOpen(false)}>
            <RadioGroup label={label}>
              {options.map((option) => (
                <Pressable
                  key={option.value}
                  {...radio(option.value === value)}
                  {...press("row")}
                  onPress={() => {
                    setOpen(false);
                    onChange(option.value);
                  }}
                  style={styles.option}
                >
                  <Text style={styles.fill}>{option.label}</Text>
                  <View style={option.value !== value && styles.unselected}>
                    <Icon name="check" tint={color.accent} />
                  </View>
                </Pressable>
              ))}
            </RadioGroup>
          </Dialog>
        </>
      )}
    </FieldFrame>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  option: {
    minHeight: CONTROL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  unselected: { opacity: 0 },
});
