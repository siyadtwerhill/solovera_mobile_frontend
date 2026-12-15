import { Tabs } from "expo-router";
import { Home, ShoppingCart, UserRound, Boxes, Clock3 } from "lucide-react-native";
import { useCart } from "../../../src/contexts/CartContext";
import { usePermissions } from "../../../src/hooks/usePermissions";
import { fontFamily, useTheme } from "../../../src/theme";

export default function TabsLayout() {
  const theme = useTheme();
  const cart = useCart();
  const { can } = usePermissions();
  return <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: theme.primary,
      tabBarInactiveTintColor: theme.muted,
      tabBarStyle: { display: "none" },
      tabBarLabelStyle: { fontFamily: fontFamily.semibold, fontSize: 11 },
      tabBarBadgeStyle: { backgroundColor: theme.primary, color: theme.onPrimary, fontFamily: fontFamily.bold },
    }}>
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }} />
      <Tabs.Screen name="sell" options={{ title: "Sell", href: can("sales.pos.create") || can("sales.pos.view") ? undefined : null, tabBarBadge: cart.count > 0 ? cart.count : undefined, tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size} /> }} />
      <Tabs.Screen name="stock" options={{ title: "Stock", tabBarIcon: ({ color, size }) => <Boxes color={color} size={size} /> }} />
      <Tabs.Screen name="attendance" options={{ title: "Attendance", tabBarIcon: ({ color, size }) => <Clock3 color={color} size={size} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }} />
      <Tabs.Screen name="customers" options={{ href: null }} />
    </Tabs>;
}
