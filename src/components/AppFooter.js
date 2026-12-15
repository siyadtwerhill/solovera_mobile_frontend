import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Home, Menu, Package, ShoppingCart } from "lucide-react-native";
import { useCart } from "../contexts/CartContext";
import { useFeatureSidebar } from "../contexts/FeatureSidebarContext";
import { fontFamily, useTheme } from "../theme";

const ITEMS = [
  { title: "Home", icon: Home, href: "/(app)/(tabs)", match: (p) => p === "/" },
  { title: "Sales", icon: ShoppingCart, href: "/(app)/(tabs)/sell", match: (p) => p.startsWith("/sell") },
  { title: "Inventory", icon: Package, href: "/(app)/(tabs)/stock", match: (p) => p === "/stock" || p.startsWith("/stock/") },
];

export default function AppFooter() {
  const theme = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const cart = useCart();
  const { openSidebar } = useFeatureSidebar();

  return <View style={[styles.bar, { backgroundColor: theme.surface, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 8) }]}>
    {[...ITEMS, { title: "More", icon: Menu }].map((item) => {
      const active = item.match?.(pathname) ?? false;
      const color = active ? theme.primaryDark : theme.muted;
      return <Pressable key={item.title} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => item.href ? router.push(item.href) : openSidebar()} style={styles.item}>
        <View>
          <item.icon size={22} color={color} />
          {item.title === "Sales" && cart.count > 0 && <View style={[styles.badge, { backgroundColor: theme.primary }]}>
            <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.bold, fontSize: 9 }}>{cart.count > 99 ? "99+" : cart.count}</Text>
          </View>}
        </View>
        <Text style={{ color, fontFamily: active ? fontFamily.bold : fontFamily.medium, fontSize: 11 }}>{item.title}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", gap: 3 },
  badge: { position: "absolute", top: -5, right: -11, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
});
