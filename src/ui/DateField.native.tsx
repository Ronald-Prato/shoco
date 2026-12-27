import { useState } from "react";
import { isIsoDate, LAST_DATE } from "@shared/dates";
import { useI18n } from "@/i18n";
import { type DateFieldProps, UNFINISHED_DATE } from "./DateField.types";
import { BareInput, FieldFrame } from "./Field";

/** The digits of a date, with its dashes: 20261 is 2026-1. */
const dashed = (text: string) => {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join("-");
};

/** Typed with the numbers. As on the web, half a date is only wrong once the field is left. */
export function DateField({
  id,
  label,
  hint,
  error,
  optional,
  value,
  min = "",
  max = LAST_DATE,
  onChange,
}: DateFieldProps) {
  const { t } = useI18n();
  const [typing, setTyping] = useState<string | null>(null);
  const [left, setLeft] = useState("");
  const unfinished = value === UNFINISHED_DATE;
  const problem = typing !== null ? undefined : unfinished ? t.common.unfinishedDate : error;
  return (
    <FieldFrame id={id} label={label} hint={hint} error={problem} optional={optional}>
      {({ inputId, describedBy }) => (
        <BareInput
          id={inputId}
          aria-label={label}
          aria-describedby={describedBy}
          invalid={Boolean(problem)}
          inputMode="numeric"
          placeholder="2026-12-31"
          value={typing ?? (unfinished ? left : value)}
          onFocus={() => setTyping(unfinished ? left : value)}
          onChangeText={(text) => {
            const date = dashed(text);
            setTyping(date);
            const real = isIsoDate(date) && date >= min && date <= max;
            const next = real || date === "" ? date : UNFINISHED_DATE;
            if (next !== value) onChange(next);
          }}
          onBlur={() => {
            setLeft(typing ?? "");
            setTyping(null);
          }}
        />
      )}
    </FieldFrame>
  );
}
