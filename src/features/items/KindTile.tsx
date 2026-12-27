import type { ItemKind } from "@shared/items";
import { Icon, type IconName } from "@/ui/Icon";
import { StyleSheet, View } from "@/ui/primitives";
import { color, radius } from "@/ui/theme";

const LOOKS: Record<ItemKind, { icon: IconName; tint: string; background: string }> = {
  product: { icon: "package", tint: color.sea, background: color.seaSoft },
  service: { icon: "briefcase", tint: color.sunText, background: color.sunSoft },
};

/** Tells products from services at a glance. The text next to it says the same. */
export function KindTile({ kind }: { kind: ItemKind }) {
  const { icon, tint, background } = LOOKS[kind];
  return (
    <View aria-hidden style={[styles.tile, { backgroundColor: background }]}>
      <Icon name={icon} size={20} tint={tint} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
