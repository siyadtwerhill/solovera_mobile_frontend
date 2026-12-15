import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontFamily, useTheme } from "../theme";

export default function AppHeader({ title }) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return <View style={[styles.bar, { paddingTop: insets.top + 6, backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace("/(app)/(tabs)")} style={styles.side}>
      <ArrowLeft size={21} color={theme.text} />
    </Pressable>
    <Text numberOfLines={1} style={{ flex: 1, textAlign: "center", color: theme.text, fontFamily: fontFamily.bold, fontSize: 16 }}>{title}</Text>
    <View style={styles.side} />
  </View>;
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  side: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
