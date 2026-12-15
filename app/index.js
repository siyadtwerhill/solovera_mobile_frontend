import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../src/contexts/AuthContext";
import { useTheme } from "../src/theme";

export default function Index() {
  const { booting, isAuthenticated } = useAuth();
  const theme = useTheme();
  if (booting) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.page }}><ActivityIndicator color={theme.primary} /></View>;
  return <Redirect href={isAuthenticated ? "/(app)" : "/(auth)/login"} />;
}
