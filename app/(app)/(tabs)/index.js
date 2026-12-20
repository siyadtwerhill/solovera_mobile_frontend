import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { ArrowDownRight, ArrowUpRight, BarChart3, ChevronRight, Package, QrCode, ShoppingCart, Users } from "lucide-react-native";
import Svg, { Defs, LinearGradient, Polyline, Rect, Stop } from "react-native-svg";
import { useAuth } from "../../../src/contexts/AuthContext";
import { useCart } from "../../../src/contexts/CartContext";
import { usePermissions } from "../../../src/hooks/usePermissions";
import apiService from "../../../src/services/api";
import { PlanTag, showUpgradeAlert } from "../../../src/features/common/Ui";
import { useTheme } from "../../../src/theme";
import { useT } from "../../../src/i18n/useT";

function formatMoney(value, currency = "MMK") {
  const amount = Number(value ?? 0);
  const formatted = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount);
  return `${formatted} ${currency === "MMK" ? "Ks" : currency}`;
}

function formatQuantity(value) {
  return Number(value ?? 0).toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function formatShiftTime(value) {
  if (!value) return "";
  const match = String(value).match(/(?:T|\s)?(\d{1,2}):(\d{2})/);
  if (!match) return String(value);
  const hour = Number(match[1]);
  const period = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${match[2]} ${period}`;
}

function greeting(t) {
  const hour = new Date().getHours();
  if (hour < 12) return t("dashboard.greetingMorning", { defaultValue: "Good morning" });
  if (hour < 18) return t("dashboard.greetingAfternoon", { defaultValue: "Good afternoon" });
  return t("dashboard.greetingEvening", { defaultValue: "Good evening" });
}

function toList(source) {
  if (Array.isArray(source)) return source;
  if (!source || typeof source !== "object") return [];
  const nested = source.data ?? source.items ?? source.points ?? source.values ?? source.series;
  return nested ? toList(nested) : Object.values(source);
}

function toNumber(item) {
  const value = item && typeof item === "object"
    ? item.total ?? item.value ?? item.amount ?? item.sales ?? item.revenue
    : item;
  return Number(value);
}

export default function HomeScreen() {
  const theme = useTheme();
  const { t, ff } = useT();
  const router = useRouter();
  const cart = useCart();
  const { user, role, token, logout } = useAuth();
  const { can, hasModule, planName } = usePermissions();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      setData(await apiService.getDashboard(token));
    } catch (cause) {
      setError(cause.message || t("dashboard.loadError", { defaultValue: "Couldn't load the dashboard." }));
      if (cause.status === 401) logout();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, logout, t]);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));
  useEffect(() => {
    const timer = setInterval(() => load(true), 60_000);
    return () => clearInterval(timer);
  }, [load]);

  const shopName = user?.shop_owner?.shop_name ?? user?.staff?.shop_owner?.shop_name ?? t("dashboard.yourShop", { defaultValue: "Your shop" });
  const name = user?.name ?? shopName;
  const widgets = data?.widgets ?? {};
  const scope = data?.scope ?? {};
  const kpi = (key) => (widgets.kpis ?? []).find((i) => i.key === key);
  const sales = kpi("sales_today");
  const attention = widgets.attention ?? [];
  const lowStock = widgets.stock_pulse?.low_stock ?? [];
  const activity = toList(widgets.recent_activity);
  const shift = widgets.shift ?? {};
  const trend = toList(widgets.sales_trend).map(toNumber).filter(Number.isFinite);
  const max = Math.max(...trend, 1);
  const points = trend.map((v, i) => `${(i / Math.max(trend.length - 1, 1)) * 100},${38 - (v / max) * 34}`).join(" ");
  const isEmployee = role !== "shop_owner" && role !== "superadmin";
  const down = Number(sales?.delta_pct) < 0;
  const card = { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 16 };
  const text = (size, family = ff.medium, color = theme.text) => ({ fontSize: size, fontFamily: family, color });

  const tiles = [
    kpi("transactions_today") && { label: t("dashboard.orders", { defaultValue: "Orders" }), value: kpi("transactions_today").value, icon: ShoppingCart },
    kpi("customers_total") && { label: t("dashboard.customers", { defaultValue: "Customers" }), value: kpi("customers_total").value, icon: Users },
  ].filter(Boolean);

  // Role permissions still hide tiles; plan modules mark them locked so the
  // upgrade path stays visible. Backend enforces modules on its own.
  const actions = [
    { title: cart.count ? t("dashboard.continueSale", { count: cart.count }) : t("dashboard.sale", { defaultValue: "Sale" }), icon: ShoppingCart, route: "/(app)/(tabs)/sell", show: can("sales.pos.create"), module: "sales" },
    { title: t("dashboard.attendance", { defaultValue: "Attendance" }), icon: QrCode, route: isEmployee ? "/(app)/(tabs)/attendance" : can("attendance.view|attendance.team.view") ? "/(app)/attendance/team?tab=daily" : null, show: isEmployee || can("attendance.view|attendance.team.view"), module: "attendance" },
    { title: t("dashboard.inventory", { defaultValue: "Inventory" }), icon: Package, route: "/(app)/(tabs)/stock", show: can("inventory.stock.view"), module: "inventory" },
    { title: t("dashboard.reports", { defaultValue: "Reports" }), icon: BarChart3, route: "/(app)/reports", show: can("reports.sales.view"), module: "reports" },
  ].filter((a) => a.show).map((a) => ({ ...a, locked: !hasModule(a.module) }));

  const list = (title, items) => items.length > 0 && <View style={{ gap: 9 }}>
    <Text style={text(16, ff.bold)}>{title}</Text>
    <View style={[card, { paddingHorizontal: 14 }]}>
      {items.map((item) => <View key={item.key} style={{ minHeight: 62, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={[styles.iconBox, { backgroundColor: theme.soft }]}><Package size={18} color={theme.primaryDark} /></View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={text(14, ff.semibold)}>{item.title}</Text>
          <Text style={text(12, ff.regular, theme.muted)}>{item.meta}</Text>
        </View>
        {item.end ? <Text style={text(13, ff.bold, item.color)}>{item.end}</Text> : <ChevronRight size={17} color={theme.muted} />}
      </View>)}
    </View>
  </View>;

  return <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} colors={[theme.primary]} />}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={text(13, ff.medium, theme.muted)}>{greeting(t)} 👋</Text>
          <Text numberOfLines={1} style={text(20, ff.bold)}>{name}</Text>
          <Text numberOfLines={1} style={text(12, ff.regular, theme.muted)}>{shopName}</Text>
        </View>
        <Pressable accessibilityLabel={t("dashboard.openProfile", { defaultValue: "Open profile" })} onPress={() => router.push("/(app)/(tabs)/profile")} style={[styles.avatar, { backgroundColor: theme.primary }]}>
          <Text style={text(17, ff.extraBold, theme.onPrimary)}>{name[0].toUpperCase()}</Text>
        </Pressable>
      </View>

      {!!error && <Pressable accessibilityRole="alert" onPress={() => load()} style={[card, { padding: 14, borderColor: theme.coral }]}>
        <Text style={text(13, ff.medium, theme.coral)}>{error} {t("dashboard.tapRetry", { defaultValue: "Tap to retry." })}</Text>
      </Pressable>}

      {loading && !data ? <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} /> : <>
        {sales && <View style={styles.salesCard}>
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
            <Defs><LinearGradient id="g" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#15966B" /><Stop offset="1" stopColor="#08734F" /></LinearGradient></Defs>
            <Rect width="100%" height="100%" fill="url(#g)" />
          </Svg>
          <Text style={text(13, ff.medium, "#FFFFFF")}>{t("dashboard.todaySales", { defaultValue: "Today's Sales" })}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={text(30, ff.bold, "#FFFFFF")}>{formatMoney(sales.value, scope.currency)}</Text>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 16 }}>
            {sales.delta_pct != null && <View style={styles.badge}>
              {down ? <ArrowDownRight size={14} color="#FFFFFF" /> : <ArrowUpRight size={14} color="#FFFFFF" />}
              <Text style={text(12, ff.bold, "#FFFFFF")}>{Math.abs(Number(sales.delta_pct))}%</Text>
            </View>}
            {trend.length > 1 && <View style={{ flex: 1 }}>
              <Svg width="100%" height={40} viewBox="0 0 100 40" preserveAspectRatio="none">
                <Polyline points={points} fill="none" stroke="#FFFFFF" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </Svg>
            </View>}
          </View>
        </View>}

        {tiles.length > 0 && <View style={styles.grid}>
          {tiles.map((tile) => <View key={tile.label} style={[card, styles.tile, { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14 }]}>
            <View><Text style={text(12, ff.regular, theme.muted)}>{tile.label}</Text><Text style={text(18, ff.bold)}>{tile.value}</Text></View>
            <View style={[styles.iconBox, { backgroundColor: theme.soft }]}><tile.icon size={19} color={theme.primaryDark} /></View>
          </View>)}
        </View>}

        <View style={styles.grid}>
          {actions.map((a) => <Pressable key={a.icon === ShoppingCart ? "sale" : a.title} accessibilityRole="button" onPress={() => a.locked ? showUpgradeAlert(a.title, planName) : router.push(a.route)} style={({ pressed }) => [card, styles.tile, { alignItems: "center", paddingVertical: 16, gap: 8, opacity: pressed ? 0.75 : 1 }]}>
            <View style={[styles.iconBox, { backgroundColor: a.locked ? theme.page : theme.soft }]}><a.icon size={22} color={a.locked ? theme.muted : theme.primaryDark} /></View>
            <Text style={text(12, ff.semibold, a.locked ? theme.muted : theme.text)}>{a.title}</Text>
            {a.locked && <PlanTag />}
          </Pressable>)}
        </View>

        {isEmployee && shift.start_at && list(t("dashboard.todayShift", { defaultValue: "Today's shift" }), [{ key: "shift", title: `${formatShiftTime(shift.start_at)} – ${formatShiftTime(shift.end_at)}`, meta: shift.branch ?? t("dashboard.yourShift", { defaultValue: "Your shift" }) }])}
        {(role === "shop_owner" || role === "branch_head" || user?.is_branch_head) && list(t("dashboard.needsAttention", { defaultValue: "Needs your attention" }), attention.slice(0, 3).map((i, n) => ({ key: `a${n}`, title: i.label, meta: i.type === "low_stock" ? t("dashboard.belowReorder", { count: i.count }) : t("dashboard.waiting", { count: i.count }) })))}
        {list(t("dashboard.lowStock", { defaultValue: "Low stock" }), lowStock.slice(0, 4).map((i) => {
          const out = Number(i.current_stock) <= 0;
          return { key: i.id, title: i.name, meta: t("dashboard.stockLeft", { qty: formatQuantity(i.current_stock), unit: i.unit || t("dashboard.units", { defaultValue: "units" }) }), end: out ? t("dashboard.out", { defaultValue: "Out" }) : t("dashboard.low", { defaultValue: "Low" }), color: out ? theme.coral : theme.warning };
        }))}
        {list(t("dashboard.recentActivity", { defaultValue: "Recent Activity" }), activity.slice(0, 4).map((i, n) => ({ key: i.id ?? `r${n}`, title: i.title ?? i.label, meta: i.time, end: i.amount != null ? formatMoney(i.amount, scope.currency) : "" })))}
      </>}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  salesCard: { borderRadius: 16, overflow: "hidden", padding: 18, gap: 6 },
  badge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 99, backgroundColor: "rgba(255,255,255,.18)" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { width: "47%", flexGrow: 1 },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
