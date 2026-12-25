import { StyleSheet, View } from "react-native";
import { DesignEditor } from "@/features/company/DesignEditor";
import { SamplePreview } from "@/features/company/SamplePreview";
import { designComplete, useDesign } from "@/features/company/useDesign";
import { useWide } from "@/lib/hooks";
import { color, radius, space } from "@/ui/theme";
import { SaveBar } from "./SaveBar";
import { useSettingsForm } from "./useSettingsForm";

export function DesignSettings() {
  const wide = useWide();
  const { saved, save } = useDesign();
  const form = useSettingsForm(saved, save);
  return (
    <View style={wide ? styles.columns : styles.stack}>
      <View style={[styles.stack, wide && styles.flex]}>
        <DesignEditor value={form.value} onChange={form.setValue} />
        <SaveBar form={form} blocked={!designComplete(form.value)} />
      </View>
      <View style={[styles.preview, wide && styles.flex]}>
        <SamplePreview design={form.value} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  columns: { flexDirection: "row", alignItems: "flex-start", gap: space.xxl },
  stack: { gap: space.xxl },
  preview: { padding: space.lg, borderRadius: radius.lg, backgroundColor: color.canvas },
});
