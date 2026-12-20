import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { useTheme } from "../../src/theme";
import { useT } from "../../src/i18n/useT";
import LanguageSwitcher from "../../src/components/LanguageSwitcher";

export default function LanguageScreen() {
  const theme = useTheme();
  const { t, ff, i18n } = useT();

  const text = (size = 13, color = theme.text, family = ff.medium) => ({
    color,
    fontSize: size,
    fontFamily: family,
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["bottom"]}>
      <Stack.Screen options={{ title: t("settings.language") }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <View
          style={{
            backgroundColor: theme.surface,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: theme.border,
            padding: 16,
            gap: 12,
          }}
        >
          <Text style={text(15, theme.text, ff.semibold)}>{t("settings.language")}</Text>
          <LanguageSwitcher />
          <Text style={text(12, theme.muted)}>
            {t("settings.languageHint", {
              defaultValue: "Choose the language used across the app.",
            })}
          </Text>
          <Text style={text(11, theme.muted, ff.regular)}>
            {i18n.language.toUpperCase()}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
