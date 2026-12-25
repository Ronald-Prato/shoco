import { Redirect, Slot } from "expo-router";
import { CompanyProvider } from "@/features/company/CompanyContext";
import { useSession } from "@/features/session/useSession";
import { Loading } from "@/ui/Feedback";

/** Everything in here needs a signed-in user with a business. */
export default function AppLayout() {
  const session = useSession();
  switch (session.state) {
    case "loading":
      return <Loading fill />;
    case "signedOut":
      return <Redirect href="/" />;
    case "welcome":
      return <Redirect href="/welcome" />;
    case "ready":
      return (
        <CompanyProvider>
          <Slot />
        </CompanyProvider>
      );
  }
}
