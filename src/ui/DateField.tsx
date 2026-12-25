import type { DateFieldProps } from "./DateField.types";
import { FieldFrame } from "./Field";
import { color } from "./theme";
import { control } from "./webControl";

export function DateField({
  label,
  hint,
  error,
  optional,
  value,
  min,
  max,
  onChange,
}: DateFieldProps) {
  return (
    <FieldFrame label={label} hint={hint} error={error} optional={optional}>
      {({ inputId, describedBy }) => (
        <input
          id={inputId}
          type="date"
          aria-label={label}
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
          value={value}
          min={min}
          max={max}
          onChange={(event) => onChange(event.target.value)}
          className="control"
          style={error ? { ...control, borderColor: color.danger } : control}
        />
      )}
    </FieldFrame>
  );
}
