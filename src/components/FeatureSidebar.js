import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Dimensions, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BarChart3, Boxes, Building2, CalendarDays, ChevronDown, ChevronRight, CircleUserRound, CreditCard, KeyRound, Languages, LayoutDashboard, LifeBuoy, Package, Receipt, Search, Settings, ShoppingCart, Users, X } from "lucide-react-native";
import { useAuth } from "../contexts/AuthContext";
import { usePermissions } from "../hooks/usePermissions";
import { PlanTag, showUpgradeAlert } from "../features/common/Ui";
import { fontFamily, useTheme } from "../theme";

const DRAWER_WIDTH = Math.min(370, Math.round(Dimensions.get("window").width * 0.88));

const FEATURE_GROUPS = [
  { key: "overview", title: "Overview", icon: LayoutDashboard, items: [
    { key: "home", title: "Dashboard", permission: null, route: "/(app)/(tabs)" },
  ] },
  { key: "sales", title: "Sales", icon: ShoppingCart, module: "sales", items: [
    { key: "sell", title: "Point of sale", permission: "sales.pos.create|sales.pos.view", route: "/(app)/(tabs)/sell" },
    { key: "sales", title: "Sales and orders", permission: "sales.view", route: "/(app)/sales" },
    { key: "receipts", title: "Receipts", allPermissions: ["sales.view", "sales.receipts.view"], route: "/(app)/receipts" },
    { key: "returns", title: "Returns", allPermissions: ["sales.view", "returns.view"], feature: "returns", route: "/(app)/returns" },
  ] },
  { key: "cash_registers", title: "Cash Registers", icon: CreditCard, module: "cash_registers", items: [
    { key: "registers", title: "Cash registers", permission: "cash_registers.view", feature: "cash_register", route: "/(app)/cash-registers" },
    { key: "register_audit", title: "Register audit", permission: "cash_registers.audit", feature: "cash_register", route: "/(app)/cash-registers/audit" },
  ] },
  { key: "products", title: "Products", icon: Package, module: "products", items: [
    { key: "products", title: "Products", permission: "products.view", route: "/(app)/products" },
    { key: "bundles", title: "Bundles", permission: "products.bundles.view", route: "/(app)/products/bundles" },
    { key: "bundles_create", title: "Create bundle", permission: "products.bundles.create", route: "/(app)/products/bundles/create" },
    { key: "brands", title: "Brands", permission: "products.brands.view", route: "/(app)/products/brands" },
    { key: "units", title: "Units and conversions", permission: "products.units.view", route: "/(app)/products/units" },
    { key: "product_types", title: "Product types", permission: "products.view", route: "/(app)/products/types" },
    { key: "product_type_create", title: "Create product type", permission: "products.create", route: "/(app)/products/types/create" },
  ] },
  { key: "inventory", title: "Inventory", icon: Boxes, module: "inventory", items: [
    { key: "stock", title: "Stock overview", permission: "inventory.stock.view|inventory.warehouses.view", route: "/(app)/(tabs)/stock" },
    { key: "stocktakes", title: "Stock counts", permission: "inventory.stocktakes.view", route: "/(app)/stocktakes" },
    { key: "transfers", title: "Stock transfers", anyPermissions: ["inventory.transfers.view", "inventory.transfers.create"], requiresLogistics: true, route: "/(app)/stock-transfers" },
    { key: "purchases", title: "Purchases", permission: "inventory.purchases.view", requiresLogistics: true, route: "/(app)/purchases" },
    { key: "inventory_activity", title: "Stock movement ledger", permission: "inventory.activity.view", route: "/(app)/stock-activity" },
    { key: "warehouses", title: "Warehouses", permission: "inventory.warehouses.view", requiresLogistics: true, route: "/(app)/warehouses" },
    { key: "suppliers", title: "Suppliers", permission: "suppliers.view", requiresLogistics: true, route: "/(app)/suppliers" },
  ] },
  { key: "employees", title: "Employees", icon: Users, module: "employees", items: [
    { key: "employees", title: "Employees", permission: "employees.view", route: "/(app)/employees" },
  ] },
  { key: "branches", title: "Branches", icon: Building2, module: "branches", items: [
    { key: "branches", title: "Branches", permission: "branches.view", route: "/(app)/branches" },
  ] },
  { key: "customers", title: "Customers", icon: Users, module: "customers", items: [
    { key: "customers", title: "Customers", permission: "customers.view", route: "/(app)/customers" },
  ] },
  { key: "expenses", title: "Expenses", icon: Receipt, module: "expenses", items: [
    { key: "expenses", title: "Expenses", permission: "expenses.view", route: "/(app)/expenses" },
    { key: "expense_tools", title: "Budgets and reimbursements", permission: "expenses.view", route: "/(app)/expenses/budgets" },
    { key: "banks", title: "Bank accounts", permission: "bank_accounts.view", route: "/(app)/bank-accounts" },
    { key: "bank_audit", title: "Bank activity", permission: null, ownerOnly: true, route: "/(app)/bank-accounts?tab=ledger" },
  ] },
  { key: "reports", title: "Reports", icon: BarChart3, module: "reports", items: [
    { key: "reports_sales", title: "Sales report", permission: "reports.sales.view", route: "/(app)/reports?family=sales" },
    { key: "reports_products", title: "Product report", permission: "reports.products.view", route: "/(app)/reports?family=products" },
    { key: "reports_inventory", title: "Inventory report", permission: "reports.inventory.view", route: "/(app)/reports?family=inventory" },
    { key: "reports_purchasing", title: "Purchasing report", permission: "reports.purchasing.view", route: "/(app)/reports?family=purchasing" },
    { key: "reports_customers", title: "Customer report", permission: "reports.customers.view", route: "/(app)/reports?family=customers" },
    { key: "reports_finance", title: "Finance report", permission: "reports.finance.view", route: "/(app)/reports?family=finance" },
  ] },
  { key: "attendance", title: "Attendance", icon: CalendarDays, module: "attendance", items: [
    { key: "attendance_self", title: "My attendance", employeeOnly: true, route: "/(app)/attendance" },
    { key: "attendance_daily", title: "Daily attendance", permission: "attendance.view|attendance.team.view", route: "/(app)/attendance/team?tab=daily" },
    { key: "attendance_team", title: "Team attendance", permission: "attendance.team.view", route: "/(app)/attendance/team?tab=daily" },
    { key: "shifts", title: "Shifts", permission: "attendance.shift.view", route: "/(app)/attendance/team?tab=shifts" },
    { key: "leave", title: "Leave", permission: "attendance.leave.view|attendance.leave.request", route: "/(app)/leave" },
    { key: "leave_types", title: "Leave types", permission: "attendance.leave.types", route: "/(app)/leave?tab=types" },
    { key: "qr", title: "QR display", permission: "attendance.qr.display", route: "/(app)/attendance/team?tab=qr" },
    { key: "qr_settings", title: "QR settings", permission: "attendance.qr.manage", route: "/(app)/attendance/team?tab=qr" },
    { key: "attendance_audit", title: "Attendance activity", permission: "attendance.audit.view", route: "/(app)/attendance/team?tab=audit" },
    { key: "attendance_reports", title: "Attendance reports", permission: "attendance.report.view", route: "/(app)/reports?family=attendance" },
  ] },
  { key: "settings", title: "Shop settings", icon: Settings, ownerOnly: true, items: [
    { key: "profile", title: "Shop profile", permission: null, route: "/(app)/shop-profile" },
    { key: "roles", title: "Roles and permissions", permission: "employees.roles.view", module: "employees", route: "/(app)/roles" },
    { key: "billing", title: "Subscription and billing", permission: null, route: "/(app)/subscription" },
    { key: "feature_settings", title: "Shop features", permission: null, route: "/(app)/shop-features" },
    { key: "sales_flow", title: "Sales flows", permission: "sales.view", module: "sales", route: "/(app)/sales-flows" },
    { key: "general_settings", title: "General settings", permission: null, route: "/(app)/general-settings" },
  ] },
];

export default function FeatureSidebar({ visible, onClose }) {
  const theme = useTheme();
  const router = useRouter();
  const { user, role } = useAuth();
  const { can, features, hasModule, planName } = usePermissions();
  const slide = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState({});
  const isOwner = role === "shop_owner" || role === "superadmin";
  const isEmployee = role === "staff" || role === "branch_head";
  const logisticsEnabled = user?.inventory_logistics_enabled === true;
  const shopName = user?.shop_owner?.shop_name ?? user?.staff?.shop_owner?.shop_name ?? "Solvera Retail";
  const initials = (user?.name ?? "S").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  useEffect(() => {
    if (!visible) return;
    setSearch("");
    slide.setValue(-DRAWER_WIDTH);
    Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start();
  }, [visible, slide]);

  // Role permissions, shop feature toggles and logistics still hide entries.
  // Plan modules don't hide — they mark the entry locked so users can discover
  // what upgrading unlocks. The backend enforces modules independently.
  const groups = useMemo(() => FEATURE_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => (!group.ownerOnly || isOwner)
        && (!item.ownerOnly || isOwner)
        && (!item.employeeOnly || isEmployee)
        && (!group.feature || features?.[group.feature] === true)
        && (!item.feature || features?.[item.feature] === true)
        && (!item.requiresLogistics || logisticsEnabled)
        && (!item.permission || can(item.permission))
        && (!item.anyPermissions || item.anyPermissions.some(can))
        && (!item.allPermissions || item.allPermissions.every(can))
        && (!search.trim() || `${group.title} ${item.title}`.toLowerCase().includes(search.trim().toLowerCase())))
      .map((item) => ({
        ...item,
        locked: Boolean((group.module && !hasModule(group.module)) || (item.module && !hasModule(item.module))),
      })),
  })).filter((group) => group.items.length > 0), [can, features, hasModule, isEmployee, isOwner, logisticsEnabled, search]);

  const openItem = (item) => {
    if (item.locked) {
      showUpgradeAlert(item.title, planName);
      return;
    }
    onClose();
    if (item.route) {
      router.push(item.route);
      return;
    }
    Alert.alert(item.title, "This feature is available in the web app. Its mobile screen is coming next.");
  };

  const closeWithAnimation = () => Animated.timing(slide, { toValue: -DRAWER_WIDTH, duration: 180, useNativeDriver: true }).start(onClose);

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={closeWithAnimation} statusBarTranslucent>
    <View style={styles.modalRoot}>
      <Pressable accessibilityLabel="Close navigation" onPress={closeWithAnimation} style={styles.scrim} />
      <Animated.View style={[styles.drawer, { width: DRAWER_WIDTH, backgroundColor: theme.page, transform: [{ translateX: slide }] }]}>
        <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
          <View style={[styles.profileHeader, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => { onClose(); router.push("/(app)/(tabs)/profile"); }} style={[styles.avatar, { backgroundColor: theme.primary }]}><Text style={{ color: theme.onPrimary, fontFamily: fontFamily.extraBold, fontSize: 17 }}>{initials || "S"}</Text></Pressable>
            <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 16 }}>{user?.name ?? shopName}</Text><Text numberOfLines={1} style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 2 }}>{shopName}</Text></View>
            <Pressable onPress={closeWithAnimation} hitSlop={10} style={[styles.closeButton, { backgroundColor: theme.surface }]}><X size={19} color={theme.muted} /></Pressable>
          </View>

          <View style={[styles.searchBox, { backgroundColor: theme.surface, borderColor: theme.border }]}><Search size={17} color={theme.muted} /><TextInput value={search} onChangeText={setSearch} placeholder="Find a feature" placeholderTextColor={theme.muted} style={{ flex: 1, color: theme.text, fontFamily: fontFamily.regular, fontSize: 13, minHeight: 40 }} /></View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 13, paddingBottom: 12 }}>
            {groups.map((group) => {
              const Icon = group.icon;
              const isCollapsed = collapsed[group.key] === true;
              return <View key={group.key} style={styles.group}>
                <Pressable onPress={() => setCollapsed((current) => ({ ...current, [group.key]: !current[group.key] }))} style={styles.groupHeading}>
                  <View style={[styles.groupIcon, { backgroundColor: theme.soft }]}><Icon size={17} color={theme.primaryDark} /></View>
                  <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 13, flex: 1 }}>{group.title}</Text>
                  <ChevronDown size={16} color={theme.muted} style={{ transform: [{ rotate: isCollapsed ? "-90deg" : "0deg" }] }} />
                </Pressable>
                {!isCollapsed && <View style={{ paddingLeft: 42, paddingTop: 2, gap: 2 }}>
                  {group.items.map((item) => <Pressable key={item.key} onPress={() => openItem(item)} style={({ pressed }) => [styles.item, { backgroundColor: pressed ? theme.soft : "transparent" }]}>
                    <Text style={{ color: item.locked ? theme.muted : theme.textSoft, fontFamily: fontFamily.medium, fontSize: 13, flex: 1 }}>{item.title}</Text>
                    {item.locked ? <PlanTag /> : <ChevronRight size={14} color={theme.muted} />}
                  </Pressable>)}
                </View>}
              </View>;
            })}
            {!groups.length && <View style={styles.noResults}><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, textAlign: "center" }}>No features match that search.</Text></View>}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Pressable onPress={() => { onClose(); router.push("/(app)/(tabs)/profile"); }} style={styles.footerAction}><CircleUserRound size={19} color={theme.primaryDark} /><Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>Profile and preferences</Text></Pressable>
            <Pressable onPress={() => { onClose(); router.push("/(app)/language"); }} style={styles.footerAction}><Languages size={19} color={theme.primaryDark} /><Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>Language</Text></Pressable>
            {can("employees.roles.view") ? <Pressable onPress={() => { if (!hasModule("employees")) { showUpgradeAlert("Roles and permissions", planName); return; } onClose(); router.push("/(app)/roles"); }} style={styles.footerAction}><KeyRound size={19} color={theme.primaryDark} /><Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>Roles and permissions</Text></Pressable> : null}
            <Pressable onPress={() => Alert.alert("Help and support", "Contact your shop administrator for help with your account.")} style={styles.footerAction}><LifeBuoy size={19} color={theme.muted} /><Text style={{ color: theme.textSoft, fontFamily: fontFamily.medium, fontSize: 13 }}>Help and support</Text></Pressable>
          </View>
        </SafeAreaView>
      </Animated.View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1, flexDirection: "row" },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,.52)" },
  drawer: { height: "100%", elevation: 24, shadowColor: "#000", shadowOpacity: 0.24, shadowRadius: 20, shadowOffset: { width: 8, height: 0 } },
  profileHeader: { flexDirection: "row", alignItems: "center", gap: 11, marginHorizontal: 15, paddingTop: 10, paddingBottom: 14, borderBottomWidth: 1 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  closeButton: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 13, margin: 14, paddingHorizontal: 11 },
  group: { paddingVertical: 5 },
  groupHeading: { minHeight: 41, flexDirection: "row", alignItems: "center", gap: 9 },
  groupIcon: { width: 29, height: 29, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  item: { minHeight: 37, borderRadius: 9, flexDirection: "row", alignItems: "center", paddingHorizontal: 10 },
  noResults: { padding: 24 },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 3 },
  footerAction: { minHeight: 43, flexDirection: "row", alignItems: "center", gap: 12 },
});
