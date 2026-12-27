import { Redirect } from "expo-router";

/** Only the apps come back from Google here. */
export function SignedIn() {
  return <Redirect href="/" />;
}
