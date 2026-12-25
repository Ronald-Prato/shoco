import { Image, Pressable, StyleSheet, View } from "react-native";
import { isHexColor } from "@shared/invoice/color";
import { type Branding, MAX_LOGO_BYTES } from "@shared/invoice/model";
import { useI18n } from "@/i18n";
import { pickImage, toLogoPng } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Checkbox, OptionCard, radio, RadioGroup, Segmented } from "@/ui/Choice";
import { ColorInput } from "@/ui/ColorInput";
import { Icon } from "@/ui/Icon";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { TemplateThumbnail } from "./TemplateThumbnail";
import type { Design, DesignLogo } from "./useDesign";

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
  value: design,
  onChange,
}: {
  value: Design;
  onChange: (value: Design) => void;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const { branding: value, logo, accentText } = design;
  const set = <Key extends keyof Branding>(key: Key, next: Branding[Key]) =>
    onChange({ ...design, branding: { ...value, [key]: next } });
  const setAccent = (text: string) =>
    onChange({
      ...design,
      accentText: text,
      branding: isHexColor(text) ? { ...value, accent: text } : value,
    });
  return (
    <View style={styles.stack}>
      <LogoPicker logo={logo} onChange={(next) => onChange({ ...design, logo: next })} />
      <View style={styles.group}>
        <Text variant="label">{s.template}</Text>
        <RadioGroup label={s.template} style={styles.templates}>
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
        </RadioGroup>
      </View>
      <AccentPicker value={value.accent} text={accentText} onChange={setAccent} />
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

function LogoPicker({
  logo,
  onChange,
}: {
  logo: DesignLogo | null;
  onChange: (logo: DesignLogo | null) => void;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const { notify } = useToast();
  const [choose, reading] = useTask(async () => {
    const file = await pickImage();
    if (!file) return;
    const image = await toLogoPng(file);
    if (image && image.bytes.byteLength <= MAX_LOGO_BYTES) onChange(image);
    else notify(t.errors.invalidImage, "error");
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
              loading={reading}
            />
            {logo ? (
              <Button small kind="ghost" label={s.removeLogo} onPress={() => onChange(null)} />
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

/** Without `text`, only the swatches. */
export function AccentPicker({
  value,
  text,
  onChange,
}: {
  value: string;
  /** What is typed in the box, which may not be a colour yet. */
  text?: string;
  onChange: (accent: string) => void;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const invalid = text !== undefined && !isHexColor(text);
  const listed = ACCENTS.some((accent) => accent.toLowerCase() === value.toLowerCase());
  return (
    <View style={styles.group}>
      {text === undefined ? null : <Text variant="label">{s.accent}</Text>}
      <View style={styles.wrapTight}>
        <RadioGroup label={s.accent} style={styles.swatches}>
          {ACCENTS.map((accent, index) => {
            const selected = accent.toLowerCase() === value.toLowerCase();
            return (
              <Pressable
                key={accent}
                {...radio(selected)}
                {...(!listed && index === 0 ? { tabIndex: 0 } : {})}
                aria-label={accent}
                onPress={() => onChange(accent)}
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
        </RadioGroup>
        {text === undefined ? null : (
          <ColorInput
            label={s.customColor}
            codeLabel={s.colorCode}
            text={text}
            invalid={invalid}
            value={value}
            onChange={onChange}
          />
        )}
      </View>
      {invalid ? (
        <Text variant="small" tone="danger" live>
          {s.invalidColor}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.xl },
  group: { gap: space.sm },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.lg },
  templates: { flexDirection: "row", gap: space.md, maxWidth: 380 },
  wrapTight: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  swatches: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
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
    borderColor: color.outline,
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
