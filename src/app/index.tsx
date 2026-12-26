import { Redirect } from "expo-router";
import { Landing } from "@/features/landing/Landing";
import { useSession } from "@/features/session/useSession";
import { Loading } from "@/ui/Feedback";

export default function Index() {
  const session = useSession();
  switch (session.state) {
    case "loading":
      return <Loading fill />;
    case "signedOut":
      return <Landing />;
    case "welcome":
      return <Redirect href="/welcome" />;
    case "ready":
      return <Redirect href="/receipts" />;
  }
}
