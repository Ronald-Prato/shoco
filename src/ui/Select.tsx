import { FieldFrame } from "./Field";
import type { SelectProps } from "./Select.types";
import { color } from "./theme";
import { control } from "./webControl";

const ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%237C8B87' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`;

export function Select<Value extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: SelectProps<Value>) {
  return (
    <FieldFrame label={label} hint={hint}>
      {({ inputId, describedBy }) => (
        <select
          id={inputId}
          aria-label={label}
          aria-describedby={describedBy}
          value={value}
          onChange={(event) => onChange(event.target.value as Value)}
          className="control"
          style={{
            ...control,
            appearance: "none",
            paddingRight: 36,
            background: `${ARROW} no-repeat right 12px center ${color.surface}`,
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldFrame>
  );
}
