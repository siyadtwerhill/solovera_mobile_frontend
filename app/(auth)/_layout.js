import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../../src/contexts/AuthContext";
import { useTheme } from "../../src/theme";

export default function AuthLayout() {
  const { isAuthenticated, booting } = useAuth();
  const theme = useTheme();
  if (booting) return <View style={{ flex: 1, justifyContent: "center", backgroundColor: theme.page }}><ActivityIndicator color={theme.primary} /></View>;
  if (isAuthenticated) return <Redirect href="/(app)" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.page } }} />;
}
