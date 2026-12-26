import { type Href, Link } from "expo-router";
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Button, IconButton, type WebState } from "./Button";
import { Icon, type IconName } from "./Icon";
import { fade, MotionView, TIME, useFarewell } from "./motion";
import { Text } from "./Text";
import { color, radius, space } from "./theme";

export type MenuItem = { label: string; danger?: boolean } & (
  | { icon: IconName; selected?: undefined }
  /** One of several to choose from. A check marks the chosen one. */
  | { selected: boolean; icon?: undefined }
) &
  ({ onPress: () => void; href?: undefined } | { href: Href; onPress?: undefined });

const WIDTH = 248;

type MenuProps = {
  label: string;
  items: readonly MenuItem[];
  /** What the button shows instead of "…". */
  trigger?: { icon: IconName; label: string };
};

export function Menu({ label, items, trigger }: MenuProps) {
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const window = useWindowDimensions();
  const close = () => setPosition(null);
  const open = () =>
    anchor.current?.measureInWindow((x, y, width, height) => {
      const tall = items.length * 44 + space.lg;
      const below = y + height + 4;
      setPosition({
        top: below + tall > window.height ? Math.max(space.sm, y - tall - 4) : below,
        left: Math.max(space.sm, x + width - WIDTH),
      });
    });
  if (items.length === 0) return null;
  return (
    <View ref={anchor} collapsable={false}>
      {trigger ? (
        <Button
          small
          kind="ghost"
          {...trigger}
          spoken={`${label}: ${trigger.label}`}
          onPress={open}
          expanded={position !== null}
        />
      ) : (
        <IconButton icon="ellipsis" label={label} onPress={open} expanded={position !== null} />
      )}
      <Modal aria-label={label} visible={position !== null} transparent onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} aria-hidden tabIndex={-1} />
        <MenuList label={label} style={position}>
          {items.map((item) => {
            const row = (
              <Pressable
                key={item.label}
                {...(item.selected === undefined
                  ? { role: "menuitem" }
                  : ({ role: "menuitemradio", "aria-checked": item.selected } as object))}
                onPress={() => {
                  close();
                  item.onPress?.();
                }}
                style={styles.item}
              >
                {(state: WebState) => (
                  <>
                    <View style={[styles.hover, state.hovered && styles.hovered]} />
                    {item.icon ? (
                      <Icon name={item.icon} tint={item.danger ? color.danger : color.muted} />
                    ) : (
                      <View style={!item.selected && styles.unselected}>
                        <Icon name="check" tint={color.sea} />
                      </View>
                    )}
                    <Text tone={item.danger ? "danger" : "ink"}>{item.label}</Text>
                  </>
                )}
              </Pressable>
            );
            return item.href ? (
              <Link key={item.label} href={item.href} onPress={close} asChild>
                {row}
              </Link>
            ) : (
              row
            );
          })}
        </MenuList>
      </Modal>
    </View>
  );
}

const STEPS: Record<string, (index: number, count: number) => number> = {
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowUp: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** Takes the focus when it opens, and the arrows move it. */
function MenuList({
  label,
  style,
  children,
}: {
  label: string;
  style: { top: number; left: number } | null;
  children: ReactNode;
}) {
  const list = useRef<ComponentRef<typeof View>>(null);
  useFarewell(list);
  const items = () => {
    const element = list.current as unknown as HTMLElement | null;
    return [...(element?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
  };
  useEffect(() => {
    // A frame later, once the modal has noted where to return the focus when it closes.
    const frame = requestAnimationFrame(() => items()[0]?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const all = items();
    all[step(all.indexOf(document.activeElement as HTMLElement), all.length)]?.focus();
  };
  return (
    <MotionView
      ref={list}
      role="menu"
      aria-label={label}
      initial={{ opacity: 0, scale: 0.92, y: -6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: TIME.quick * 1.3 }}
      style={[styles.menu, style]}
      {...({ onKeyDown } as object)}
    >
      {children}
    </MotionView>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: "absolute",
    // It grows from the button.
    transformOrigin: "top right",
    width: WIDTH,
    padding: space.sm - 2,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.raised,
    boxShadow: "0 12px 32px rgba(19, 33, 30, 0.16)",
  },
  item: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.sm + 2,
  },
  hover: {
    position: "absolute",
    inset: 0,
    borderRadius: radius.sm + 2,
    backgroundColor: color.canvas,
    opacity: 0,
    ...fade,
  },
  hovered: { opacity: 1 },
  /** It keeps its place, so the names line up. */
  unselected: { opacity: 0 },
});
