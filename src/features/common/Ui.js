import { Alert, Image, Pressable, Text, TextInput, View } from "react-native";
import { Lock, Plus, Search, X } from "lucide-react-native";
import { fontFamily, useTheme } from "../../theme";

export function Card({ children, style }) {
  const theme = useTheme();
  return <View style={[{ backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 10 }, style]}>{children}</View>;
}

export function AddButton({ onPress, accessibilityLabel = "Add" }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: theme.primary, alignItems: "center", justifyContent: "center" }}><Plus size={21} color={theme.onPrimary} /></Pressable>;
}

// The app header already shows the title, so this shows only the hint and action.
export function Intro({ hint, action }) {
  const theme = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 }}>
    <Text style={{ flex: 1, color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12 }}>{hint}</Text>{action}
  </View>;
}

export function SearchPill({ value, onChangeText, placeholder }) {
  const theme = useTheme();
  return <View style={{ minHeight: 46, flexDirection: "row", alignItems: "center", gap: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, paddingHorizontal: 13, marginBottom: 12 }}>
    <Search size={18} color={theme.muted} />
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={theme.muted} style={{ flex: 1, color: theme.text, fontFamily: fontFamily.regular, fontSize: 13 }} />
    {!!value && <Pressable accessibilityLabel="Clear search" hitSlop={10} onPress={() => onChangeText("")}><X size={16} color={theme.muted} /></Pressable>}
  </View>;
}

// Small "locked feature" badge shown on plan-gated entries that are visible
// but not included in the shop's current subscription.
export function PlanTag({ label = "Upgrade" }) {
  const theme = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: theme.soft }}>
    <Lock size={11} color={theme.muted} />
    <Text style={{ fontSize: 10, fontFamily: fontFamily.semibold, color: theme.muted }}>{label}</Text>
  </View>;
}

export function showUpgradeAlert(title, planName) {
  Alert.alert(
    `${title} is locked`,
    `This feature is not included in your ${planName ? `${planName} plan` : "current plan"}. Upgrade your subscription on the web app to unlock it.`,
  );
}

export function Row({ icon: Icon, image, initial, title, sub, meta, value, tag, tone, locked, onPress, children }) {
  const theme = useTheme();
  const color = tone || theme.primaryDark;
  const text = (size, family, c) => ({ fontSize: size, fontFamily: family, color: c });
  return <Card>
    <Pressable onPress={onPress} disabled={!onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 48, height: 48, borderRadius: 12, overflow: "hidden", backgroundColor: theme.soft, alignItems: "center", justifyContent: "center", opacity: locked ? 0.55 : 1 }}>
        {image ? <Image source={{ uri: image }} style={{ width: 48, height: 48 }} /> : Icon ? <Icon size={21} color={locked ? theme.muted : theme.primaryDark} /> : <Text style={text(18, fontFamily.bold, locked ? theme.muted : theme.primaryDark)}>{String(initial || "?")[0].toUpperCase()}</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={text(14, fontFamily.bold, locked ? theme.muted : theme.text)}>{title}</Text>
        {!!sub && <Text numberOfLines={1} style={text(12, fontFamily.medium, theme.textSoft)}>{sub}</Text>}
        {!!meta && <Text style={text(11, fontFamily.regular, theme.muted)}>{meta}</Text>}
      </View>
      <View style={{ alignItems: "flex-end", gap: 5 }}>
        {locked ? <PlanTag /> : <>
          {!!value && <Text style={text(13, fontFamily.bold, theme.text)}>{value}</Text>}
          {!!tag && <View style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9, backgroundColor: `${color}1F` }}><Text style={text(11, fontFamily.semibold, color)}>{tag}</Text></View>}
        </>}
      </View>
    </Pressable>
    {children ? <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 10 }}>{children}</View> : null}
  </Card>;
}
