import { useAction, useMutation } from "convex/react";
import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import { isHexColor } from "@shared/invoice/color";
import type { Branding } from "@shared/invoice/model";
import { useI18n } from "@/i18n";
import { pickImage, toLogoPng } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Checkbox, OptionCard, Segmented } from "@/ui/Choice";
import { ColorInput } from "@/ui/ColorInput";
import { Icon } from "@/ui/Icon";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { useCompany } from "./CompanyContext";
import { TemplateThumbnail } from "./TemplateThumbnail";

export const ACCENTS = [
  "#0B6E69",
  "#13211E",
  "#1F5FBF",
  "#7A3E9D",
  "#B3261E",
  "#C75B12",
  "#2E7D32",
];
const TEMPLATES: readonly Branding["template"][] = ["clean", "band", "classic"];

/** Every visual choice about the documents. The parent shows them in a live preview. */
export function DesignEditor({
  value,
  onChange,
}: {
  value: Branding;
  onChange: (value: Branding) => void;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const set = <Key extends keyof Branding>(key: Key, next: Branding[Key]) =>
    onChange({ ...value, [key]: next });
  return (
    <View style={styles.stack}>
      <LogoPicker />
      <View style={styles.group}>
        <Text variant="label">{s.template}</Text>
        <View role="radiogroup" aria-label={s.template} style={styles.templates}>
          {TEMPLATES.map((template) => (
            <OptionCard
              key={template}
              label={s.templates[template]}
              selected={value.template === template}
              onPress={() => set("template", template)}
            >
              <TemplateThumbnail template={template} accent={value.accent} />
              <Text variant="label" align="center">
                {s.templates[template]}
              </Text>
            </OptionCard>
          ))}
        </View>
      </View>
      <AccentPicker value={value.accent} onChange={(accent) => set("accent", accent)} />
      <View style={styles.wrap}>
        <Segmented
          label={s.font}
          value={value.font}
          onChange={(font) => set("font", font)}
          options={[
            { value: "sans", label: s.fonts.sans },
            { value: "serif", label: s.fonts.serif },
          ]}
        />
        <Segmented
          label={s.logoSize}
          value={value.logoSize}
          onChange={(size) => set("logoSize", size)}
          options={[
            { value: "s", label: s.logoSizes.s },
            { value: "m", label: s.logoSizes.m },
            { value: "l", label: s.logoSizes.l },
          ]}
        />
        <Segmented
          label={s.paper}
          value={value.paper}
          onChange={(paper) => set("paper", paper)}
          options={[
            { value: "a4", label: s.papers.a4 },
            { value: "letter", label: s.papers.letter },
          ]}
        />
      </View>
      <Checkbox
        label={s.taxNote}
        hint={s.taxNoteHint}
        checked={value.showTaxNote}
        onChange={(checked) => set("showTaxNote", checked)}
      />
    </View>
  );
}

/** Saved as soon as it is chosen: a file is not something to keep in a form. */
function LogoPicker() {
  const { t } = useI18n();
  const s = t.settings;
  const { logo } = useCompany();
  const { notify } = useToast();
  const upload = useAction(api.companies.uploadLogo);
  const removeLogo = useMutation(api.companies.removeLogo);
  const [choose, uploading] = useTask(async () => {
    const file = await pickImage();
    if (!file) return;
    await upload({ bytes: (await toLogoPng(file)) ?? new ArrayBuffer(0) });
    notify(t.common.saved);
  });
  const [remove, removing] = useTask(async () => {
    await removeLogo();
  });
  return (
    <View style={styles.group}>
      <Text variant="label">{s.logo}</Text>
      <View style={styles.logoRow}>
        <View style={styles.logoBox}>
          {logo ? (
            <Image
              source={{ uri: logo.url }}
              style={styles.logo}
              resizeMode="contain"
              alt={s.logo}
            />
          ) : (
            <Icon name="upload" tint={color.faint} />
          )}
        </View>
        <View style={styles.logoActions}>
          <View style={styles.wrapTight}>
            <Button
              small
              kind="secondary"
              label={logo ? s.changeLogo : s.uploadLogo}
              onPress={choose}
              loading={uploading}
            />
            {logo ? (
              <Button small kind="ghost" label={s.removeLogo} onPress={remove} loading={removing} />
            ) : null}
          </View>
          <Text variant="small" tone="faint">
            {s.logoHint}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function AccentPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (accent: string) => void;
  /** Only the swatches, for the landing page. */
  compact?: boolean;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const [text, setText] = useState(value);
  const choose = (accent: string) => {
    setText(accent);
    onChange(accent);
  };
  return (
    <View style={styles.group}>
      {compact ? null : <Text variant="label">{s.accent}</Text>}
      <View style={styles.wrapTight}>
        <View role="radiogroup" aria-label={s.accent} style={styles.wrapTight}>
          {ACCENTS.map((accent) => {
            const selected = accent.toLowerCase() === value.toLowerCase();
            return (
              <Pressable
                key={accent}
                role="radio"
                aria-checked={selected}
                aria-label={accent}
                onPress={() => choose(accent)}
                style={[
                  styles.swatch,
                  { backgroundColor: accent },
                  selected && styles.swatchSelected,
                ]}
              >
                {selected ? <Icon name="check" size={16} tint={color.surface} /> : null}
              </Pressable>
            );
          })}
        </View>
        {compact ? null : (
          <ColorInput
            label={s.customColor}
            text={text}
            invalid={!isHexColor(text)}
            value={value}
            onChange={(next) => {
              setText(next);
              if (isHexColor(next)) onChange(next);
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.xl },
  group: { gap: space.sm },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.lg },
  templates: { flexDirection: "row", gap: space.md, maxWidth: 380 },
  wrapTight: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  logoRow: { flexDirection: "row", alignItems: "center", gap: space.lg },
  logoBox: {
    width: 104,
    height: 72,
    padding: space.sm,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.lineStrong,
  },
  logo: { width: "100%", height: "100%" },
  logoActions: { flex: 1, gap: 6 },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchSelected: { boxShadow: `0 0 0 2px ${color.surface}, 0 0 0 4px ${color.ink}` },
});
