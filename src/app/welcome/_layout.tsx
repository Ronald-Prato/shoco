import { Slot } from "expo-router";
import { AnswersProvider } from "@/features/welcome/Answers";

/** Every question is a visit of its own, so the answers are kept around them. */
export default function WelcomeLayout() {
  return (
    <AnswersProvider>
      <Slot />
    </AnswersProvider>
  );
}
