import { useState } from "react";
import { Pressable, StyleSheet } from "@/ui/primitives";
import { useI18n } from "@/i18n";
import { chooseTheme, currentTheme, type Theme, THEMES } from "@/lib/appearance";
import { radio, RadioGroup } from "@/ui/Choice";
import { Icon, type IconName } from "@/ui/Icon";
import { fade, press } from "@/ui/motion";
import { color, radius, shadow } from "@/ui/theme";

const ICONS: Record<Theme, IconName> = { light: "sun", dark: "moon" };

/** A sun and a moon. It is saved on this device at once, unlike the rest of the settings. */
export function ThemeSwitch() {
  const { t } = useI18n();
  const [current, setCurrent] = useState(currentTheme);
  return (
    <RadioGroup label={t.settings.theme} style={styles.group}>
      {THEMES.map((theme) => {
        const selected = theme === current;
        const name = t.settings.themes[theme];
        return (
          <Pressable
            key={theme}
            {...press("icon")}
            {...radio(selected)}
            {...{ title: name }}
            aria-label={name}
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => {
              chooseTheme(theme);
              setCurrent(theme);
            }}
            style={[styles.option, selected && styles.selected]}
          >
            <Icon name={ICONS[theme]} size={17} tint={selected ? color.onThumb : color.muted} />
          </Pressable>
        );
      })}
    </RadioGroup>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: "row",
    gap: 2,
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: color.sunken,
  },
  option: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    ...fade,
  },
  selected: { backgroundColor: color.thumb, boxShadow: shadow.thumb },
});
