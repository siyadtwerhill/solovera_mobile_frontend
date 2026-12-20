import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../contexts/AuthContext";
import { fontFamily, useTheme } from "../../theme";
import { Card } from "../common/Ui";
import Segments from "../common/Segments";
import LanguageSwitcher from "../../components/LanguageSwitcher";

export default function GeneralSettingsScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState("general");

  const text = (size = 13, color = theme.text, family = fontFamily.medium) => ({ color, fontSize: size, fontFamily: family });

  const readOnlyField = (label, value) => (
    <View style={{ gap: 6 }}>
      <Text style={text(12, theme.muted, fontFamily.semibold)}>{label}</Text>
      <TextInput
        value={value ?? ""}
        editable={false}
        style={[text(14), {
          backgroundColor: theme.field,
          borderWidth: 1,
          borderColor: theme.border,
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 11,
        }]}
      />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Segments
          options={[
            { value: "general", label: "General" },
            { value: "language", label: t("settings.language") },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === "general" ? (
          <Card>
            <Text style={[text(15, theme.text, fontFamily.semibold), { marginBottom: 4 }]}>General Settings</Text>
            <Text style={[text(12, theme.muted), { marginBottom: 14 }]}>Basic account information</Text>
            {readOnlyField("Account Code", user?.account_code)}
            <View style={{ height: 12 }} />
            {readOnlyField("Email", user?.email)}
          </Card>
        ) : (
          <Card>
            <Text style={[text(15, theme.text, fontFamily.semibold), { marginBottom: 4 }]}>{t("settings.language")}</Text>
            <Text style={[text(12, theme.muted), { marginBottom: 14 }]}>
              Choose your preferred language for the interface
            </Text>
            <LanguageSwitcher />
            <View style={{ marginTop: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, borderRadius: 12, padding: 12 }}>
              <Text style={text(12, theme.muted)}>
                Your language preference is saved on this device and will be used automatically when you return.
              </Text>
            </View>
            <Text style={[text(11, theme.muted), { marginTop: 10, textAlign: "right" }]}>
              {i18n.language.toUpperCase()}
            </Text>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
