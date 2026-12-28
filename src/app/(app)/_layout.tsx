import { Redirect, Slot } from "expo-router";
import { CompanyProvider } from "@/features/company/CompanyContext";
import { useSession } from "@/features/session/useSession";
import { LoadingPage } from "@/ui/Page";

/** Everything in here needs a signed-in user with a business. */
export default function AppLayout() {
  const session = useSession();
  switch (session.state) {
    case "loading":
      return <LoadingPage />;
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
