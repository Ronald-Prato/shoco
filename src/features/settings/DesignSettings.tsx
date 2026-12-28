import { StyleSheet, View } from "@/ui/primitives";
import { DesignEditor } from "@/features/company/DesignEditor";
import { SamplePreview } from "@/features/company/SamplePreview";
import { type Design, designComplete, useDesign } from "@/features/company/useDesign";
import { useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { Card } from "@/ui/Card";
import { BAR } from "@/ui/Head";
import { space } from "@/ui/theme";
import { SaveBar } from "./SaveBar";
import { useSettingsForm } from "./useSettingsForm";

/** One level, so that every choice is followed on its own when another window saves. */
const flat = ({ branding, ...rest }: Design) => ({ ...branding, ...rest });
const nested = ({ logo, accentText, ...branding }: ReturnType<typeof flat>): Design => {
  return { branding, logo, accentText };
};

export function DesignSettings() {
  const { t } = useI18n();
  const s = t.settings;
  const wide = useWide();
  const { saved, save } = useDesign();
  const form = useSettingsForm(flat(saved), ({ before, after }) =>
    save({ before: nested(before), after: nested(after) }),
  );
  const design = nested(form.value);
  return (
    <View style={wide ? styles.columns : styles.stack}>
      <Card style={wide && styles.sidebar}>
        <DesignEditor value={design} onChange={(next) => form.setValue(flat(next))} />
        <SaveBar
          form={form}
          names={{
            template: { label: s.template, options: s.templates },
            accent: { label: s.accent },
            accentText: s.accent,
            font: { label: s.font, options: s.fonts },
            logoSize: { label: s.logoSize, options: s.logoSizes },
            paper: { label: s.paper, options: s.papers },
            showTaxNote: { label: s.taxNote },
            logo: { label: s.logo },
          }}
          blocked={!designComplete(design)}
        />
      </Card>
      <View style={wide && styles.flex}>
        <SamplePreview design={design} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // The options come first when reading, and beside the document on wide screens.
  columns: { flexDirection: "row-reverse", alignItems: "flex-start", gap: space.xl },
  sidebar: {
    // Stays in sight while the document scrolls.
    position: "sticky" as never,
    top: BAR + space.xl,
    width: 340,
  },
  stack: { gap: space.xl },
});
