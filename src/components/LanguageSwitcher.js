import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { Check, Languages } from "lucide-react-native";
import { fontFamily, useTheme } from "../theme";
import { useT } from "../i18n/useT";

export const LANGUAGES = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "mm", name: "မြန်မာ", flag: "🇲🇲" },
];

export default function LanguageSwitcher() {
  const theme = useTheme();
  const { i18n, t, ff } = useT();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  const text = (size = 13, color = theme.text, family = ff.medium) => ({
    color,
    fontSize: size,
    fontFamily: family,
  });

  // The "မြန်မာ" label is Burmese script even when the app language is
  // English, so it always uses the Myanmar font; everything else follows ff.
  const labelFont = (code) =>
    code === "mm" ? fontFamily.myanmarMedium : ff.medium;

  const choose = async (code) => {
    await i18n.changeLanguage(code); // also triggers cacheUserLanguage
    setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change language"
        onPress={() => setOpen(true)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          borderWidth: 1,
          borderColor: theme.border,
          backgroundColor: theme.field,
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 11,
        }}
      >
        <Languages size={16} color={theme.muted} />
        <Text style={text(13, theme.text, labelFont(current.code))}>
          {current.flag} {current.name}
        </Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,.45)", justifyContent: "center", padding: 24 }}
          onPress={() => setOpen(false)}
        >
          <View style={{ backgroundColor: theme.surface, borderRadius: 16, padding: 8 }}>
            <Text style={[text(12, theme.muted, ff.semibold), { paddingHorizontal: 12, paddingVertical: 8 }]}>
              {t("settings.language")}
            </Text>
            {LANGUAGES.map((lang) => (
              <Pressable
                key={lang.code}
                onPress={() => choose(lang.code)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 12,
                  paddingVertical: 12,
                  borderRadius: 10,
                }}
              >
                <Text style={text(14, theme.text, labelFont(lang.code))}>
                  {lang.flag} {lang.name}
                </Text>
                {i18n.language === lang.code ? <Check size={18} color={theme.primary} /> : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
