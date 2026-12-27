import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import { Modal, StyleSheet, useWindowDimensions, View } from "./primitives";
import { useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { IconButton } from "./Button";
import { Rise, useFarewell } from "./motion";
import { Pan } from "./Pan";
import { Text } from "./Text";
import { color, SAFE_TOP, space } from "./theme";

const LEVELS = [1, 1.5, 2, 2.5, 3];
/** The widest a page is at the first level. */
const MAX_WIDTH = 860;

/** A document on the whole screen, large enough to read, that scrolls in every direction. */
export function DocumentViewer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  /** Takes the width it is given. */
  children: ReactNode;
}) {
  return (
    <Modal aria-label={title} visible transparent onRequestClose={onClose}>
      <Viewer title={title} onClose={onClose}>
        {children}
      </Viewer>
    </Modal>
  );
}

function Viewer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const screen = useRef<ComponentRef<typeof View>>(null);
  useFarewell(screen);
  const window = useWindowDimensions();
  // The text of an A4 page is tiny on a phone until it is twice as wide as the screen.
  const [level, setLevel] = useState(useWide() ? 0 : 2);
  const width = Math.min(window.width - 2 * space.md, MAX_WIDTH) * LEVELS[level]!;
  return (
    <Rise ref={screen} from={24} style={styles.screen}>
      <View style={styles.bar}>
        <Text variant="heading" level={2} lines={1} style={styles.title}>
          {title}
        </Text>
        <IconButton
          icon="zoom-out"
          label={t.viewer.zoomOut}
          disabled={level === 0}
          onPress={() => setLevel(level - 1)}
        />
        <IconButton
          icon="zoom-in"
          label={t.viewer.zoomIn}
          disabled={level === LEVELS.length - 1}
          onPress={() => setLevel(level + 1)}
        />
        <IconButton icon="x" label={t.common.close} onPress={onClose} />
      </View>
      <Pan label={title}>
        <View style={[styles.page, { width }]}>{children}</View>
      </Pan>
    </Rise>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0, paddingTop: SAFE_TOP as never, backgroundColor: color.canvas },
  bar: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    backgroundColor: color.surface,
  },
  title: { flex: 1 },
  page: { marginHorizontal: "auto", flexShrink: 0 },
});
