import { Redirect } from "expo-router";
import { useSession } from "@/features/session/useSession";
import { Welcome } from "@/features/welcome/Welcome";
import { Loading } from "@/ui/Feedback";

export default function WelcomeRoute() {
  const session = useSession();
  switch (session.state) {
    case "loading":
      return <Loading fill />;
    case "signedOut":
      return <Redirect href="/" />;
    default:
      return <Welcome me={session.me} />;
  }
}
