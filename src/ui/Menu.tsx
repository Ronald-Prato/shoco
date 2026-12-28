import type { Href } from "expo-router";
import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import { Link } from "./Link";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "./primitives";
import { Button, type ButtonProps, IconButton, type WebState } from "./Button";
import { useMenuKeys } from "./focus";
import { Icon, type IconName } from "./Icon";
import { fade, MotionView, TIME, useFarewell } from "./motion";
import { Text } from "./Text";
import { color, radius, shadow, space } from "./theme";

export type MenuItem = {
  label: string;
  danger?: boolean;
  /** It leads to the page on screen. */
  current?: boolean;
} & (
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
  trigger?: Pick<ButtonProps, "icon" | "label" | "kind" | "small" | "stretch">;
  /** With "…": on a round surface of its own. */
  framed?: boolean;
  /** How a button of its own looks, for places where neither of those fits. */
  children?: (state: { pressed: boolean }) => ReactNode;
};

type Position = { top: number; left: number; transformOrigin: string };

export function Menu({ label, items, trigger, framed, children }: MenuProps) {
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const window = useWindowDimensions();
  const close = () => setPosition(null);
  const open = () =>
    anchor.current?.measureInWindow((x, y, width, height) => {
      const tall = items.length * 44 + space.lg;
      // A button of its own may be on a bar, which the menu keeps clear of.
      const gap = children ? space.lg : space.xs;
      const below = y + height + gap;
      const above = below + tall > window.height;
      setPosition({
        top: above ? Math.max(space.sm, y - tall - gap) : below,
        left: Math.max(space.sm, x + width - WIDTH),
        // It grows from the button.
        transformOrigin: above ? "bottom right" : "top right",
      });
    });
  if (items.length === 0) return null;
  const expanded = position !== null;
  return (
    <View ref={anchor} collapsable={false}>
      {children ? (
        <Pressable
          role="button"
          aria-label={label}
          aria-expanded={expanded}
          onPress={open}
          hitSlop={space.sm}
        >
          {children}
        </Pressable>
      ) : trigger ? (
        <Button
          small
          kind="ghost"
          {...trigger}
          spoken={trigger.label === label ? undefined : `${label}: ${trigger.label}`}
          onPress={open}
          expanded={expanded}
        />
      ) : (
        <IconButton
          icon="ellipsis"
          label={label}
          onPress={open}
          expanded={expanded}
          framed={framed}
        />
      )}
      <Modal aria-label={label} visible={expanded} transparent onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} aria-hidden tabIndex={-1} />
        <MenuList label={label} style={position}>
          {items.map((item) => {
            const row = (
              <Pressable
                key={item.label}
                {...(item.selected === undefined
                  ? { role: "menuitem" }
                  : ({ role: "menuitemradio", "aria-checked": item.selected } as object))}
                aria-current={item.current ? "page" : undefined}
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
                      <Icon
                        name={item.icon}
                        tint={item.danger ? color.danger : item.current ? color.ink : color.muted}
                      />
                    ) : (
                      <View style={!item.selected && styles.unselected}>
                        <Icon name="check" tint={color.accent} />
                      </View>
                    )}
                    <Text
                      variant={item.current ? "strong" : undefined}
                      tone={item.danger ? "danger" : "ink"}
                    >
                      {item.label}
                    </Text>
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

function MenuList({
  label,
  style,
  children,
}: {
  label: string;
  style: Position | null;
  children: ReactNode;
}) {
  const list = useRef<ComponentRef<typeof View>>(null);
  useFarewell(list);
  const keys = useMenuKeys(list);
  return (
    <MotionView
      ref={list}
      role="menu"
      aria-label={label}
      initial={{ opacity: 0, scale: 0.92, y: -6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: TIME.quick * 1.3 }}
      style={[styles.menu, style]}
      {...keys}
    >
      {children}
    </MotionView>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: "absolute",
    width: WIDTH,
    padding: space.sm - 2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.raised,
    boxShadow: shadow.floating,
  },
  item: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.lg - 7,
  },
  hover: {
    position: "absolute",
    inset: 0,
    borderRadius: radius.lg - 7,
    backgroundColor: color.tint,
    opacity: 0,
    ...fade,
  },
  hovered: { opacity: 1 },
  /** It keeps its place, so the names line up. */
  unselected: { opacity: 0 },
});
