import { useState } from "react";
import { isIsoDate, LAST_DATE } from "@shared/dates";
import { useI18n } from "@/i18n";
import { type DateFieldProps, UNFINISHED_DATE } from "./DateField.types";
import { FieldFrame } from "./Field";
import { color } from "./theme";
import { control } from "./webControl";

/**
 * Passes on a real date at once. While a person types anything else it is unfinished,
 * and only once they leave the field is it wrong: typing the year 2026 goes through
 * the years 2, 20 and 202.
 */
export function DateField({
  id,
  label,
  hint,
  error,
  optional,
  value,
  min,
  max = LAST_DATE,
  onChange,
}: DateFieldProps) {
  const { t } = useI18n();
  const [typing, setTyping] = useState<string | null>(null);
  const read = (target: HTMLInputElement) => {
    if (isIsoDate(target.value)) {
      setTyping(null);
      if (target.value !== value) onChange(target.value);
      return;
    }
    setTyping(target.value);
    // Half a date looks empty to the page: only the browser knows that it is there.
    const next = target.value || target.validity.badInput ? UNFINISHED_DATE : "";
    if (next !== value) onChange(next);
  };
  const unfinished = value === UNFINISHED_DATE;
  const problem = typing !== null ? undefined : unfinished ? t.common.unfinishedDate : error;
  return (
    <FieldFrame id={id} label={label} hint={hint} error={problem} optional={optional}>
      {({ inputId, describedBy }) => (
        <input
          id={inputId}
          type="date"
          aria-label={label}
          aria-describedby={describedBy}
          aria-invalid={Boolean(problem)}
          value={typing ?? (unfinished ? "" : value)}
          min={min}
          // Without it, browsers take years of six digits.
          max={max}
          onChange={({ target }) => read(target)}
          // The first keys of a date change nothing that the browser tells about.
          onKeyUp={({ currentTarget }) => read(currentTarget)}
          onBlur={({ target }) => {
            const left = target.validity.badInput ? UNFINISHED_DATE : target.value;
            setTyping(null);
            if (left !== value) onChange(left);
          }}
          className="control"
          style={problem ? { ...control, borderColor: color.danger } : control}
        />
      )}
    </FieldFrame>
  );
}
