import { type ReactNode, useId, useState } from "react";
import { StyleSheet, TextInput, type TextInputProps, View } from "./primitives";
import { Icon, type IconName } from "./Icon";
import { fade, MotionView } from "./motion";
import { Text } from "./Text";
import { color, CONTROL_HEIGHT, font, radius, space } from "./theme";

type FrameProps = {
  /** Of the control. */
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: string;
  children: (ids: { inputId: string; describedBy: string | undefined }) => ReactNode;
};

/** Label, control and message, wired together for screen readers. */
export function FieldFrame({ id: given, label, hint, error, optional, children }: FrameProps) {
  const generated = useId();
  const id = given ?? generated;
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <View style={styles.frame}>
      <View style={styles.labelRow}>
        <Text variant="label" id={`${id}-label`}>
          {label}
        </Text>
        {optional ? (
          <Text variant="small" tone="faint">
            {optional}
          </Text>
        ) : null}
      </View>
      {children({ inputId: id, describedBy: message ? messageId : undefined })}
      {message ? (
        // A hint is there from the start. An error comes in.
        <MotionView
          key={error ? "error" : "hint"}
          initial={error ? { opacity: 0, y: -4 } : false}
          animate={{ opacity: 1, y: 0 }}
        >
          <Text
            variant="small"
            tone={error ? "danger" : "faint"}
            id={messageId}
            live={Boolean(error)}
          >
            {message}
          </Text>
        </MotionView>
      ) : null}
    </View>
  );
}

export type TextFieldProps = Omit<TextInputProps, "style" | "onChange"> & {
  label: string;
  hint?: string;
  error?: string;
  optional?: string;
  align?: "left" | "right";
  prefix?: string;
};

export function TextField({ id, label, hint, error, optional, ...input }: TextFieldProps) {
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} optional={optional}>
      {({ inputId, describedBy }) => (
        <BareInput
          {...input}
          id={inputId}
          aria-label={label}
          aria-describedby={describedBy}
          invalid={Boolean(error)}
        />
      )}
    </FieldFrame>
  );
}

type BareInputProps = Omit<TextFieldProps, "label" | "hint" | "error" | "optional"> & {
  invalid?: boolean;
  icon?: IconName;
  /** A multiline input that starts as one line and grows with its text. */
  growing?: boolean;
  "aria-describedby"?: string;
};

/** The input alone, for tables and search boxes. Pass an `aria-label`. */
export function BareInput({
  invalid,
  icon,
  growing,
  align,
  prefix,
  multiline,
  onFocus,
  onBlur,
  ...input
}: BareInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.box,
        multiline && styles.multiline,
        focused && styles.focused,
        invalid && styles.invalid,
      ]}
    >
      {icon ? <Icon name={icon} tint={color.faint} /> : null}
      {prefix ? (
        <Text variant="small" tone="faint">
          {prefix}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={color.faint}
        {...input}
        multiline={multiline}
        aria-invalid={invalid}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          multiline && styles.multilineInput,
          growing && styles.growingInput,
          align && { textAlign: align },
        ]}
      />
    </View>
  );
}

export const styles = StyleSheet.create({
  frame: { gap: 6, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", gap: space.sm },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: CONTROL_HEIGHT,
    borderWidth: 1,
    borderColor: color.outline,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    paddingHorizontal: space.md,
    ...fade,
  },
  focused: { borderColor: color.accent, boxShadow: `0 0 0 3px ${color.accentSoft}` },
  invalid: { borderColor: color.danger },
  input: {
    flex: 1,
    minWidth: 0,
    height: CONTROL_HEIGHT - 2,
    fontFamily: font.regular,
    fontSize: 16,
    color: color.ink,
    outlineStyle: "none" as never,
  },
  multiline: { paddingVertical: space.sm + 2 },
  multilineInput: { height: "auto", minHeight: 66, lineHeight: 22, textAlignVertical: "top" },
  growingInput: { minHeight: 22 },
});
