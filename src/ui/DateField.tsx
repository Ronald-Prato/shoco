import { useState } from "react";
import { isIsoDate, LAST_DATE } from "@shared/dates";
import { useI18n } from "@/i18n";
import { type DateFieldProps, UNFINISHED_DATE } from "./DateField.types";
import { FieldFrame } from "./Field";
import { color } from "./theme";
import { control } from "./webControl";

/**
 * Passes on a real date at once, and anything else only when the person leaves the
 * field: typing the year 2026 goes through the years 2, 20 and 202.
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
  const unfinished = value === UNFINISHED_DATE;
  const problem = unfinished ? t.common.unfinishedDate : error;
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
          onChange={({ target }) => {
            const ready = isIsoDate(target.value);
            setTyping(ready ? null : target.value);
            if (ready) onChange(target.value);
          }}
          onBlur={({ target }) => {
            // Half a date looks empty to the page: only the browser knows that it is there.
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
