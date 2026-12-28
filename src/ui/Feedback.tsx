import type { ComponentRef, ReactNode, Ref } from "react";
import { ActivityIndicator, StyleSheet, View } from "./primitives";
import { useI18n } from "@/i18n";
import { Icon, type IconName } from "./Icon";
import { MotionView, Rise } from "./motion";
import { Text } from "./Text";
import { color, radius, space } from "./theme";

export function Loading({ fill = false }: { fill?: boolean }) {
  const { t } = useI18n();
  return (
    // What arrives at once does not need a spinner, which would only flash.
    <MotionView
      style={[styles.loading, fill && styles.fill]}
      role="status"
      aria-label={t.common.loading}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.2 }}
    >
      <ActivityIndicator color={color.accent} />
    </MotionView>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <Rise style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={24} tint={color.accent} />
      </View>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {text ? (
        <Text tone="muted" align="center" style={styles.emptyText}>
          {text}
        </Text>
      ) : null}
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </Rise>
  );
}

type NoticeTone = "info" | "warning" | "danger";
const NOTICE: Record<NoticeTone, { background: string; tint: string; icon: IconName }> = {
  info: { background: color.accentSoft, tint: color.accent, icon: "info" },
  warning: { background: color.sunSoft, tint: color.sunText, icon: "triangle-alert" },
  danger: { background: color.dangerSoft, tint: color.danger, icon: "circle-alert" },
};

export function Notice({
  tone = "info",
  ref,
  children,
}: {
  tone?: NoticeTone;
  /** To move the focus here, which also scrolls to it and has it read out loud. */
  ref?: Ref<ComponentRef<typeof View>>;
  children: ReactNode;
}) {
  const look = NOTICE[tone];
  return (
    <Rise
      from={6}
      ref={ref}
      tabIndex={ref ? -1 : undefined}
      style={[styles.notice, { backgroundColor: look.background }]}
      role={tone === "danger" ? "alert" : undefined}
    >
      <View style={styles.noticeIcon}>
        <Icon name={look.icon} tint={look.tint} />
      </View>
      <View style={styles.noticeBody}>
        {typeof children === "string" ? <Text>{children}</Text> : children}
      </View>
    </Rise>
  );
}

const styles = StyleSheet.create({
  loading: { padding: space.xxl, alignItems: "center", justifyContent: "center" },
  fill: { flex: 1 },
  empty: {
    alignItems: "center",
    paddingVertical: space.xxxl,
    paddingHorizontal: space.lg,
    gap: space.sm,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.accentSoft,
    marginBottom: space.sm,
  },
  emptyText: { maxWidth: 400 },
  emptyAction: { marginTop: space.md },
  notice: { flexDirection: "row", gap: space.md, padding: space.lg, borderRadius: radius.lg },
  noticeIcon: { paddingTop: 2 },
  noticeBody: { flex: 1, gap: space.xs },
});
