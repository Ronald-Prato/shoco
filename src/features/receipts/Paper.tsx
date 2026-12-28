import type { ReactNode } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { alwaysLight, color } from "@/ui/theme";
import { MouthShade, Printer, Teeth } from "./Printer";
import { TORN_HEIGHT } from "./printRun";

export { PAPER_WIDTH } from "./Printer";

/** The end of a strip of paper, where a blade with teeth cut it. */
export const TornEdge = () => <Teeth count={34} height={TORN_HEIGHT} fill={color.surface} />;

/** A strip of paper that hangs from the printer and ends in a torn edge. */
export function Paper({ children }: { children: ReactNode }) {
  return (
    <Printer>
      <View {...alwaysLight} style={styles.paper}>
        <View style={styles.sheet}>{children}</View>
        <TornEdge />
      </View>
      <MouthShade />
    </Printer>
  );
}

const styles = StyleSheet.create({
  paper: { filter: "drop-shadow(0 6px 14px rgba(11, 27, 47, 0.14))" as never },
  sheet: { backgroundColor: color.surface },
});
