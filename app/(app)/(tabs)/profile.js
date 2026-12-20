import { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BarChart3, Building2, ChevronRight, CircleHelp, Info, KeyRound, Languages, Palette, Receipt, Users, X } from "lucide-react-native";
import { useAuth } from "../../../src/contexts/AuthContext";
import { usePermissions } from "../../../src/hooks/usePermissions";
import { PlanTag, showUpgradeAlert } from "../../../src/features/common/Ui";
import { fontFamily, useAppearance, useTheme } from "../../../src/theme";

const MODES = [
  { id: "system", label: "System", hint: "Follow your device theme" },
  { id: "light", label: "Light", hint: "Always use light mode" },
  { id: "dark", label: "Dark", hint: "Always use dark mode" },
];

export default function ProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { themeMode, setThemeMode } = useAppearance();
  const { user, role, accountCode, logout } = useAuth();
  const { can, hasModule, planName } = usePermissions();
  const [open, setOpen] = useState(false);
  const text = (size, family = fontFamily.medium, color = theme.text) => ({ fontSize: size, fontFamily: family, color });
  const card = { backgroundColor: theme.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.border };

  // Permission failures hide the row; missing plan modules show it locked.
  const feature = (title, icon, route, permission, module) =>
    (!permission || can(permission)) && { title, icon, route, locked: module ? !hasModule(module) : false };

  const rows = [
    { title: "Appearance", icon: Palette, value: MODES.find((m) => m.id === themeMode)?.label, onPress: () => setOpen(true) },
    { title: "Language", icon: Languages, onPress: () => router.push("/(app)/language") },
    feature("Employees", Users, "/(app)/employees", "employees.view", "employees"),
    feature("Branches", Building2, "/(app)/branches", "branches.view", "branches"),
    feature("Roles & Permissions", KeyRound, "/(app)/roles", "employees.roles.view", "employees"),
    feature("Reports", BarChart3, "/(app)/reports", "reports.sales.view", "reports"),
    feature("Expenses", Receipt, "/(app)/expenses", "expenses.view", "expenses"),
    { title: "Help & Support", icon: CircleHelp, onPress: () => Alert.alert("Help & Support", "Contact your shop administrator.") },
    { title: "About Solvera", icon: Info, onPress: () => Alert.alert("Solvera Retail", "Smarter Retail. Better Business.") },
  ].filter(Boolean);

  return <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Text style={[text(20, fontFamily.extraBold), { textAlign: "center" }]}>Settings</Text>
      <View style={[card, { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 }]}>
        <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: theme.primary, alignItems: "center", justifyContent: "center" }}>
          <Text style={text(22, fontFamily.extraBold, theme.onPrimary)}>{(user?.name ?? "S")[0].toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={text(17, fontFamily.bold)}>{user?.name}</Text>
          <Text style={text(13, fontFamily.regular, theme.muted)}>{String(role ?? "").replace(/_/g, " ")}{accountCode ? ` · ${accountCode}` : ""}</Text>
          <Text style={text(12, fontFamily.regular, theme.muted)}>{user?.email}</Text>
        </View>
      </View>
      <View style={[card, { paddingHorizontal: 14 }]}>
        {rows.map((row) => <Pressable key={row.title} onPress={row.locked ? () => showUpgradeAlert(row.title, planName) : row.onPress ?? (() => router.push(row.route))} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <row.icon size={20} color={row.locked ? theme.muted : theme.text} />
          <Text style={[text(14, fontFamily.medium, row.locked ? theme.muted : theme.text), { flex: 1 }]}>{row.title}</Text>
          {!!row.value && <Text style={text(13, fontFamily.regular, theme.muted)}>{row.value}</Text>}
          {row.locked ? <PlanTag /> : <ChevronRight size={17} color={theme.muted} />}
        </Pressable>)}
      </View>
      <Pressable accessibilityRole="button" onPress={logout} style={{ minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: theme.coral, backgroundColor: `${theme.coral}12`, alignItems: "center", justifyContent: "center" }}>
        <Text style={text(15, fontFamily.bold, theme.coral)}>Sign Out</Text>
      </Pressable>
    </ScrollView>

    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
      <Pressable accessibilityLabel="Close" onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,.5)" }} />
      <SafeAreaView edges={["bottom"]} style={{ backgroundColor: theme.surface, padding: 20, gap: 8 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={text(18, fontFamily.bold)}>Appearance</Text>
          <Pressable accessibilityLabel="Close" hitSlop={10} onPress={() => setOpen(false)}><X size={20} color={theme.muted} /></Pressable>
        </View>
        {MODES.map((mode) => {
          const selected = themeMode === mode.id;
          return <Pressable key={mode.id} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => setThemeMode(mode.id)} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 13, borderRadius: 12, backgroundColor: selected ? theme.soft : "transparent" }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: selected ? 6 : 1, borderColor: selected ? theme.primary : theme.muted }} />
            <View><Text style={text(14, fontFamily.bold)}>{mode.label}</Text><Text style={text(12, fontFamily.regular, theme.muted)}>{mode.hint}</Text></View>
          </Pressable>;
        })}
      </SafeAreaView>
    </Modal>
  </SafeAreaView>;
}
