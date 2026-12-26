import { useOauth, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { api } from "@convex/_generated/api";
import { useI18n } from "@/i18n";
import type { WebState } from "@/ui/Button";
import { Notice } from "@/ui/Feedback";
import { fade, press } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";

/** Google's mark and wording, as its branding guidelines ask. */
function GoogleMark() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48" aria-hidden>
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

export function GoogleButton() {
  const { t } = useI18n();
  const { signIn } = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  const start = async () => {
    setStarting(true);
    setFailed(false);
    const result = await signIn();
    if (result.status === "redirect") return;
    console.error("Google sign-in did not start", result.userError.cause);
    setFailed(true);
    setStarting(false);
  };
  const error = failed ? "OTHER_ERROR" : flowError?.error;
  return (
    <View style={styles.stack}>
      <Pressable
        {...press()}
        role="button"
        aria-busy={starting}
        disabled={starting}
        onPress={() => void start()}
        style={(state: WebState) => [styles.button, state.hovered && styles.hovered]}
      >
        {starting ? <ActivityIndicator size="small" color={color.sea} /> : <GoogleMark />}
        <Text variant="strong">{starting ? t.landing.starting : t.landing.google}</Text>
      </Pressable>
      {error && !starting ? <Notice tone="danger">{t.landing.errors[error]}</Notice> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md, alignSelf: "stretch", maxWidth: 360 },
  button: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
    ...fade,
  },
  hovered: { backgroundColor: color.canvas },
});
