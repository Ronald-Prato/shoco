import { useState } from "react";
import { isIsoDate, LAST_DATE } from "@shared/dates";
import { useI18n } from "@/i18n";
import type { DateFieldProps } from "./DateField.types";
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
  /** Left with only a part typed. The browser shows it, but it says that there is no date. */
  const [unfinished, setUnfinished] = useState(false);
  const problem = unfinished && !value ? t.common.unfinishedDate : error;
  return (
    <FieldFrame id={id} label={label} hint={hint} error={problem} optional={optional}>
      {({ inputId, describedBy }) => (
        <input
          id={inputId}
          type="date"
          aria-label={label}
          aria-describedby={describedBy}
          aria-invalid={Boolean(problem)}
          value={typing ?? value}
          min={min}
          // Without it, browsers take years of six digits.
          max={max}
          onChange={({ target }) => {
            const ready = isIsoDate(target.value);
            setTyping(ready ? null : target.value);
            if (ready) onChange(target.value);
          }}
          onBlur={({ target }) => {
            setUnfinished(target.validity.badInput);
            if (typing === null) return;
            setTyping(null);
            onChange(typing);
          }}
          className="control"
          style={problem ? { ...control, borderColor: color.danger } : control}
        />
      )}
    </FieldFrame>
  );
}
