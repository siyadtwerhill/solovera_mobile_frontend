import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { fontFamily, radius, useTheme } from "../theme";

export default function AuthField({ label, icon: Icon, secure = false, error, ...inputProps }) {
  const theme = useTheme();
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.wrapper}>
      {!!label && <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{label}</Text>}
      <View style={[styles.box, { backgroundColor: theme.field, borderColor: error ? theme.coral : theme.border }]}>
        {Icon && <Icon size={18} color={theme.muted} />}
        <TextInput
          {...inputProps}
          style={[styles.input, { color: theme.text, fontFamily: fontFamily.regular }]}
          placeholderTextColor={theme.muted}
          secureTextEntry={secure && !shown}
          autoCapitalize={inputProps.autoCapitalize ?? "none"}
          autoCorrect={false}
        />
        {secure && (
          <Pressable onPress={() => setShown((value) => !value)} hitSlop={10} accessibilityLabel={shown ? "Hide password" : "Show password"}>
            {shown ? <EyeOff size={18} color={theme.muted} /> : <Eye size={18} color={theme.muted} />}
          </Pressable>
        )}
      </View>
      {!!error && <Text accessibilityRole="alert" style={{ color: theme.coral, fontFamily: fontFamily.regular, fontSize: 12 }}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 7 },
  box: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: radius.field, paddingHorizontal: 14 },
  input: { flex: 1, minHeight: 48, fontSize: 15 },
});
