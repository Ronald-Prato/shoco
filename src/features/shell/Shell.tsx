import { type Href, usePathname } from "expo-router";
import { Link } from "@/ui/Link";
import { type ReactNode, useId, useState } from "react";
import { Pressable, StyleSheet, View } from "@/ui/primitives";
import { useCompany } from "@/features/company/CompanyContext";
import { SignOutButton } from "@/features/session/SignOutButton";
import { type Dictionary, useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { Button, type WebState } from "@/ui/Button";
import { Glass } from "@/ui/Glass";
import { Icon, type IconName } from "@/ui/Icon";
import { Logo } from "@/ui/Logo";
import { Menu } from "@/ui/Menu";
import { fade, glide, press, Thumb } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { useKeyboardOpen } from "@/ui/ThemeProvider";
import { color, radius, space, TAB_BAR } from "@/ui/theme";
import { LanguageSwitch } from "./LanguageSwitch";

type Destination = { name: keyof Dictionary["nav"]; href: Href & string; icon: IconName };

const RECEIPTS: Destination = { name: "receipts", href: "/receipts", icon: "receipt" };
const INVOICES: Destination = { name: "invoices", href: "/invoices", icon: "file-text" };
const CLIENTS: Destination = { name: "clients", href: "/clients", icon: "users" };
const DASHBOARD: Destination = { name: "dashboard", href: "/dashboard", icon: "chart-line" };
const ITEMS: Destination = { name: "items", href: "/items", icon: "package" };
const SETTINGS: Destination = { name: "settings", href: "/settings", icon: "settings" };
/** The home and the taxes, which only know about invoices, are put away: nothing leads to them. */
const DESTINATIONS = [RECEIPTS, INVOICES, CLIENTS, DASHBOARD, ITEMS, SETTINGS];
/** On a phone, the page of the invoices leads to the clients. */
const TABS = [RECEIPTS, INVOICES, DASHBOARD, ITEMS, SETTINGS];
/** Between the edge of the glass and what is on it. */
const TAB_INSET = 5;

export function Shell({ children }: { children: ReactNode }) {
  const wide = useWide();
  // The page keeps its place in the tree, and what is typed in it, when a tablet turns.
  return (
    <View style={wide ? styles.row : styles.column}>
      {wide ? <Sidebar /> : null}
      <View style={styles.content}>{children}</View>
      {wide ? null : <TabBar />}
    </View>
  );
}

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

function Sidebar() {
  const { t } = useI18n();
  const isActive = useIsActive();
  const { issuer } = useCompany();
  const group = useId();
  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <Logo />
      </View>
      <View style={styles.create}>
        <Button kind="brand" icon="receipt" label={t.nav.newReceipt} href="/receipts/new" stretch />
        <Button
          kind="secondary"
          icon="file-text"
          label={t.nav.newInvoice}
          href="/editor/new"
          stretch
        />
      </View>
      <View role="navigation" aria-label={t.nav.main} style={styles.nav}>
        {DESTINATIONS.map(({ name, href, icon }) => {
          const active = isActive(href);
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

/** Floats over the page, which is seen through its glass. */
function TabBar() {
  const { t } = useI18n();
  const isActive = useIsActive();
  const typing = useKeyboardOpen();
  const current = TABS.findIndex(
    (tab) => isActive(tab.href) || (tab === INVOICES && isActive(CLIENTS.href)),
  );
  // It fades where it was on a page that is not in the menu, instead of leaving for the edge.
  const [last, setLast] = useState(Math.max(current, 0));
  if (current >= 0 && current !== last) setLast(current);
  if (typing) return null;
  return (
    <View role="navigation" aria-label={t.nav.main} style={styles.tabs}>
      <Glass />
      <View aria-hidden style={styles.track}>
        <View
          style={[
            styles.lens,
            { transform: [{ translateX: `${last * 100}%` }], opacity: current < 0 ? 0 : 1 },
          ]}
        />
      </View>
      {TABS.map(({ name, href, icon }, index) => {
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
          label={t.nav.create}
          items={[
            { icon: "receipt", label: t.nav.newReceipt, href: "/receipts/new" },
            { icon: "file-text", label: t.nav.newInvoice, href: "/editor/new" },
          ]}
        >
          {({ pressed }) => (
            <View style={[styles.tabIcon, styles.add, pressed && styles.pressed]}>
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
  create: { gap: space.sm },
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
  },
  track: { position: "absolute", inset: TAB_INSET },
  lens: {
    height: "100%",
    // The places and the button that makes something new.
    width: `${100 / (TABS.length + 1)}%`,
    borderRadius: radius.pill,
    backgroundColor: color.lens,
    ...glide,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: radius.pill },
  tabIcon: glide,
  pressed: { transform: [{ scale: 0.88 }] },
  add: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.sun,
  },
});
