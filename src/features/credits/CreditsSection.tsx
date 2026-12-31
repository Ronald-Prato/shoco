import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Feedback";
import { View } from "@/ui/primitives";
import { Section } from "@/ui/Section";
import { Text } from "@/ui/Text";
import { useAskForCredits, useCredits } from "./useCredits";

/** In the settings of the account. */
export function CreditsSection() {
  const { t } = useI18n();
  const c = t.credits;
  const credits = useCredits();
  const [ask, asking] = useAskForCredits();
  return (
    <Section title={c.title} text={`${c.text} ${c.free}`}>
      {credits ? (
        <>
          <Text variant="strong" tone={credits.left === 0 ? "danger" : "ink"} live>
            {c.leftOf(credits.left, credits.granted)}
          </Text>
          {!credits.few ? null : credits.requested ? (
            <Notice>
              <Text live>{c.asked}</Text>
            </Notice>
          ) : (
            <View style={{ alignItems: "flex-start" }}>
              <Button kind="secondary" label={c.ask} onPress={ask} loading={asking} />
            </View>
          )}
        </>
      ) : null}
    </Section>
  );
}
