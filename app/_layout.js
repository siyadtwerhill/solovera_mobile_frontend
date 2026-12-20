import "../src/i18n";
import { Slot } from "expo-router";
import { useFonts } from "expo-font";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "../src/contexts/AuthContext";
import { CartProvider } from "../src/contexts/CartContext";
import { fontAssets, ThemeProvider, useTheme } from "../src/theme";

function AppContent() {
  const theme = useTheme();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.page }}><ActivityIndicator color={theme.primary} /></View>;
  }
  return <><StatusBar style={theme.page === "#07110E" ? "light" : "dark"} /><Slot /></>;
}

export default function RootLayout() {
  return <ThemeProvider><AuthProvider><CartProvider><AppContent /></CartProvider></AuthProvider></ThemeProvider>;
}
