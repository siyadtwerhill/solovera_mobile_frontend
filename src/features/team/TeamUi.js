import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { Search, ShieldAlert, X } from "lucide-react-native";
import { fontFamily, useTheme } from "../../theme";

export function Sheet({ visible, title, onClose, children }) {
  const theme = useTheme();
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.55)" }}>
      <View style={{ maxHeight: "92%", padding: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
          <Text style={{ flex: 1, color: theme.text, fontFamily: fontFamily.bold, fontSize: 18 }}>{title}</Text>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={{ width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}>
            <X size={17} color={theme.muted} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 12 }}>{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function Field({ label, value, onChangeText, placeholder, keyboardType = "default", multiline = false, autoCapitalize = "sentences", hint }) {
  const theme = useTheme();
  return <View style={{ marginBottom: 12 }}>
    <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 5 }}>{label}</Text>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={theme.muted} keyboardType={keyboardType} multiline={multiline} autoCapitalize={autoCapitalize}
      style={{ minHeight: multiline ? 76 : 44, textAlignVertical: multiline ? "top" : "center", borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, paddingHorizontal: 12, paddingVertical: 9, color: theme.text, fontFamily: fontFamily.regular }} />
    {hint ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 4 }}>{hint}</Text> : null}
  </View>;
}

/** options: [{ value: string, label: string }] */
export function ChipRow({ label, options, value, onChange, loading }) {
  const theme = useTheme();
  return <View style={{ marginBottom: 12 }}>
    {label ? <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 6 }}>{label}</Text> : null}
    {loading ? <ActivityIndicator color={theme.primary} style={{ alignSelf: "flex-start" }} /> : <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {options.map((o) => {
        const active = String(value ?? "") === String(o.value);
        return <Pressable key={String(o.value)} onPress={() => onChange(String(o.value))} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: active ? theme.primary : theme.border, backgroundColor: active ? theme.soft : theme.field, marginRight: 6, marginBottom: 6 }}>
          <Text style={{ color: active ? theme.primaryDark : theme.text, fontFamily: fontFamily.medium, fontSize: 12 }}>{o.label}</Text>
        </Pressable>;
      })}
    </View>}
  </View>;
}

/** options: [{ value: string, label: string }]; value is an array of selected values */
export function MultiChips({ label, options, selected, onToggle }) {
  const theme = useTheme();
  return <View style={{ marginBottom: 12 }}>
    {label ? <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 6 }}>{label}</Text> : null}
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {options.map((o) => {
        const on = (selected || []).includes(String(o.value));
        return <Pressable key={String(o.value)} onPress={() => onToggle(String(o.value))} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: on ? theme.primary : theme.border, backgroundColor: on ? theme.soft : theme.field, marginRight: 6, marginBottom: 6 }}>
          <Text style={{ color: on ? theme.primaryDark : theme.text, fontFamily: fontFamily.medium, fontSize: 12 }}>{o.label}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

export function ToggleRow({ label, hint, value, onValueChange }) {
  const theme = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14, gap: 10 }}>
    <View style={{ flex: 1 }}>
      <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{label}</Text>
      {hint ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>{hint}</Text> : null}
    </View>
    <Switch value={value} onValueChange={onValueChange} trackColor={{ true: theme.primary, false: theme.border }} />
  </View>;
}

export function SearchBox({ value, onChangeText, placeholder }) {
  const theme = useTheme();
  return <View style={{ minHeight: 46, flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderColor: theme.border, borderRadius: 13, backgroundColor: theme.field, paddingHorizontal: 12, marginBottom: 12 }}>
    <Search size={17} color={theme.muted} />
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={theme.muted} autoCapitalize="none" style={{ flex: 1, minHeight: 44, color: theme.text, fontFamily: fontFamily.regular, fontSize: 13 }} />
    {value ? <Pressable onPress={() => onChangeText("")} accessibilityLabel="Clear search"><X size={16} color={theme.muted} /></Pressable> : null}
  </View>;
}

export function Pill({ text, tone = "muted" }) {
  const theme = useTheme();
  const color = tone === "primary" ? theme.primaryDark : tone === "danger" ? theme.coral : tone === "violet" ? "#6D28D9" : theme.muted;
  const bg = tone === "primary" ? theme.soft : tone === "danger" ? `${theme.coral}18` : tone === "violet" ? "#6D28D91A" : `${theme.muted}1F`;
  return <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, backgroundColor: bg, marginRight: 6, marginBottom: 4 }}>
    <Text style={{ color, fontFamily: fontFamily.semibold, fontSize: 10 }}>{text}</Text>
  </View>;
}

export const errorText = (e) => Object.values(e?.errors || {}).flat()[0] || e?.message || "Something went wrong.";
export const isBranchHeadRole = (role) => ["branch head", "branch_head"].includes(String(role?.name).toLowerCase());
export const isForbidden = (e) => e?.status === 403;

/** Use for button actions: 403 shows an alert, anything else goes to the inline error box. */
export function handleActionError(e, setError) {
  if (isForbidden(e)) {
    Alert.alert("403 · Permission denied", e.message || "You do not have permission to do this.");
  } else {
    setError(errorText(e));
  }
}

export function Forbidden({ detail, onRetry }) {
  const theme = useTheme();
  return <View style={{ alignItems: "center", marginTop: 24, padding: 28, borderRadius: 17, borderWidth: 1, borderColor: `${theme.coral}55`, backgroundColor: `${theme.coral}10` }}>
    <ShieldAlert size={36} color={theme.coral} />
    <Text style={{ color: theme.coral, fontFamily: fontFamily.extraBold, fontSize: 30, marginTop: 10 }}>403</Text>
    <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginTop: 2 }}>Access denied</Text>
    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, textAlign: "center", marginTop: 8 }}>
      {detail || "You don't have permission to view this. Ask the shop owner to update your role."}
    </Text>
    {onRetry ? <Pressable onPress={onRetry} style={{ marginTop: 14, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.border }}>
      <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>Try again</Text>
    </Pressable> : null}
  </View>;
}
