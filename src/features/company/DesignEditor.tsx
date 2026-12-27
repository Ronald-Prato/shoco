import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "@/ui/primitives";
import { isHexColor } from "@shared/invoice/color";
import { type Branding, MAX_LOGO_BYTES } from "@shared/invoice/model";
import { useI18n } from "@/i18n";
import { canPickImages, pickImage, toLogoPng } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Checkbox, OptionCard, radio, RadioGroup, Segmented } from "@/ui/Choice";
import { ColorInput } from "@/ui/ColorInput";
import { Dialog } from "@/ui/Dialog";
import { Icon } from "@/ui/Icon";
import { Text } from "@/ui/Text";
import { color, CONTROL_HEIGHT, radius, space } from "@/ui/theme";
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

type EditorProps = {
  value: Design;
  onChange: (value: Design) => void;
};

/** What makes a document recognisable, and all that a new business is asked for. */
export function LogoAndColor({ value: design, onChange }: EditorProps) {
  const { branding, logo, accentText } = design;
  const setAccent = (text: string) =>
    onChange({
      ...design,
      accentText: text,
      branding: isHexColor(text) ? { ...branding, accent: text } : branding,
    });
  return (
    <View style={styles.stack}>
      <LogoPicker logo={logo} onChange={(next) => onChange({ ...design, logo: next })} />
      <AccentField value={branding.accent} text={accentText} onChange={setAccent} />
    </View>
  );
}

/** Every visual choice about the documents. The parent shows them in a live preview. */
export function DesignEditor({ value: design, onChange }: EditorProps) {
  const { t } = useI18n();
  const s = t.settings;
  const { branding: value } = design;
  const set = <Key extends keyof Branding>(key: Key, next: Branding[Key]) =>
    onChange({ ...design, branding: { ...value, [key]: next } });
  return (
    <View style={styles.stack}>
      <LogoAndColor value={design} onChange={onChange} />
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
      <Segmented
        label={s.paper}
        value={value.paper}
        onChange={(paper) => set("paper", paper)}
        options={[
          { value: "a4", label: s.papers.a4 },
          { value: "letter", label: s.papers.letter },
        ]}
      />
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
  const pickable = canPickImages();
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
        {/* The button next to it does the same, so the keyboard needs only one of them. */}
        <Pressable
          style={styles.logoBox}
          onPress={choose}
          disabled={reading || !pickable}
          tabIndex={-1}
          aria-hidden
        >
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
        </Pressable>
        <View style={styles.logoActions}>
          <View style={styles.wrapTight}>
            {pickable ? (
              <Button
                small
                kind="secondary"
                label={logo ? s.changeLogo : s.uploadLogo}
                onPress={choose}
                loading={reading}
              />
            ) : null}
            {logo ? (
              <Button small kind="ghost" label={s.removeLogo} onPress={() => onChange(null)} />
            ) : null}
          </View>
          <Text variant="small" tone="faint">
            {pickable ? s.logoHint : s.logoOnWeb}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** The current colour. Pressing it opens the ones to choose from. */
function AccentField({
  value,
  text,
  onChange,
}: {
  value: string;
  /** What is typed in the box, which may not be a colour yet. */
  text: string;
  onChange: (accent: string) => void;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const invalid = !isHexColor(text);
  const error = invalid ? (
    <Text variant="small" tone="danger" live>
      {s.invalidColor}
    </Text>
  ) : null;
  return (
    <View style={styles.group}>
      <Text variant="label">{s.accent}</Text>
      <Pressable
        role="button"
        aria-label={`${s.accent}: ${text}`}
        aria-expanded={open}
        onPress={() => setOpen(true)}
        style={[styles.accent, invalid && styles.accentInvalid]}
      >
        <View style={[styles.accentDot, { backgroundColor: value }]} />
        <Text>{text}</Text>
        <Icon name="chevron-down" size={18} tint={color.muted} />
      </Pressable>
      {open ? null : error}
      <Dialog
        title={s.accent}
        visible={open}
        onClose={close}
        actions={<Button label={t.common.done} onPress={close} />}
      >
        <AccentPicker value={value} onChange={onChange} />
        <ColorInput
          label={s.customColor}
          codeLabel={s.colorCode}
          text={text}
          invalid={invalid}
          value={value}
          onChange={onChange}
        />
        {error}
      </Dialog>
    </View>
  );
}

/** The suggested colours. */
export function AccentPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (accent: string) => void;
}) {
  const { t } = useI18n();
  const listed = ACCENTS.some((accent) => accent.toLowerCase() === value.toLowerCase());
  return (
    <RadioGroup label={t.settings.accent} style={styles.swatches}>
      {ACCENTS.map((accent, index) => {
        const selected = accent.toLowerCase() === value.toLowerCase();
        return (
          <Pressable
            key={accent}
            {...radio(selected)}
            {...(!listed && index === 0 ? { tabIndex: 0 } : {})}
            aria-label={accent}
            onPress={() => onChange(accent)}
            style={[styles.swatch, { backgroundColor: accent }, selected && styles.swatchSelected]}
          >
            {selected ? <Icon name="check" size={16} tint={color.onDark} /> : null}
          </Pressable>
        );
      })}
    </RadioGroup>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.xl },
  group: { gap: space.sm },
  templates: { flexDirection: "row", gap: space.md, maxWidth: 380 },
  wrapTight: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  swatches: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: space.lg },
  logoBox: {
    width: 96,
    height: 96,
    // Just enough for the corners of a square logo to stay inside the circle.
    padding: 15,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.outline,
  },
  logo: { width: "100%", height: "100%" },
  logoActions: { flex: 1, gap: 6 },
  accent: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space.sm + 2,
    minHeight: CONTROL_HEIGHT,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.outline,
    backgroundColor: color.surface,
  },
  accentInvalid: { borderColor: color.danger },
  accentDot: { width: 24, height: 24, borderRadius: radius.pill },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchSelected: { boxShadow: `0 0 0 2px ${color.surface}, 0 0 0 4px ${color.ink}` },
});
