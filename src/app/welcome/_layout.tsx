import { Redirect, Slot } from "expo-router";
import { useSession } from "@/features/session/useSession";
import { AnswersProvider } from "@/features/welcome/Answers";
import { Welcome } from "@/features/welcome/Welcome";
import { LoadingPage } from "@/ui/Page";

/**
 * Every question is a visit of its own. The page is around them instead of inside of each, so the
 * answers are kept and the photo goes from one question to the next.
 */
export default function WelcomeLayout() {
  const session = useSession();
  return (
    <AnswersProvider>
      <Slot />
      {session.state === "loading" ? (
        <LoadingPage />
      ) : session.state === "signedOut" ? (
        <Redirect href="/" />
      ) : (
        <Welcome me={session.me} />
      )}
    </AnswersProvider>
  );
}
