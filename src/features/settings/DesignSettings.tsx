import { useMutation } from "convex/react";
import { StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import { useCompany } from "@/features/company/CompanyContext";
import { DesignEditor } from "@/features/company/DesignEditor";
import { SamplePreview } from "@/features/company/SamplePreview";
import { useWide } from "@/lib/hooks";
import { color, radius, space } from "@/ui/theme";
import { SaveBar } from "./SaveBar";
import { useSettingsForm } from "./useSettingsForm";

export function DesignSettings() {
  const wide = useWide();
  const { branding } = useCompany();
  const update = useMutation(api.companies.updateBranding);
  const form = useSettingsForm(branding, (next) => update({ branding: next }));
  return (
    <View style={wide ? styles.columns : styles.stack}>
      <View style={[styles.stack, wide && styles.flex]}>
        <DesignEditor value={form.value} onChange={form.setValue} />
        <SaveBar changed={form.changed} saving={form.saving} onSave={form.submit} />
      </View>
      <View style={[styles.preview, wide && styles.flex]}>
        <SamplePreview branding={form.value} />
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
