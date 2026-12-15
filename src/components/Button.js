import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { fontFamily, useTheme } from "../theme";

export default function Button({ title, onPress, loading = false, disabled = false, variant = "primary" }) {
  const theme = useTheme();
  const secondary = variant === "secondary";
  const color = secondary ? theme.primaryDark : theme.onPrimary;
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
    style={({ pressed }) => [styles.base, {
      backgroundColor: secondary ? theme.soft : theme.primary,
      borderColor: theme.primary,
      opacity: disabled || loading ? 0.6 : pressed ? 0.82 : 1,
    }]}>
    {loading ? <ActivityIndicator color={color} /> : <Text style={{ color, fontFamily: fontFamily.bold, fontSize: 15 }}>{title}</Text>}
  </Pressable>;
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
});
