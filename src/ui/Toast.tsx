import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { StyleSheet, View } from "./primitives";
import { errorText, useI18n } from "@/i18n";
import { useUntoldWait } from "@/lib/online";
import { Notice } from "./Feedback";
import { Icon } from "./Icon";
import { AnimatePresence, MotionView, TIME } from "./motion";
import { Text } from "./Text";
import { color, radius, SAFE_TOP, space, TAB_BAR } from "./theme";

type Toast = { id: number; text: string; tone: "ok" | "error" };
type ToastApi = {
  notify: (text: string, tone?: Toast["tone"]) => void;
  /** Shows a translated message for anything thrown by the backend. */
  reportError: (error: unknown) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [toast, setToast] = useState<Toast | null>(null);
  const waiting = useUntoldWait();
  const show = useCallback(
    (text: string, tone: Toast["tone"]) => setToast({ id: Date.now(), text, tone }),
    [],
  );
  const api = useMemo<ToastApi>(
    () => ({
      notify: (text, tone = "ok") => show(text, tone),
      reportError: (error) => {
        const text = errorText(error, t);
        if (!text) console.error(error);
        show(text ?? t.errors.unknown, "error");
      },
    }),
    [show, t],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.tone === "error" ? 7000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      {waiting ? (
        <View style={styles.waiting}>
          <Notice tone="warning">
            <Text live>{t.common.late}</Text>
          </Notice>
        </View>
      ) : null}
      <View style={styles.area} pointerEvents="none" role="status" aria-live="polite">
        <AnimatePresence mode="wait">
          {toast ? (
            <MotionView
              key={toast.id}
              initial={{ opacity: 0, y: 28, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, transition: { duration: TIME.quick } }}
              style={styles.toast}
            >
              <Icon
                name={toast.tone === "ok" ? "circle-check" : "circle-alert"}
                tint={toast.tone === "ok" ? color.sun : "#FFB4AB"}
              />
              <Text variant="strong" tone="onDark" style={styles.text}>
                {toast.text}
              </Text>
            </MotionView>
          ) : null}
        </AnimatePresence>
      </View>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast needs a ToastProvider");
  return api;
}

const styles = StyleSheet.create({
  waiting: {
    position: "fixed" as "absolute",
    top: `calc(${space.md}px + ${SAFE_TOP})` as never,
    left: space.md,
    right: space.md,
    maxWidth: 520,
    marginHorizontal: "auto",
    borderRadius: radius.md,
    boxShadow: "0 12px 32px rgba(19, 33, 30, 0.24)",
    zIndex: 10_000,
  },
  area: {
    position: "fixed" as "absolute",
    left: space.lg,
    right: space.lg,
    bottom: TAB_BAR.clearance as never,
    alignItems: "center",
    zIndex: 10_000,
  },
  toast: {
    maxWidth: 520,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: color.panel,
    boxShadow: "0 12px 32px rgba(19, 33, 30, 0.24)",
  },
  text: { flexShrink: 1 },
});
