import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { TextField } from "@/ui/Field";
import { space } from "@/ui/theme";

/** Only in builds made for tests. Real deployments also refuse these accounts on the server. */
export const testSignInEnabled = process.env.EXPO_PUBLIC_TEST_SIGN_IN === "enabled";

const PASSWORD = "local-tests-only";

export function TestSignIn() {
  const { signIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp } = useSignUpWithUsernamePassword(api.auth);
  const [username, setUsername] = useState("tester");
  const [start, busy] = useTask(async () => {
    const credentials = { username, password: PASSWORD };
    const known = await signIn(credentials);
    if (known.status === "complete") return;
    const created = await signUp(credentials);
    if (created.status !== "complete") throw new Error(created.userError.error);
  });
  return (
    <View style={{ gap: space.md, maxWidth: 360 }}>
      <TextField
        label="Test user"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
      />
      <Button kind="secondary" label="Continue as test user" onPress={start} loading={busy} />
    </View>
  );
}
