import type { FunctionReturnType } from "convex/server";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentProps, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@convex/_generated/api";
import { TERMS_VERSION } from "@shared/legal";
import { CompanyProvider } from "@/features/company/CompanyContext";
import { LogoAndColor } from "@/features/company/DesignEditor";
import {
  EMPTY_ISSUER,
  type IssuerField,
  issuerValid,
  type IssuerFields,
  IssuerForm,
} from "@/features/company/IssuerForm";
import { SamplePreview } from "@/features/company/SamplePreview";
import { designComplete, useDesign } from "@/features/company/useDesign";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { type Dictionary, useI18n } from "@/i18n";
import { focusFirstError } from "@/lib/browser";
import { useTask, useWide } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Choice";
import { Logo } from "@/ui/Logo";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, space } from "@/ui/theme";
import { SignOutButton } from "@/features/session/SignOutButton";
import { useMutation } from "@/lib/online";
import { useAnswers } from "./Answers";

type Me = NonNullable<FunctionReturnType<typeof api.users.me>>;

/** Short steps for a new business, or one when only the terms changed. */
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
  actions,
  aside,
  children,
}: {
  title: string;
  text: string;
  step?: number;
  /** The way back and the way on: right under the content, or always in sight on a phone. */
  actions: React.ReactNode;
  /** Next to the content, or under it on a phone. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  return (
    <View style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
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
              <View style={styles.progress}>
                <View aria-hidden style={styles.bars}>
                  {Array.from({ length: STEPS }, (_, index) => (
                    <View key={index} style={[styles.bar, index < step && styles.barDone]} />
                  ))}
                </View>
                <Text variant="label" tone="sea">
                  {t.welcome.step(step, STEPS)}
                </Text>
              </View>
            ) : null}
            <Text variant="title" level={1}>
              {title}
            </Text>
            <Text tone="muted">{text}</Text>
          </View>
          <View style={wide && aside ? styles.columns : styles.stack}>
            <View style={[styles.stack, wide && (aside ? styles.flex : styles.form)]}>
              {children}
              {wide ? <View style={styles.actions}>{actions}</View> : null}
            </View>
            {aside ? <View style={[styles.preview, wide && styles.flex]}>{aside}</View> : null}
          </View>
        </View>
      </ScrollView>
      {wide ? null : (
        <View
          style={[
            styles.actions,
            styles.footer,
            { paddingBottom: Math.max(space.md, insets.bottom) },
          ]}
        >
          {actions}
        </View>
      )}
    </View>
  );
}

/** The button that goes on, as wide as it can be on a phone. */
function Forward(props: ComponentProps<typeof Button>) {
  const wide = useWide();
  return (
    <View style={wide ? styles.forward : styles.flex}>
      <Button {...props} />
    </View>
  );
}

function AcceptTerms({
  checked,
  onChange,
  invalid,
}: {
  checked: boolean;
  invalid?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t } = useI18n();
  return (
    <Checkbox checked={checked} onChange={onChange} label={t.welcome.acceptLabel} invalid={invalid}>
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

type StepName = keyof Dictionary["welcome"]["steps"];

/** The questions for a new business, a few fields at a time. */
const QUESTIONS: readonly { name: StepName; fields: readonly IssuerField[] }[] = [
  { name: "name", fields: ["legalName", "tradeName"] },
  { name: "address", fields: ["address"] },
  { name: "numbers", fields: ["persoonsnummer", "kvkNumber"] },
  { name: "contact", fields: ["email", "phone", "website"] },
];
/** The design comes after the questions. */
const STEPS = QUESTIONS.length + 1;

const stepHref = (index: number): Href => ({
  pathname: "/welcome",
  params: { step: QUESTIONS[index]?.name },
});

/** The step is in the address, so the Back button of the browser returns to the last question. */
function BusinessStep({ email }: { email: string }) {
  const { step } = useLocalSearchParams<{ step?: string }>();
  const { answers } = useAnswers();
  const issuer = answers?.issuer ?? { ...EMPTY_ISSUER, email };
  const asked = QUESTIONS.findIndex(({ name }) => name === step);
  const unanswered = QUESTIONS.findIndex(({ fields }) => !issuerValid(issuer, fields));
  // An address opened later may be ahead of what was answered.
  const index = Math.max(0, unanswered === -1 ? asked : Math.min(asked, unanswered));
  return (
    <Question key={index} index={index} issuer={issuer} accepted={answers?.accepted ?? false} />
  );
}

function Question({
  index,
  issuer,
  accepted,
}: {
  index: number;
  issuer: IssuerFields;
  accepted: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { setAnswers, clearAnswers } = useAnswers();
  const acceptTerms = useMutation(api.users.acceptTerms);
  const create = useMutation(api.companies.create);
  const [attempted, setAttempted] = useState(false);
  const { name, fields } = QUESTIONS[index]!;
  const last = index === QUESTIONS.length - 1;
  const [next, busy] = useTask(async () => {
    setAttempted(true);
    if (!issuerValid(issuer, fields) || (last && !accepted)) return focusFirstError();
    if (!last) return router.push(stepHref(index + 1));
    await acceptTerms({ version: TERMS_VERSION });
    // The new business makes the route show the design.
    await create({ issuer });
    clearAnswers();
    // The questions are over, so Back does not go through them again.
    if (router.canDismiss()) router.dismissAll();
  });
  // After a reload there is nothing behind this step.
  const back = () => (router.canDismiss() ? router.back() : router.replace(stepHref(index - 1)));
  return (
    <Frame
      title={t.welcome.steps[name].title}
      text={t.welcome.steps[name].text}
      step={index + 1}
      actions={
        <>
          {index > 0 ? (
            <Button kind="secondary" label={t.common.back} onPress={back} disabled={busy} />
          ) : null}
          <Forward label={t.common.continue} onPress={next} loading={busy} />
        </>
      }
    >
      <IssuerForm
        value={issuer}
        onChange={(issuer) => setAnswers({ issuer, accepted })}
        showErrors={attempted}
        fields={fields}
        focusFirst={index > 0}
        onSubmit={next}
      />
      {last ? (
        <View style={styles.accept}>
          <AcceptTerms
            checked={accepted}
            invalid={attempted && !accepted}
            onChange={(accepted) => setAnswers({ issuer, accepted })}
          />
          {attempted && !accepted ? (
            <Text variant="small" tone="danger" live>
              {t.welcome.mustAccept}
            </Text>
          ) : null}
        </View>
      ) : null}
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
    <Frame
      title={t.welcome.newTermsTitle}
      text={t.welcome.newTermsText}
      actions={
        <Forward label={t.common.continue} onPress={submit} loading={busy} disabled={!accepted} />
      }
    >
      <AcceptTerms checked={accepted} onChange={setAccepted} />
    </Frame>
  );
}

function DesignStep() {
  const { t } = useI18n();
  const router = useRouter();
  const { saved, save } = useDesign();
  const [design, setDesign] = useState(saved);
  const [finish, busy] = useTask(async () => {
    await save({ before: saved, after: design });
    router.replace("/home");
  });
  return (
    <Frame
      title={t.welcome.designTitle}
      text={t.welcome.designText}
      step={STEPS}
      actions={
        <>
          <Button kind="secondary" label={t.welcome.skip} href="/home" />
          <Forward
            label={t.welcome.finish}
            onPress={finish}
            loading={busy}
            disabled={!designComplete(design)}
          />
        </>
      }
      aside={<SamplePreview design={design} />}
    >
      <LogoAndColor value={design} onChange={setDesign} />
    </Frame>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.xl, gap: space.xxl, width: "100%", maxWidth: 1120, alignSelf: "center" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  topActions: { flexDirection: "row", alignItems: "center" },
  main: { gap: space.xxl },
  heading: { gap: space.xs },
  progress: { gap: space.sm, maxWidth: 320, marginBottom: space.md },
  bars: { flexDirection: "row", gap: space.xs },
  bar: { flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: color.sunken },
  barDone: { backgroundColor: color.sea },
  form: { maxWidth: 640 },
  accept: { gap: space.sm },
  footer: {
    paddingTop: space.md,
    paddingHorizontal: space.xl,
    borderTopWidth: 1,
    borderTopColor: color.line,
    backgroundColor: color.surface,
  },
  actions: { flexDirection: "row", gap: space.sm },
  forward: { minWidth: 160 },
  columns: { flexDirection: "row", gap: 56 },
  stack: { gap: space.xxl },
  flex: { flex: 1 },
  preview: { padding: space.xl, backgroundColor: color.canvas, borderRadius: 16 },
});
