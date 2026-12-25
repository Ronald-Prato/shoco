import { type Href, Link, usePathname, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useCompany } from "@/features/company/CompanyContext";
import { SignOutButton } from "@/features/session/SignOutButton";
import { type Dictionary, useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { Button, type WebState } from "@/ui/Button";
import { Icon, type IconName } from "@/ui/Icon";
import { Logo } from "@/ui/Logo";
import { Menu } from "@/ui/Menu";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { LanguageSwitch } from "./LanguageSwitch";

type Destination = { name: keyof Dictionary["nav"]; href: Href & string; icon: IconName };

const HOME: Destination = { name: "home", href: "/home", icon: "house" };
const INVOICES: Destination = { name: "invoices", href: "/invoices", icon: "file-text" };
const CLIENTS: Destination = { name: "clients", href: "/clients", icon: "users" };
const ITEMS: Destination = { name: "items", href: "/items", icon: "package" };
const TAXES: Destination = { name: "taxes", href: "/taxes", icon: "percent" };
const SETTINGS: Destination = { name: "settings", href: "/settings", icon: "settings" };

export function Shell({ children }: { children: ReactNode }) {
  const wide = useWide();
  return wide ? (
    <View style={styles.row}>
      <Sidebar />
      <View style={styles.content}>{children}</View>
    </View>
  ) : (
    <View style={styles.column}>
      <View style={styles.content}>{children}</View>
      <TabBar />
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
  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <Logo />
      </View>
      <Button kind="brand" icon="plus" label={t.nav.newInvoice} href="/editor/new" stretch />
      <View role="navigation" aria-label={t.nav.main} style={styles.nav}>
        {[HOME, INVOICES, CLIENTS, ITEMS, TAXES, SETTINGS].map(({ name, href, icon }) => {
          const active = isActive(href);
          return (
            <Link key={name} href={href} asChild>
              <Pressable
                role="link"
                aria-current={active ? "page" : undefined}
                style={StyleSheet.flatten([styles.link, active && styles.linkActive])}
              >
                {(state: WebState) => (
                  <>
                    <Icon name={icon} tint={active || state.hovered ? color.ink : color.muted} />
                    <Text variant="strong" tone={active || state.hovered ? "ink" : "muted"}>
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

function TabBar() {
  const { t } = useI18n();
  const router = useRouter();
  const isActive = useIsActive();
  const tab = ({ name, href, icon }: Destination) => {
    const active = isActive(href);
    return (
      <Link key={name} href={href} asChild>
        <Pressable role="link" aria-current={active ? "page" : undefined} style={styles.tab}>
          <Icon name={icon} size={21} tint={active ? color.sea : color.muted} />
          <Text variant="label" tone={active ? "sea" : "muted"} style={styles.tabText}>
            {t.nav[name]}
          </Text>
        </Pressable>
      </Link>
    );
  };
  const rest = [ITEMS, TAXES, SETTINGS];
  const inMenu = rest.some(({ href }) => isActive(href));
  return (
    <View role="navigation" aria-label={t.nav.main} style={styles.tabs}>
      {tab(HOME)}
      {tab(INVOICES)}
      <Link href="/editor/new" asChild>
        <Pressable role="link" aria-label={t.nav.newInvoice} style={styles.tab}>
          <View style={styles.add}>
            <Icon name="plus" size={22} />
          </View>
        </Pressable>
      </Link>
      {tab(CLIENTS)}
      <View style={styles.tab}>
        <Menu
          label={t.nav.menu}
          items={rest.map(({ name, href, icon }) => ({
            label: t.nav[name],
            icon,
            onPress: () => router.push(href),
          }))}
          trigger={
            <>
              <Icon name="ellipsis" size={21} tint={inMenu ? color.sea : color.muted} />
              <Text variant="label" tone={inMenu ? "sea" : "muted"} style={styles.tabText}>
                {t.nav.menu}
              </Text>
            </>
          }
        />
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
  linkActive: { backgroundColor: color.surface, boxShadow: "0 1px 2px rgba(19, 33, 30, 0.10)" },
  account: { gap: space.sm, borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.lg },
  company: { paddingHorizontal: space.md },
  accountActions: { alignItems: "flex-start" },
  tabs: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: color.line,
    backgroundColor: color.surface,
    paddingBottom: "env(safe-area-inset-bottom)" as never,
  },
  tab: { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "center", gap: 2 },
  tabText: { fontSize: 11.5, lineHeight: 15 },
  add: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.sun,
  },
});
