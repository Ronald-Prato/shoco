import { View } from "react-native";
import type { Issuer } from "@shared/invoice/model";
import { isEmail, isPersoonsnummer } from "@shared/identity";
import { unprintable } from "@shared/invoice/text";
import { LIMITS } from "@shared/limits";
import { useI18n } from "@/i18n";
import { TextField, type TextFieldProps } from "@/ui/Field";
import { Column, Row } from "@/ui/Section";
import { space } from "@/ui/theme";
import { useTextError } from "./useTextError";

export type IssuerFields = Required<Issuer>;
type Field = keyof IssuerFields;

const MAX_LENGTH: Record<Field, number> = {
  legalName: LIMITS.name,
  tradeName: LIMITS.name,
  address: LIMITS.address,
  persoonsnummer: LIMITS.registration,
  kvkNumber: LIMITS.registration,
  email: LIMITS.email,
  phone: LIMITS.phone,
  website: LIMITS.website,
};

const REQUIRED: readonly Field[] = ["legalName", "address", "persoonsnummer"];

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

/** Nothing is missing or mistyped, and the PDF can print all of it. */
export function issuerValid(issuer: IssuerFields): boolean {
  const complete =
    REQUIRED.every((field) => issuer[field].trim() !== "") &&
    isPersoonsnummer(issuer.persoonsnummer) &&
    (issuer.email.trim() === "" || isEmail(issuer.email));
  return complete && unprintable(Object.values(issuer).join("\n")).length === 0;
}

/** The details printed at the top of every invoice. Used in onboarding and settings. */
export function IssuerForm({
  value,
  onChange,
  showErrors,
}: {
  value: IssuerFields;
  onChange: (value: IssuerFields) => void;
  showErrors: boolean;
}) {
  const { t } = useI18n();
  const textError = useTextError();
  const slips: Partial<Record<Field, (text: string) => string | undefined>> = {
    persoonsnummer: (text) =>
      isPersoonsnummer(text) ? undefined : t.findings.issuerPersoonsnummer,
    email: (text) => (isEmail(text) ? undefined : t.common.invalidEmail),
  };
  const field = (name: Field) => {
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
  return (
    <View style={{ gap: space.lg }}>
      <Row>
        <Column>
          <TextField
            {...field("legalName")}
            hint={t.issuer.legalNameHint}
            autoComplete="organization"
          />
        </Column>
        <Column>
          <TextField {...field("tradeName")} />
        </Column>
      </Row>
      <TextField
        {...field("address")}
        placeholder={t.issuer.addressPlaceholder}
        multiline
        autoComplete="street-address"
      />
      <Row>
        <Column>
          <TextField
            {...field("persoonsnummer")}
            hint={t.issuer.persoonsnummerHint}
            inputMode="numeric"
          />
        </Column>
        <Column>
          <TextField {...field("kvkNumber")} />
        </Column>
      </Row>
      <Row>
        <Column>
          <TextField
            {...field("email")}
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
          />
        </Column>
        <Column>
          <TextField {...field("phone")} inputMode="tel" autoComplete="tel" placeholder="+297" />
        </Column>
      </Row>
      <TextField {...field("website")} inputMode="url" autoCapitalize="none" />
    </View>
  );
}
