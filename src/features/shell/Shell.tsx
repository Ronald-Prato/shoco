import { type Href, usePathname } from "expo-router";
import { Link } from "@/ui/Link";
import { type ReactNode, useId, useState } from "react";
import { Pressable, StyleSheet, View } from "@/ui/primitives";
import { useCompany } from "@/features/company/CompanyContext";
import { SignOutButton } from "@/features/session/SignOutButton";
import { type Dictionary, useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { type WebState } from "@/ui/Button";
import { Glass } from "@/ui/Glass";
import { Icon, type IconName } from "@/ui/Icon";
import { Logo } from "@/ui/Logo";
import { Menu, type MenuItem } from "@/ui/Menu";
import { MenuRoomProvider, useMenuSmall } from "@/ui/menuRoom";
import { fade, glide, press, Thumb } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { useKeyboardOpen } from "@/ui/ThemeProvider";
import { color, radius, space, TAB_BAR } from "@/ui/theme";
import { LanguageSwitch } from "./LanguageSwitch";

type Destination = {
  name: keyof Dictionary["nav"];
  href: Href & string;
  icon: IconName;
  /** Another list that is reached from inside of it. */
  also?: string;
};

const SALES: Destination = { name: "sales", href: "/receipts", also: "/invoices", icon: "receipt" };
const CLIENTS: Destination = { name: "clients", href: "/clients", icon: "users" };
const DASHBOARD: Destination = { name: "dashboard", href: "/dashboard", icon: "chart-line" };
const ITEMS: Destination = { name: "items", href: "/items", icon: "package" };
const SETTINGS: Destination = { name: "settings", href: "/settings", icon: "settings" };
/** The home and the taxes, which only know about invoices, are put away: nothing leads to them. */
const DAILY = [SALES, CLIENTS, DASHBOARD];
/** What is set up once and seldom opened. On a phone it is behind one button. */
const OCCASIONAL = [ITEMS, SETTINGS];
const DESTINATIONS = [...DAILY, ...OCCASIONAL];
/** The daily places, the button for the rest and the one that makes something new. */
const TABS = DAILY.length + 2;
/** Between the edge of the glass and what is on it. */
const TAB_INSET = 5;
/** Its size while the page is read down. */
const SMALL = 0.8;

export function Shell({ children }: { children: ReactNode }) {
  const wide = useWide();
  // The page keeps its place in the tree, and what is typed in it, when a tablet turns.
  return (
    <MenuRoomProvider>
      <View style={wide ? styles.row : styles.column}>
        {wide ? <Sidebar /> : null}
        <View style={styles.content}>{children}</View>
        {wide ? null : <TabBar />}
      </View>
    </MenuRoomProvider>
  );
}

function useIsActive() {
  const pathname = usePathname();
  const within = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return ({ href, also }: Destination) => within(href) || (also !== undefined && within(also));
}

function useCreations(): MenuItem[] {
  const { t } = useI18n();
  return [
    { icon: "receipt", label: t.nav.newReceipt, href: "/receipts/new" },
    { icon: "file-text", label: t.nav.newInvoice, href: "/editor/new" },
  ];
}

function Sidebar() {
  const { t } = useI18n();
  const isActive = useIsActive();
  const { issuer } = useCompany();
  const creations = useCreations();
  const group = useId();
  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <Logo />
      </View>
      <Menu
        label={t.nav.create}
        trigger={{ kind: "brand", icon: "plus", label: t.nav.create, small: false, stretch: true }}
        items={creations}
      />
      <View role="navigation" aria-label={t.nav.main} style={styles.nav}>
        {DESTINATIONS.map((destination) => {
          const { name, href, icon } = destination;
          const active = isActive(destination);
          return (
            <Link key={name} href={href} asChild>
              <Pressable
                role="link"
                aria-current={active ? "page" : undefined}
                {...press()}
                style={styles.link}
              >
                {(state: WebState) => (
                  <>
                    {active ? <Thumb group={group} at={name} style={styles.linkThumb} /> : null}
                    <Icon name={icon} tint={active || state.hovered ? color.ink : color.muted} />
                    <Text
                      variant="strong"
                      tone={active || state.hovered ? "ink" : "muted"}
                      style={fade}
                    >
                      {t.nav[name]}
                    </Text>
                  </>
                )}
              </Pressable>
            </Link>
          );
        })}
      </View>
      <View style={styles.account}>
        <View style={styles.company}>
          <Text variant="label" lines={1}>
            {issuer.tradeName ?? issuer.legalName}
          </Text>
        </View>
        <View style={styles.accountActions}>
          <LanguageSwitch />
          <SignOutButton />
        </View>
      </View>
    </View>
  );
}

/** Floats over the page, which is seen through its glass. It gets smaller while it is read down. */
function TabBar() {
  const { t } = useI18n();
  const isActive = useIsActive();
  const typing = useKeyboardOpen();
  const small = useMenuSmall();
  const creations = useCreations();
  const more = OCCASIONAL.some(isActive);
  const current = more ? DAILY.length : DAILY.findIndex(isActive);
  // It fades where it was on a page that is not in the menu, instead of leaving for the edge.
  const [last, setLast] = useState(Math.max(current, 0));
  if (current >= 0 && current !== last) setLast(current);
  if (typing) return null;
  return (
    <View
      role="navigation"
      aria-label={t.nav.main}
      style={[styles.tabs, { transform: [{ scale: small ? SMALL : 1 }] }]}
    >
      <Glass />
      <View aria-hidden style={styles.track}>
        <View
          style={[
            styles.lens,
            { transform: [{ translateX: `${last * 100}%` }], opacity: current < 0 ? 0 : 1 },
          ]}
        />
      </View>
      {DAILY.map(({ name, href, icon }, index) => {
        const active = index === current;
        return (
          <Link key={name} href={href} asChild>
            <Pressable
              role="link"
              aria-label={t.nav[name]}
              aria-current={active ? "page" : undefined}
              style={styles.tab}
            >
              {({ pressed }) => (
                <View style={[styles.tabIcon, pressed && styles.pressed]}>
                  <Icon name={icon} size={24} weight={active ? 2.5 : 1.9} />
                </View>
              )}
            </Pressable>
          </Link>
        );
      })}
      <View style={styles.tab}>
        <Menu
          label={t.nav.more}
          items={OCCASIONAL.map((destination) => ({
            icon: destination.icon,
            label: t.nav[destination.name],
            href: destination.href,
            current: isActive(destination),
          }))}
        >
          {({ pressed }) => (
            <View style={[styles.tabIcon, styles.round, pressed && styles.pressed]}>
              <Icon name="ellipsis" size={24} weight={more ? 2.5 : 1.9} />
            </View>
          )}
        </Menu>
      </View>
      <View style={styles.tab}>
        <Menu label={t.nav.create} items={creations}>
          {({ pressed }) => (
            <View style={[styles.tabIcon, styles.round, styles.add, pressed && styles.pressed]}>
              <Icon name="plus" size={22} tint={color.onSun} />
            </View>
          )}
        </Menu>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: "row" },
  column: { flex: 1 },
  content: { flex: 1, minWidth: 0 },
  sidebar: {
    width: 248,
    padding: space.lg,
    gap: space.xl,
    borderRightWidth: 1,
    borderRightColor: color.line,
    backgroundColor: color.canvas,
  },
  brand: { padding: space.sm },
  nav: { flex: 1, gap: 2 },
  link: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
  },
  linkThumb: {
    position: "absolute",
    inset: 0,
    borderRadius: radius.md,
    backgroundColor: color.thumb,
    boxShadow: "0 1px 2px rgba(19, 33, 30, 0.10)",
  },
  account: { gap: space.sm, borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.lg },
  company: { paddingHorizontal: space.md },
  accountActions: { alignItems: "flex-start" },
  tabs: {
    position: "absolute",
    left: space.lg,
    right: space.lg,
    bottom: TAB_BAR.bottom as never,
    maxWidth: 420,
    height: TAB_BAR.height,
    marginHorizontal: "auto",
    flexDirection: "row",
    padding: TAB_INSET,
    borderRadius: radius.pill,
    // It stays at the same distance from the edge of the screen.
    transformOrigin: "bottom center",
    ...glide,
  },
  track: { position: "absolute", inset: TAB_INSET },
  lens: {
    height: "100%",
    width: `${100 / TABS}%`,
    borderRadius: radius.pill,
    backgroundColor: color.lens,
    ...glide,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: radius.pill },
  tabIcon: glide,
  pressed: { transform: [{ scale: 0.88 }] },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  add: { backgroundColor: color.sun },
});
