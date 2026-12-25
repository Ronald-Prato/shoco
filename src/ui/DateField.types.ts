/** The value of a date that was left with only a part typed. It is never a valid one. */
export const UNFINISHED_DATE = "?";

export type DateFieldProps = {
  /** Of the control. */
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: string;
  /** "YYYY-MM-DD", empty or UNFINISHED_DATE. */
  value: string;
  max?: string;
  min?: string;
  onChange: (value: string) => void;
};
