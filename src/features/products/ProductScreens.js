import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import useDebounce from "../../hooks/useDebounce";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import Segments from "../common/Segments";
import { AddButton, Intro, Row, SearchPill } from "../common/Ui";
import { Button, Empty, ErrorBox } from "../sales/SalesScreens";

const money = (value) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value ?? 0))} Ks`;
const quantity = (value) => Number(value ?? 0).toLocaleString("en-US", { maximumFractionDigits: 3 });
const withStock = (item) => item && item.available_stock != null ? { ...item, current_stock: item.available_stock } : item;
const getRows = (response) => {
  const list = response?.products ?? response;
  const rows = Array.isArray(list) ? list : Array.isArray(list?.data) ? list.data : [];
  return rows.map(withStock);
};
const branchRowsOf = (response, user) => {
  const rows = response?.branches ?? response;
  const list = (Array.isArray(rows) ? rows : Array.isArray(rows?.data) ? rows.data : []).filter((item) => item && item.id != null).map((item) => ({ ...item, name: item.name || item.branch_name || `Branch ${item.id}` }));
  const ownId = user?.staff?.branch_id ?? user?.branch?.id;
  if (ownId != null && !list.some((item) => String(item.id) === String(ownId))) list.unshift({ id: ownId, name: user?.staff?.branch?.name || user?.branch?.name || "My branch" });
  return list;
};

const stockState = (item) => {
  if (item.track_stock === false) return "untracked";
  const n = Number(item.current_stock ?? 0);
  if (n <= 0) return "out";
  if (item.min_stock != null && n <= Number(item.min_stock)) return "low";
  return "ok";
};

function ProductRow({ item, onPress }) {
  const theme = useTheme();
  const state = stockState(item);
  const price = item.stock_mode === "from_variants"
    ? item.variants_min_selling_price ?? item.base_unit?.selling_price ?? item.selling_price
    : item.base_unit?.selling_price ?? item.selling_price ?? item.variants_min_selling_price;
  return <Row onPress={onPress} image={item.image_url} initial={item.name} title={item.name}
    sub={`${item.stock_mode === "from_variants" && item.variants_count > 1 ? "From " : ""}${money(price)}`}
    meta={[item.sku || "No SKU", state !== "untracked" && `${quantity(item.current_stock)} ${item.base_unit?.unit?.symbol || ""}`].filter(Boolean).join(" · ")}
    tag={{ ok: "In Stock", low: "Low Stock", out: "Out", untracked: "Not tracked" }[state]}
    tone={{ ok: theme.primaryDark, low: theme.warning, out: theme.coral, untracked: theme.muted }[state]} />;
}

export default function ProductsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token, user, role } = useAuth();
  const { can } = usePermissions();
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState(String(user?.staff?.branch_id ?? user?.branch?.id ?? ""));
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const debounced = useDebounce(query, 300);
  const request = useRef(0);

  const load = useCallback(async (nextPage = 1) => {
    const current = ++request.current;
    setLoading(true); setError("");
    try {
      const result = await apiService.getProducts(token, { search: debounced.trim(), status: status || undefined, per_page: 50, page: nextPage, branch_id: branchId || undefined });
      if (current !== request.current) return;
      const rows = getRows(result);
      setProducts((old) => (nextPage === 1 ? rows : [...old, ...rows]));
      setPage(nextPage);
      setLastPage(Number(result?.products?.last_page ?? result?.last_page ?? 1));
      if (nextPage === 1) {
        let raw = [];
        if (can("branches.view")) { try { raw = await apiService.getBranches(token); } catch { /* keep own branch */ } }
        setBranches(branchRowsOf(raw, user));
      }
    } catch (cause) {
      if (current === request.current) setError(cause.message || "Couldn't load products.");
    } finally {
      if (current === request.current) { setLoading(false); setRefreshing(false); }
    }
  }, [token, debounced, status, branchId, can, user]);
  useFocusEffect(useCallback(() => { load(1); }, [load]));

  if (!can("products.view")) return <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Empty theme={theme} title="Product access required" detail="Ask the shop owner to grant products.view." /></SafeAreaView>;

  const shown = products.filter((p) => !stockFilter || stockState(p) === stockFilter);
  const canPickBranch = branches.length > 0 && role !== "staff" && role !== "branch_head";

  return <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(1); }} tintColor={theme.primary} />}>
      <Intro hint="Check prices and stock, and open product details." action={can("products.create") ? <AddButton accessibilityLabel="Create product" onPress={() => router.push("/(app)/products/create")} /> : null} />
      {canPickBranch ? <Segments value={branchId} onChange={(v) => { setProducts([]); setBranchId(v); }}
        options={[{ value: "", label: "All branches" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} />
        : <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginBottom: 10 }}>Stock for {branches.find((b) => String(b.id) === branchId)?.name || "your assigned branch"}</Text>}
      <SearchPill value={query} onChangeText={setQuery} placeholder="Search products..." />
      <Segments value={status} onChange={(v) => { setProducts([]); setStatus(v); }} options={[{ value: "", label: "All" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
      <Segments value={stockFilter} onChange={setStockFilter} options={[{ value: "", label: "Any stock" }, { value: "low", label: "Low Stock" }, { value: "out", label: "Out" }]} />
      <ErrorBox theme={theme} text={error} retry={() => load(1)} />
      {loading && !products.length ? <ActivityIndicator color={theme.primary} style={{ marginTop: 28 }} />
        : shown.length ? shown.map((item) => <ProductRow key={item.id} item={item} onPress={() => router.push({ pathname: "/(app)/products/[productId]", params: { productId: item.id, branchId } })} />)
        : <Empty theme={theme} title="No products found" detail={page < lastPage ? "Load more to check the rest." : "Try another name, SKU, or filter."} />}
      {page < lastPage ? <View style={{ marginTop: 4 }}><Button theme={theme} secondary title="Load more products" busy={loading} onPress={() => load(page + 1)} /></View> : null}
    </ScrollView>
  </SafeAreaView>;
}
