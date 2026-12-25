import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import { TERMS_VERSION } from "@shared/legal";
import { CompanyProvider } from "@/features/company/CompanyContext";
import { DesignEditor } from "@/features/company/DesignEditor";
import {
  EMPTY_ISSUER,
  issuerValid,
  type IssuerFields,
  IssuerForm,
} from "@/features/company/IssuerForm";
import { SamplePreview } from "@/features/company/SamplePreview";
import { designComplete, useDesign } from "@/features/company/useDesign";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { focusFirstError } from "@/lib/browser";
import { useTask, useWide } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Choice";
import { Logo } from "@/ui/Logo";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, space } from "@/ui/theme";
import { SignOutButton } from "@/features/session/SignOutButton";

type Me = NonNullable<FunctionReturnType<typeof api.users.me>>;

/** Two short steps for a new business, or one when only the terms changed. */
export function Welcome({ me }: { me: Me }) {
  if (me.hasCompany && me.termsAccepted) {
    return (
      <CompanyProvider>
        <DesignStep />
      </CompanyProvider>
    );
  }
  return me.hasCompany ? <NewTerms /> : <BusinessStep email={me.email ?? ""} />;
}

function Frame({
  title,
  text,
  step,
  children,
}: {
  title: string;
  text: string;
  step?: number;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      <PageTitle>{title}</PageTitle>
      <View style={styles.top}>
        <Logo />
        <View style={styles.topActions}>
          <LanguageSwitch />
          <SignOutButton />
        </View>
      </View>
      <View role="main" style={styles.main}>
        <View style={styles.heading}>
          {step ? (
            <Text variant="label" tone="sea">
              {t.welcome.step(step, 2)}
            </Text>
          ) : null}
          <Text variant="title" level={1}>
            {title}
          </Text>
          <Text tone="muted">{text}</Text>
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

function AcceptTerms({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t } = useI18n();
  return (
    <Checkbox checked={checked} onChange={onChange} label={t.welcome.acceptLabel}>
      <Text>
        {t.welcome.acceptBefore}
        <TextLink href="/terms" newTab>
          {t.welcome.terms}
        </TextLink>
        {t.welcome.acceptMiddle}
        <TextLink href="/privacy" newTab>
          {t.welcome.privacy}
        </TextLink>
      </Text>
    </Checkbox>
  );
}

function BusinessStep({ email }: { email: string }) {
  const { t } = useI18n();
  const acceptTerms = useMutation(api.users.acceptTerms);
  const create = useMutation(api.companies.create);
  const [issuer, setIssuer] = useState<IssuerFields>({ ...EMPTY_ISSUER, email });
  const [accepted, setAccepted] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [submit, busy] = useTask(async () => {
    setAttempted(true);
    if (!issuerValid(issuer)) focusFirstError();
    if (!issuerValid(issuer) || !accepted) return;
    await acceptTerms({ version: TERMS_VERSION });
    // The new business makes the route show the next step.
    await create({ issuer });
  });
  return (
    <Frame title={t.welcome.title} text={t.welcome.text} step={1}>
      <View style={styles.form}>
        <IssuerForm value={issuer} onChange={setIssuer} showErrors={attempted} />
        <View style={styles.accept}>
          <AcceptTerms checked={accepted} onChange={setAccepted} />
          {attempted && !accepted ? (
            <Text variant="small" tone="danger" live>
              {t.welcome.mustAccept}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <Button label={t.common.continue} onPress={submit} loading={busy} />
        </View>
      </View>
    </Frame>
  );
}

function NewTerms() {
  const { t } = useI18n();
  const router = useRouter();
  const acceptTerms = useMutation(api.users.acceptTerms);
  const [accepted, setAccepted] = useState(false);
  const [submit, busy] = useTask(async () => {
    await acceptTerms({ version: TERMS_VERSION });
    router.replace("/home");
  });
  return (
    <Frame title={t.welcome.newTermsTitle} text={t.welcome.newTermsText}>
      <AcceptTerms checked={accepted} onChange={setAccepted} />
      <View style={styles.actions}>
        <Button label={t.common.continue} onPress={submit} loading={busy} disabled={!accepted} />
      </View>
    </Frame>
  );
}

function DesignStep() {
  const { t } = useI18n();
  const router = useRouter();
  const wide = useWide();
  const { saved, save } = useDesign();
  const [design, setDesign] = useState(saved);
  const [finish, busy] = useTask(async () => {
    await save({ before: saved, after: design });
    router.replace("/home");
  });
  return (
    <Frame title={t.welcome.designTitle} text={t.welcome.designText} step={2}>
      <View style={wide ? styles.columns : styles.stack}>
        <View style={wide ? styles.column : styles.stack}>
          <DesignEditor value={design} onChange={setDesign} />
          <View style={styles.actions}>
            <Button
              label={t.welcome.finish}
              onPress={finish}
              loading={busy}
              disabled={!designComplete(design)}
            />
            <Button kind="ghost" label={t.welcome.skip} href="/home" />
          </View>
        </View>
        <View style={[styles.preview, wide && styles.flex]}>
          <SamplePreview design={design} />
        </View>
      </View>
    </Frame>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  page: { padding: space.xl, gap: space.xxl, width: "100%", maxWidth: 1120, alignSelf: "center" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  topActions: { flexDirection: "row", alignItems: "center" },
  main: { gap: space.xxl },
  heading: { gap: space.xs },
  form: { maxWidth: 640, gap: space.xl },
  accept: { gap: space.sm },
  actions: { flexDirection: "row", gap: space.sm },
  columns: { flexDirection: "row", gap: 56 },
  stack: { gap: space.xxl },
  column: { flex: 1, gap: space.xxl },
  flex: { flex: 1 },
  preview: { padding: space.xl, backgroundColor: color.canvas, borderRadius: 16 },
});
