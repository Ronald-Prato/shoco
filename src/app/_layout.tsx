import "@/lib/setup";
import "@/ui/colors.css";
import "@/global.css";
import { useFonts } from "expo-font";
import { type ErrorBoundaryProps, Slot } from "expo-router";
import { useEffect } from "react";
import { Opening } from "@/features/opening/Opening";
import { ForgetUnsent } from "@/features/session/ForgetUnsent";
import { I18nProvider, useI18n } from "@/i18n";
import { paintBrowserBar } from "@/lib/appearance";
import { BackendProvider } from "@/lib/convex";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/Feedback";
import { MotionProvider } from "@/ui/motion";
import { Page } from "@/ui/Page";
import { font } from "@/ui/theme";
import { ThemeProvider } from "@/ui/ThemeProvider";
import { ToastProvider } from "@/ui/Toast";
import hankenMedium from "../../assets/fonts/HankenGrotesk-Medium.ttf";
import hankenRegular from "../../assets/fonts/HankenGrotesk-Regular.ttf";
import hankenBold from "../../assets/fonts/HankenGrotesk-SemiBold.ttf";
import monoBold from "../../assets/fonts/JetBrainsMono-Bold.ttf";
import monoMedium from "../../assets/fonts/JetBrainsMono-Medium.ttf";
import monoRegular from "../../assets/fonts/JetBrainsMono-Regular.ttf";
import serifMedium from "../../assets/fonts/SourceSerif-Medium.ttf";
import serifRegular from "../../assets/fonts/SourceSerif-Regular.ttf";
import serifBold from "../../assets/fonts/SourceSerif-SemiBold.ttf";

export default function RootLayout() {
  const [loaded, error] = useFonts({
    [font.regular]: hankenRegular,
    [font.medium]: hankenMedium,
    [font.bold]: hankenBold,
    [font.serifRegular]: serifRegular,
    [font.serifMedium]: serifMedium,
    [font.serifBold]: serifBold,
    [font.monoRegular]: monoRegular,
    [font.monoMedium]: monoMedium,
    [font.monoBold]: monoBold,
  });
  useEffect(paintBrowserBar, []);
  const ready = loaded || error !== null;
  return (
    <>
      {ready ? <App /> : null}
      <Opening named={ready} />
    </>
  );
}

function App() {
  return (
    <I18nProvider>
      <MotionProvider>
        <BackendProvider>
          <ForgetUnsent />
          <ThemeProvider>
            <ToastProvider>
              <Slot />
            </ToastProvider>
          </ThemeProvider>
        </BackendProvider>
      </MotionProvider>
    </I18nProvider>
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return (
    <I18nProvider>
      <Crash {...props} />
    </I18nProvider>
  );
}

function Crash({ retry }: ErrorBoundaryProps) {
  const { t } = useI18n();
  return (
    <Page task title={t.common.crashTitle}>
      <EmptyState
        icon="circle-alert"
        title={t.common.crashText}
        action={<Button label={t.common.retry} onPress={() => void retry()} />}
      />
    </Page>
  );
}
