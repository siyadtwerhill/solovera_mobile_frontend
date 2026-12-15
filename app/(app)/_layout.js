import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../../src/contexts/AuthContext";
import { useTheme } from "../../src/theme";
import { FeatureSidebarProvider } from "../../src/contexts/FeatureSidebarContext";
import AppHeader from "../../src/components/AppHeader";
import AppFooter from "../../src/components/AppFooter";
import BrandMark from "../../src/components/BrandMark";

function titleFrom(name) {
  const text = name.replace(/\/index$|\/?\[.*?\]/g, "").split("/").pop().replace(/-/g, " ");
  return text ? text[0].toUpperCase() + text.slice(1) : "Details";
}

export default function ProtectedLayout() {
  const { isAuthenticated, booting } = useAuth();
  const theme = useTheme();
  if (booting) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 36, backgroundColor: theme.page }}>
    <BrandMark stacked />
    <ActivityIndicator color={theme.primary} />
  </View>;
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  return <FeatureSidebarProvider>
    <View style={{ flex: 1, backgroundColor: theme.page }}>
      <Stack screenOptions={{ header: ({ route, options }) => <AppHeader title={options.title ?? titleFrom(route.name)} />, contentStyle: { backgroundColor: theme.page } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <AppFooter />
    </View>
  </FeatureSidebarProvider>;
}
