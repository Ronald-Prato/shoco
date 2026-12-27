import type { Href } from "expo-router";
import { Button } from "./Button";
import { StyleSheet, View } from "./primitives";
import { space } from "./theme";

/** Above the title of a page, to the list it belongs to. */
export function BackLink({ label, href }: { label: string; href: Href }) {
  return (
    <View style={styles.back}>
      <Button small kind="ghost" icon="chevron-left" label={label} href={href} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The text lines up with the title, not the edge of the button.
  back: { alignSelf: "flex-start", marginLeft: -space.md, marginBottom: -space.md },
});
