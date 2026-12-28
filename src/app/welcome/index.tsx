import { Redirect } from "expo-router";
import { useSession } from "@/features/session/useSession";
import { Welcome } from "@/features/welcome/Welcome";
import { LoadingPage } from "@/ui/Page";

export default function WelcomeRoute() {
  const session = useSession();
  switch (session.state) {
    case "loading":
      return <LoadingPage />;
    case "signedOut":
      return <Redirect href="/" />;
    default:
      return <Welcome me={session.me} />;
  }
}
