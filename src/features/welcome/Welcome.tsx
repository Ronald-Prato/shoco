import type { FunctionReturnType } from "convex/server";
import { type Href, Redirect, useGlobalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { TERMS_VERSION } from "@shared/legal";
import {
  EMPTY_ISSUER,
  type IssuerField,
  IssuerForm,
  issuerValid,
} from "@/features/company/IssuerForm";
import { SignOutButton } from "@/features/session/SignOutButton";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { type Dictionary, documentLanguage, useI18n } from "@/i18n";
import { focusFirstError } from "@/lib/fields";
import { useTask, useWide } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { Button, IconButton, LARGE } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Checkbox } from "@/ui/Choice";
import { Logo } from "@/ui/Logo";
import {
  AnimatePresence,
  BEAT,
  LEAVING,
  morph,
  MotionView,
  type MotionViewProps,
  TIME,
  useStill,
} from "@/ui/motion";
import { Page, PageDock, PageTitle } from "@/ui/Page";
import { StyleSheet, View } from "@/ui/primitives";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, space } from "@/ui/theme";
import { useAnswers } from "./Answers";
import { Stage } from "./Stage";

type Me = NonNullable<FunctionReturnType<typeof api.users.me>>;

/** Short steps for a new business, or one when only the terms changed. */
export function Welcome({ me }: { me: Me }) {
  if (me.hasCompany && me.termsAccepted) {
    return <Redirect href="/receipts" />;
  }
  return me.hasCompany ? <NewTerms /> : <Questions email={me.email ?? ""} />;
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
const STEPS = QUESTIONS.length;

const stepHref = (index: number): Href => ({
  pathname: "/welcome",
  params: { step: QUESTIONS[index]?.name },
});

/** How far to the side what is asked next comes from. */
const ASIDE = 36;

/** The step is in the address, so the Back button of the browser returns to the last question. */
function Questions({ email }: { email: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const wide = useWide();
  const { step } = useGlobalSearchParams<{ step?: string }>();
  const { answers, setAnswers, clearAnswers } = useAnswers();
  const acceptTerms = useMutation(api.users.acceptTerms);
  const create = useMutation(api.companies.create);

  const issuer = answers?.issuer ?? { ...EMPTY_ISSUER, email };
  const accepted = answers?.accepted ?? false;
  const asked = QUESTIONS.findIndex(({ name }) => name === step);
  const unanswered = QUESTIONS.findIndex(({ fields }) => !issuerValid(issuer, fields));
  // An address opened later may be ahead of what was answered.
  const index = Math.max(0, unanswered === -1 ? asked : Math.min(asked, unanswered));
  const { name, fields } = QUESTIONS[index]!;
  const last = index === STEPS - 1;

  const [attempted, setAttempted] = useState(false);
  /** The step on screen, and the side it came from. */
  const [shown, setShown] = useState({ index, side: 0 });
  if (shown.index !== index) {
    setShown({ index, side: index > shown.index ? ASIDE : -ASIDE });
    setAttempted(false);
  }
  const arrival = (turn: number): MotionViewProps => ({
    initial: shown.side === 0 ? { opacity: 0, y: 14 } : { opacity: 0, x: shown.side },
    animate: shown.side === 0 ? { opacity: 1, y: 0 } : { opacity: 1, x: 0 },
    transition: { duration: TIME.move, delay: (shown.side === 0 ? 0 : LEAVING) + turn * BEAT },
  });

  const [next, busy] = useTask(async () => {
    setAttempted(true);
    if (!issuerValid(issuer, fields) || (last && !accepted)) return focusFirstError();
    if (!last) return router.push(stepHref(index + 1));
    await acceptTerms({ version: TERMS_VERSION });
    // The new business makes the route lead to the app.
    await create({ issuer, language: documentLanguage(locale) });
    clearAnswers();
    // The questions are over, so Back does not go through them again.
    if (router.canDismiss()) router.dismissAll();
  });
  // After a reload there is nothing behind this step.
  const back = () => (router.canDismiss() ? router.back() : router.replace(stepHref(index - 1)));

  return (
    <Stage
      step={index}
      bar={
        <>
          <LanguageSwitch />
          <SignOutButton />
        </>
      }
      actions={
        <>
          <WayBack shown={index > 0} disabled={busy} onPress={back} />
          <View style={styles.flex}>
            <Button large kind="brand" label={t.common.continue} onPress={next} loading={busy} />
          </View>
        </>
      }
    >
      <PageTitle>{t.welcome.steps[name].title}</PageTitle>
      <Progress step={index + 1} />
      <AnimatePresence mode="wait">
        <MotionView
          key={name}
          exit={{ opacity: 0, transition: { duration: TIME.quick } }}
          style={styles.question}
        >
          <MotionView {...arrival(0)} style={styles.asked}>
            <Text variant="title" level={1} style={styles.title}>
              {t.welcome.steps[name].title}
            </Text>
            <Text tone="muted">{t.welcome.steps[name].text}</Text>
          </MotionView>
          <IssuerForm
            value={issuer}
            onChange={(issuer) => setAnswers({ issuer, accepted })}
            showErrors={attempted}
            fields={fields}
            // On a phone the keyboard would cover half of the step before anybody has seen it.
            focusFirst={wide && index > 0}
            onSubmit={next}
            arrival={(turn) => arrival(turn + 1)}
          />
          {last ? (
            <MotionView {...arrival(3)} style={styles.accept}>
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
            </MotionView>
          ) : null}
        </MotionView>
      </AnimatePresence>
    </Stage>
  );
}

/** The first step has none: its room opens beside the button that goes on. */
function WayBack({
  shown,
  disabled,
  onPress,
}: {
  shown: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { t } = useI18n();
  const still = useStill();
  return (
    <View style={[{ width: shown ? LARGE + space.sm : 0 }, still ? null : morph]}>
      {shown ? (
        <MotionView
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          style={styles.back}
        >
          <IconButton
            framed
            large
            icon="chevron-left"
            label={t.common.back}
            onPress={onPress}
            disabled={disabled}
          />
        </MotionView>
      ) : null}
    </View>
  );
}

function Progress({ step }: { step: number }) {
  const { t } = useI18n();
  const still = useStill();
  return (
    <View style={styles.progress}>
      <View aria-hidden style={styles.bars}>
        {QUESTIONS.map(({ name }, index) => (
          <View key={name} style={styles.bar}>
            <View
              style={[
                styles.barDone,
                { width: index < step ? "100%" : "0%" },
                still ? null : morph,
              ]}
            />
          </View>
        ))}
      </View>
      <Text variant="label" tone="muted" live>
        {t.welcome.step(step, STEPS)}
      </Text>
    </View>
  );
}

function NewTerms() {
  const { t } = useI18n();
  const router = useRouter();
  const wide = useWide();
  const acceptTerms = useMutation(api.users.acceptTerms);
  const [accepted, setAccepted] = useState(false);
  const [submit, busy] = useTask(async () => {
    await acceptTerms({ version: TERMS_VERSION });
    router.replace("/receipts");
  });
  const action = (
    <View style={wide ? styles.forward : styles.flex}>
      <Button
        kind="brand"
        label={t.common.continue}
        onPress={submit}
        loading={busy}
        disabled={!accepted}
      />
    </View>
  );
  return (
    <Page
      task
      title={t.welcome.newTermsTitle}
      text={t.welcome.newTermsText}
      brand={<Logo />}
      actions={
        <>
          <LanguageSwitch />
          <SignOutButton />
        </>
      }
      width={720}
    >
      <Card style={styles.form}>
        <AcceptTerms checked={accepted} onChange={setAccepted} />
        {wide ? <View style={styles.actions}>{action}</View> : null}
      </Card>
      {wide ? null : (
        <PageDock>
          <View style={styles.actions}>{action}</View>
        </PageDock>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: space.lg },
  bars: { flex: 1, maxWidth: 200, flexDirection: "row", gap: space.xs },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    overflow: "hidden",
    backgroundColor: color.sunken,
  },
  barDone: { height: 4, borderRadius: radius.pill, backgroundColor: color.sun },
  question: { gap: space.xl - 4 },
  asked: { gap: space.xs },
  title: { fontSize: 26, lineHeight: 31 },
  accept: { gap: space.sm },
  back: { width: LARGE },
  form: { gap: space.xl },
  actions: { flexDirection: "row", gap: space.sm },
  forward: { minWidth: 160 },
  flex: { flex: 1 },
});
