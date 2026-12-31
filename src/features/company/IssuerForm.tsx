import { View } from "@/ui/primitives";
import type { Issuer } from "@shared/invoice/model";
import { isEmail, isPersoonsnummer } from "@shared/identity";
import { unprintable } from "@shared/invoice/text";
import { LIMITS } from "@shared/limits";
import { useI18n } from "@/i18n";
import { TextField, type TextFieldProps } from "@/ui/Field";
import { MotionView, type MotionViewProps } from "@/ui/motion";
import { Column, Row } from "@/ui/Section";
import { space } from "@/ui/theme";
import { useTextError } from "./useTextError";

export type IssuerFields = Required<Issuer>;
export type IssuerField = keyof IssuerFields;

const MAX_LENGTH: Record<IssuerField, number> = {
  legalName: LIMITS.name,
  tradeName: LIMITS.name,
  address: LIMITS.address,
  persoonsnummer: LIMITS.registration,
  kvkNumber: LIMITS.registration,
  email: LIMITS.email,
  phone: LIMITS.phone,
  website: LIMITS.website,
};

const REQUIRED: readonly IssuerField[] = ["legalName", "address", "persoonsnummer"];

export const EMPTY_ISSUER: IssuerFields = {
  legalName: "",
  tradeName: "",
  address: "",
  persoonsnummer: "",
  kvkNumber: "",
  email: "",
  phone: "",
  website: "",
};

/** How the fields are arranged. The ones in the same row sit side by side if they fit. */
const ROWS: readonly (readonly IssuerField[])[] = [
  ["legalName", "tradeName"],
  ["address"],
  ["persoonsnummer", "kvkNumber"],
  ["email", "phone"],
  ["website"],
];
const ALL_FIELDS = ROWS.flat();

/** Nothing is missing or mistyped in these fields, and the PDF can print all of them. */
export function issuerValid(
  issuer: IssuerFields,
  fields: readonly IssuerField[] = ALL_FIELDS,
): boolean {
  return fields.every((field) => {
    const text = issuer[field].trim();
    if (text === "") return !REQUIRED.includes(field);
    if (field === "persoonsnummer" && !isPersoonsnummer(text)) return false;
    if (field === "email" && !isEmail(text)) return false;
    return unprintable(text).length === 0;
  });
}

/** The details printed at the top of every invoice. Used in onboarding and settings. */
export function IssuerForm({
  value,
  onChange,
  showErrors,
  fields = ALL_FIELDS,
  focusFirst = false,
  onSubmit,
  arrival,
}: {
  value: IssuerFields;
  onChange: (value: IssuerFields) => void;
  showErrors: boolean;
  /** Only these, to ask for them in parts. */
  fields?: readonly IssuerField[];
  /** Puts the cursor in the first field when the form appears. */
  focusFirst?: boolean;
  /** Enter was pressed in a field of one line. */
  onSubmit?: () => void;
  /** How each row comes in, by its turn. Without it they are just there. */
  arrival?: (turn: number) => MotionViewProps;
}) {
  const { t } = useI18n();
  const textError = useTextError();
  const slips: Partial<Record<IssuerField, (text: string) => string | undefined>> = {
    persoonsnummer: (text) =>
      isPersoonsnummer(text) ? undefined : t.findings.issuerPersoonsnummer,
    email: (text) => (isEmail(text) ? undefined : t.common.invalidEmail),
  };
  const field = (name: IssuerField) => {
    const required = REQUIRED.includes(name);
    const text = value[name].trim();
    const slip = showErrors && text !== "" ? slips[name]?.(text) : undefined;
    const missing = showErrors && required && text === "";
    return {
      label: t.issuer[name],
      value: value[name],
      maxLength: MAX_LENGTH[name],
      onChangeText: (text: string) => onChange({ ...value, [name]: text }),
      error: missing ? t.common.required : (slip ?? textError(value[name])),
      optional: required ? undefined : t.common.optional,
    } satisfies Partial<TextFieldProps>;
  };
  const extras: Record<IssuerField, Partial<TextFieldProps>> = {
    legalName: { hint: t.issuer.legalNameHint, autoComplete: "organization" },
    tradeName: {},
    address: {
      placeholder: t.issuer.addressPlaceholder,
      multiline: true,
      autoComplete: "street-address",
    },
    persoonsnummer: { hint: t.issuer.persoonsnummerHint, inputMode: "numeric" },
    kvkNumber: {},
    email: { inputMode: "email", autoComplete: "email", autoCapitalize: "none" },
    phone: { inputMode: "tel", autoComplete: "tel", placeholder: "+297" },
    website: { inputMode: "url", autoCapitalize: "none" },
  };
  const rows = ROWS.map((row) => row.filter((name) => fields.includes(name)));
  return (
    <View style={{ gap: space.lg }}>
      {rows
        .filter((row) => row.length > 0)
        .map((row, turn) => (
          <MotionView key={row[0]} {...(arrival?.(turn) ?? { initial: false })}>
            <Row>
              {row.map((name) => (
                <Column key={name}>
                  <TextField
                    {...field(name)}
                    {...extras[name]}
                    autoFocus={focusFirst && name === fields[0]}
                    onSubmitEditing={onSubmit}
                  />
                </Column>
              ))}
            </Row>
          </MotionView>
        ))}
    </View>
  );
}
