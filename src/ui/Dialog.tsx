import { type ComponentRef, type ReactNode, useEffect, useRef } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useI18n } from "@/i18n";
import { useLate } from "@/lib/online";
import { Button, IconButton } from "./Button";
import { Notice } from "./Feedback";
import { Text } from "./Text";
import { color, radius, space } from "./theme";

type DialogProps = {
  title: string;
  visible: boolean;
  onClose: () => void;
  /** Something was sent and has no answer yet. Closing now would look like cancelling it. */
  busy?: boolean;
  children: ReactNode;
  /** Buttons, right aligned under the content. */
  actions?: ReactNode;
};

/**
 * Centred on wide screens, full width on phones. Escape and the backdrop close it,
 * except while it is busy.
 */
export function Dialog({ title, visible, onClose, busy = false, children, actions }: DialogProps) {
  const { t } = useI18n();
  const late = useLate(busy);
  const close = busy ? undefined : onClose;
  const fields = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const element = fields.current as unknown as HTMLElement | null;
    if (!busy || !element) return;
    const focused = document.activeElement;
    element.inert = true;
    return () => {
      element.inert = false;
      if (focused instanceof HTMLElement && element.contains(focused)) focused.focus();
    };
  }, [busy]);
  return (
    // On the web, Modal already is the element with the dialog role: it only needs a name.
    <Modal
      aria-label={title}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <View style={styles.header}>
            <Text variant="heading" level={2} style={styles.title}>
              {title}
            </Text>
            <IconButton icon="x" label={t.common.close} onPress={close} disabled={busy} />
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            {/* What was sent stays as it was: later changes would be lost without a word. */}
            <View ref={fields} style={[styles.fields, busy && styles.frozen]}>
              {children}
            </View>
          </ScrollView>
          {late ? (
            <View style={styles.late}>
              <Notice tone="warning">
                <Text live>{t.common.late}</Text>
              </Notice>
            </View>
          ) : null}
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
        {/* Last, because the dialog gives the focus to the first thing in it. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={close} aria-hidden tabIndex={-1} />
      </View>
    </Modal>
  );
}

type ConfirmProps = {
  title: string;
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  disabled?: boolean;
  children: ReactNode;
};

export function ConfirmDialog({
  onConfirm,
  confirmLabel,
  danger,
  loading,
  disabled,
  ...dialog
}: ConfirmProps) {
  const { t } = useI18n();
  return (
    <Dialog
      {...dialog}
      busy={loading}
      actions={
        <>
          <Button
            kind="secondary"
            label={t.common.cancel}
            onPress={dialog.onClose}
            disabled={loading}
          />
          <Button
            kind={danger ? "danger" : "primary"}
            label={confirmLabel}
            loading={loading}
            disabled={disabled}
            onPress={onConfirm}
          />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: space.lg,
    backgroundColor: color.scrim,
  },
  panel: {
    zIndex: 1,
    width: "100%",
    maxWidth: 480,
    maxHeight: "92%",
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    boxShadow: "0 24px 64px rgba(19, 33, 30, 0.24)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: space.xl,
    paddingRight: space.md,
    paddingTop: space.lg,
  },
  title: { flex: 1 },
  scroll: { flexGrow: 0 },
  content: {
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: space.xl,
  },
  fields: { gap: space.lg },
  frozen: { opacity: 0.6 },
  late: { paddingHorizontal: space.xl, paddingBottom: space.lg },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: space.sm,
    padding: space.lg,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
});
