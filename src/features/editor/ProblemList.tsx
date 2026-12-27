import type { ComponentRef, Ref } from "react";
import { Pressable, View } from "@/ui/primitives";
import { useI18n } from "@/i18n";
import { Notice } from "@/ui/Feedback";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { focusProblem, type Problem } from "./problems";

/** More than this is not a list to read. The next ones appear as these are corrected. */
const SHOWN = 6;
/** Problems that are corrected in the settings. */
const SETTINGS: Partial<Record<Problem["field"], "business" | "invoicing">> = {
  issuer: "business",
  footer: "invoicing",
  number: "invoicing",
};

/** What to correct before issuing. Every entry leads to its field. */
export function ProblemList({
  problems,
  ref,
}: {
  problems: readonly Problem[];
  ref: Ref<ComponentRef<typeof View>>;
}) {
  const { t } = useI18n();
  const e = t.editor;
  return (
    <Notice tone="danger" ref={ref}>
      <Text variant="strong">{e.missingTitle}</Text>
      <View role="list" style={{ alignItems: "flex-start" }}>
        {problems.slice(0, SHOWN).map((problem) => {
          const section = SETTINGS[problem.field];
          return (
            <View key={`${problem.field} ${problem.line} ${problem.fullText}`} role="listitem">
              {section ? (
                <TextLink href={{ pathname: "/settings", params: { section } }}>
                  {problem.fullText}
                </TextLink>
              ) : (
                <Pressable role="button" onPress={() => focusProblem(problem)}>
                  <Text style={{ textDecorationLine: "underline", paddingVertical: 4 }}>
                    {problem.fullText}
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
      {problems.length > SHOWN ? <Text>{e.moreProblems(problems.length - SHOWN)}</Text> : null}
    </Notice>
  );
}
