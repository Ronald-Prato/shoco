export type DateFieldProps = {
  /** Of the control. */
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: string;
  /** "YYYY-MM-DD", or empty. */
  value: string;
  max?: string;
  min?: string;
  onChange: (value: string) => void;
};
