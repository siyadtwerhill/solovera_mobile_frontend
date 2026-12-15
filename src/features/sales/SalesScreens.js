import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, Share, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, FileText, PackageCheck, RotateCcw, Share2, ShoppingCart, X } from "lucide-react-native";
import { Stack, useLocalSearchParams, useRouter, useSegments } from "expo-router";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import useDebounce from "../../hooks/useDebounce";
import useBranchFilter from "../../hooks/useBranchFilter";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import Segments from "../common/Segments";
import { Row, SearchPill } from "../common/Ui";

const rowsOf = (value) => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];
const money = (value) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value || 0))} Ks`;
const dateTime = (value) => value ? new Date(value).toLocaleString() : "—";
const dateOnly = (value) => value ? new Date(value).toLocaleDateString() : "—";
const statusText = (value) => String(value || "unknown").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const statusTone = (status, theme) => status === "completed" || status === "approved" ? theme.primary : status === "pending" || status === "processing" ? theme.warning : status === "voided" || status === "reject" ? theme.coral : theme.muted;
const snapshotOf = (receipt) => receipt?.document_snapshot ?? receipt?.snapshot ?? {};
const itemsOf = (sale) => Array.isArray(sale?.items) ? sale.items : [];

export function Button({ theme, title, onPress, disabled, busy, secondary, danger, icon: Icon }) {
  const bg = danger ? `${theme.coral}18` : secondary ? theme.soft : theme.primary;
  const fg = danger ? theme.coral : secondary ? theme.primaryDark : theme.onPrimary;
  return <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={onPress} style={({ pressed }) => ({ minHeight: 50, paddingHorizontal: 15, borderRadius: 12, borderWidth: 1, borderColor: danger ? `${theme.coral}66` : theme.primary, backgroundColor: bg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: disabled || busy ? 0.52 : pressed ? 0.82 : 1 })}>
    {busy ? <ActivityIndicator size="small" color={fg} /> : Icon ? <Icon size={17} color={fg} /> : null}
    <Text style={{ color: fg, fontFamily: fontFamily.bold, fontSize: 13 }}>{title}</Text>
  </Pressable>;
}

export function Heading({ theme, title, subtitle }) {
  const inTabs = useSegments().includes("(tabs)");
  return <View style={{ marginBottom: inTabs || subtitle ? 14 : 0 }}>
    {inTabs
      ? <Text style={{ textAlign: "center", color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 20 }}>{title}</Text>
      : <Stack.Screen options={{ title: String(title) }} />}
    {!!subtitle && <Text style={{ textAlign: inTabs ? "center" : "left", color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>{subtitle}</Text>}
  </View>;
}

export function Card({ theme, children, style }) {
  return <View style={[{ borderWidth: 1, borderColor: theme.border, borderRadius: 17, backgroundColor: theme.surface, padding: 14, marginBottom: 10 }, style]}>{children}</View>;
}

function InfoLine({ theme, label, value, strong }) {
  return <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 5 }}><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, flex: 1 }}>{label}</Text><Text style={{ color: theme.text, fontFamily: strong ? fontFamily.bold : fontFamily.medium, fontSize: 12, textAlign: "right", flexShrink: 1 }}>{value ?? "—"}</Text></View>;
}

export function ErrorBox({ theme, text, retry }) {
  if (!text) return null;
  return <Card theme={theme} style={{ backgroundColor: `${theme.coral}12`, borderColor: `${theme.coral}55` }}><Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 13 }}>{text}</Text>{retry ? <Pressable onPress={retry} style={{ paddingTop: 10 }}><Text style={{ color: theme.coral, fontFamily: fontFamily.bold }}>Try again</Text></Pressable> : null}</Card>;
}

export function Empty({ theme, title, detail }) {
  return <Card theme={theme} style={{ alignItems: "center", paddingVertical: 27 }}><ShoppingCart size={24} color={theme.muted} /><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14, marginTop: 10 }}>{title}</Text>{detail ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 5, textAlign: "center" }}>{detail}</Text> : null}</Card>;
}

export function SalesListScreen() {
  const theme = useTheme(); const router = useRouter(); const { token } = useAuth(); const { can } = usePermissions();
  const [overview, setOverview] = useState(null); const [sales, setSales] = useState([]); const [query, setQuery] = useState(""); const [status, setStatus] = useState(""); const [period, setPeriod] = useState("today"); const [page, setPage] = useState(1); const [lastPage, setLastPage] = useState(1); const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const canView = can("sales.view"); const canPos = can("sales.pos.create") || can("sales.pos.view");
  const { branches: filterBranches, branchId: filterBranch, setBranchId: setFilterBranch, showFilter: showBranchFilter } = useBranchFilter();
  const branchParam = filterBranch ? { branch_id: filterBranch } : {};
  const load = useCallback(async (showSpinner = true) => {
    if (!canView) { setLoading(false); return; }
    if (showSpinner) setLoading(true); setError("");
    try {
      const [summary, list] = await Promise.all([apiService.getSalesOverview(token, branchParam), apiService.getSales(token, { page, per_page: 20, status, q: debouncedQuery.trim(), ...branchParam })]);
      setOverview(summary); setSales(rowsOf(list)); setLastPage(Number(list?.last_page || 1));
    } catch (cause) { setError(cause.message || "Could not load sales."); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token, canView, page, status, debouncedQuery, filterBranch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const onRefresh = () => { setRefreshing(true); load(false); };
  const visibleSales = sales;
  if (!canView) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 18 }}><Heading theme={theme} title="Sales" /><Empty theme={theme} title="Sales access required" detail="Ask the shop owner to grant sales.view to your role." /></SafeAreaView>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["top"]}><ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />} contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
    <Heading theme={theme} title="Sales" subtitle="Orders, payments, and completed transactions" />
    {canPos ? <View style={{ marginBottom: 14 }}><Button theme={theme} title="Open point of sale" icon={ShoppingCart} onPress={() => router.push("/(app)/(tabs)/sell")} /></View> : null}
    {showBranchFilter ? <Segments value={filterBranch} onChange={(v) => { setFilterBranch(v); setPage(1); }} options={[{ value: "", label: "All branches" }, ...filterBranches.map((b) => ({ value: String(b.id), label: b.name }))]} /> : null}
    {overview?.metrics ? <View style={{ marginBottom: 14 }}>
      <Segments value={period} onChange={setPeriod} options={[{ value: "today", label: "Today" }, { value: "month", label: "This Month" }]} />
      <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 32 }}>{money(period === "today" ? overview.metrics.today_sales : overview.metrics.month_sales)}</Text>
      <Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 12 }}>{Number(overview.metrics.total_orders || 0).toLocaleString()} total orders</Text>
    </View> : null}
    <SearchPill value={query} onChangeText={(value) => { setQuery(value); setPage(1); }} placeholder="Search by customer or sale number" />
    <Segments value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "", label: "All" }, { value: "completed", label: "Completed" }, { value: "voided", label: "Voided" }, { value: "pending", label: "Pending" }]} />
    <ErrorBox theme={theme} text={error} retry={() => load()} />
    {loading ? <View style={{ padding: 24 }}><ActivityIndicator color={theme.primary} /></View> : visibleSales.length ? visibleSales.map((sale) => <Row key={sale.id} icon={ShoppingCart} title={`Sale #${sale.id}`} sub={sale.customer?.name || "Walk-in customer"}
  meta={`${dateTime(sale.created_at)} · ${sale.items_count ?? sale.items?.length ?? 0} items`} value={money(sale.total_amount)}
  tag={statusText(sale.status)} tone={statusTone(sale.status, theme)}
  onPress={() => router.push({ pathname: "/(app)/sales/[saleId]", params: { saleId: sale.id } })} />) : <Empty theme={theme} title="No sales found" detail="Try another search or complete a sale in the POS." />}
    {!loading && lastPage > 1 ? <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}><Button theme={theme} secondary title="Previous" disabled={page <= 1} onPress={() => setPage((n) => Math.max(1, n - 1))} /><Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 12 }}>Page {page} / {lastPage}</Text><Button theme={theme} secondary title="Next" disabled={page >= lastPage} onPress={() => setPage((n) => Math.min(lastPage, n + 1))} /></View> : null}
  </ScrollView></SafeAreaView>;
}

export function SaleDetailScreen() {
  const theme = useTheme(); const router = useRouter(); const { saleId } = useLocalSearchParams(); const { token } = useAuth(); const { can } = usePermissions();
  const [sale, setSale] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [voidOpen, setVoidOpen] = useState(false); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { setLoading(true); setError(""); try { setSale(await apiService.getSale(token, saleId)); } catch (cause) { setError(cause.message || "Could not load this sale."); } finally { setLoading(false); } }, [token, saleId]);
  useEffect(() => { load(); }, [load]);
  const voidSale = async () => { if (!reason.trim()) { setError("Add a reason before voiding this sale."); return; } setBusy(true); setError(""); try { await apiService.voidSale(token, sale.id, reason.trim()); setVoidOpen(false); setReason(""); await load(); } catch (cause) { setError(cause.message || "Could not void this sale."); } finally { setBusy(false); } };
  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, justifyContent: "center" }}><ActivityIndicator color={theme.primary} /></SafeAreaView>;
  if (!sale) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Sale details" back /><ErrorBox theme={theme} text={error || "Sale not found."} retry={load} /></SafeAreaView>;
  const returnCount = Number(sale.product_returns?.length ?? sale.productReturns?.length ?? sale.returns_count ?? 0);
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}><ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}><Heading theme={theme} title={`Sale #${sale.id}`} subtitle={dateTime(sale.created_at)} back />
    <ErrorBox theme={theme} text={error} retry={load} />
    <Card theme={theme}><InfoLine theme={theme} label="Status" value={statusText(sale.status)} /><InfoLine theme={theme} label="Customer" value={sale.customer?.name || "Walk-in customer"} /><InfoLine theme={theme} label="Branch" value={sale.branch?.name || "—"} /><InfoLine theme={theme} label="Cashier" value={sale.created_by?.name ?? sale.createdBy?.name ?? "—"} /><InfoLine theme={theme} label="Payment status" value={statusText(sale.payment_status)} /><InfoLine theme={theme} label="Total" value={money(sale.total_amount)} strong /></Card>
    <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginBottom: 8 }}>Items</Text>
    {itemsOf(sale).map((item) => <Row key={item.id} icon={PackageCheck}
  title={item.product?.name || item.product_name || "Product"}
  sub={item.variant ? item.variant.name || String(item.variant) : null}
  meta={`${item.quantity} ${item.unit?.name || item.unit_name || ""} × ${money(item.unit_price)}`}
  value={money(item.line_total ?? Number(item.quantity) * Number(item.unit_price))} />)}
    <Card theme={theme}><InfoLine theme={theme} label="Subtotal" value={money(sale.subtotal)} /><InfoLine theme={theme} label="Discount" value={money(sale.discount_amount ?? sale.discount)} /><InfoLine theme={theme} label="Total" value={money(sale.total_amount)} strong />{(sale.payments || []).map((payment) => <InfoLine key={payment.id} theme={theme} label={`Paid · ${payment.bank_account?.bank_name || payment.method || payment.tender_type || "Payment"}`} value={money(payment.amount)} />)}</Card>
    {can("returns.create") && sale.status === "completed" ? <View style={{ marginBottom: 9 }}><Button theme={theme} title="Create a return" icon={RotateCcw} onPress={() => router.push({ pathname: "/(app)/returns/create", params: { sale_id: sale.id } })} /></View> : null}
    {can("sales.refunds.create") && sale.status === "completed" ? <Button theme={theme} danger title="Void this sale" onPress={() => { setReason(""); setError(""); setVoidOpen(true); }} /> : null}
    {returnCount ? <View style={{ marginTop: 11 }}><Button theme={theme} secondary title={`View returns (${returnCount})`} icon={PackageCheck} onPress={() => router.push({ pathname: "/(app)/returns", params: { sale_id: sale.id } })} /></View> : null}
  </ScrollView>
    <Modal visible={voidOpen} transparent animationType="fade" onRequestClose={() => { setVoidOpen(false); setError(""); }}><View style={{ flex: 1, backgroundColor: "rgba(0,0,0,.55)", justifyContent: "center", padding: 20 }}><Card theme={theme} style={{ padding: 18 }}><View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 17 }}>Void sale #{sale.id}</Text><Pressable onPress={() => { setVoidOpen(false); setError(""); }}><X size={20} color={theme.muted} /></Pressable></View><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginVertical: 10 }}>This restores stock and records a refund receipt. Explain why you are voiding it.</Text><ErrorBox theme={theme} text={error} /><TextInput value={reason} onChangeText={setReason} placeholder="Reason" placeholderTextColor={theme.muted} multiline style={{ minHeight: 76, textAlignVertical: "top", borderWidth: 1, borderColor: theme.border, borderRadius: 12, color: theme.text, backgroundColor: theme.field, padding: 12, fontFamily: fontFamily.regular }} /><View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}><View style={{ flex: 1 }}><Button theme={theme} secondary title="Cancel" onPress={() => { setVoidOpen(false); setError(""); }} /></View><View style={{ flex: 1 }}><Button theme={theme} danger title="Void sale" busy={busy} onPress={voidSale} /></View></View></Card></View></Modal>
  </SafeAreaView>;
}

export function ReceiptsScreen() {
  const theme = useTheme(); const router = useRouter(); const { token } = useAuth(); const { can } = usePermissions(); const [receipts, setReceipts] = useState([]); const [query, setQuery] = useState(""); const [type, setType] = useState(""); const [page, setPage] = useState(1); const [lastPage, setLastPage] = useState(1); const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState("");
  const canViewReceipts = can("sales.view") && can("sales.receipts.view");
  const { branches: filterBranches, branchId: filterBranch, setBranchId: setFilterBranch, showFilter: showBranchFilter } = useBranchFilter();
  const branchParam = filterBranch ? { branch_id: filterBranch } : {};
  const load = useCallback(async () => { if (!canViewReceipts) { setLoading(false); return; } setLoading(true); setError(""); try { const response = await apiService.getReceipts(token, { q: query.trim(), type, page, per_page: 25, ...branchParam }); setReceipts(rowsOf(response)); setLastPage(Number(response?.last_page || 1)); } catch (cause) { setError(cause.message || "Could not load receipts."); } finally { setLoading(false); setRefreshing(false); } }, [token, canViewReceipts, query, type, page, filterBranch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const timer = setTimeout(load, query ? 300 : 0); return () => clearTimeout(timer); }, [load, query]);
  if (!canViewReceipts) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Receipts" /><Empty theme={theme} title="Receipt access required" detail="You need sales.view and sales.receipts.view to open receipts." /></SafeAreaView>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}><ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={theme.primary} />} contentContainerStyle={{ padding: 16, paddingBottom: 28 }}><Heading theme={theme} title="Receipts" subtitle="Find and share customer receipts" />{showBranchFilter ? <Segments value={filterBranch} onChange={(v) => { setFilterBranch(v); setPage(1); }} options={[{ value: "", label: "All branches" }, ...filterBranches.map((b) => ({ value: String(b.id), label: b.name }))]} /> : null}<SearchPill value={query} onChangeText={(value) => { setQuery(value); setPage(1); }} placeholder="Search receipt or sale number" /><Segments value={type} onChange={(v) => { setType(v); setPage(1); }} options={[{ value: "", label: "All" }, { value: "sale", label: "Sales" }, { value: "refund", label: "Refunds" }]} /><ErrorBox theme={theme} text={error} retry={load} />{loading ? <View style={{ padding: 24 }}><ActivityIndicator color={theme.primary} /></View> : receipts.length ? receipts.map((receipt) => {
  const snap = snapshotOf(receipt);
  const refund = receipt.receipt_type === "refund";
  return <Row key={receipt.id} icon={FileText}
    title={receipt.receipt_number || `Receipt #${receipt.id}`}
    sub={`Sale #${receipt.sale_id} · ${receipt.issued_by?.name || "Cashier"}`}
    meta={dateTime(receipt.issued_at)}
    value={money(snap.total ?? receipt.sale?.total_amount)}
    tag={statusText(receipt.receipt_type || "sale")}
    tone={refund ? theme.coral : theme.primaryDark}
    onPress={() => router.push({ pathname: "/(app)/receipts/[receiptId]", params: { receiptId: receipt.id } })} />;
}) : <Empty theme={theme} title="No receipts found" detail="Receipts are created automatically when sales are completed." />}{lastPage > 1 ? <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Button theme={theme} secondary title="Previous" disabled={page <= 1} onPress={() => setPage((n) => Math.max(1, n - 1))} /><Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 12 }}>Page {page}/{lastPage}</Text><Button theme={theme} secondary title="Next" disabled={page >= lastPage} onPress={() => setPage((n) => Math.min(lastPage, n + 1))} /></View> : null}</ScrollView></SafeAreaView>;
}

export function ReceiptDetailScreen() {
  const theme = useTheme(); const { receiptId } = useLocalSearchParams(); const { token } = useAuth(); const { can } = usePermissions(); const [receipt, setReceipt] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [sharing, setSharing] = useState(false);
  const load = useCallback(async () => { setLoading(true); setError(""); try { setReceipt(await apiService.getReceipt(token, receiptId)); } catch (cause) { setError(cause.message || "Could not load this receipt."); } finally { setLoading(false); } }, [token, receiptId]); useEffect(() => { load(); }, [load]);
  const share = async () => { const snap = snapshotOf(receipt); setSharing(true); try { await Share.share({ title: receipt.receipt_number || "Solvera receipt", message: [snap.shop?.name || "Solvera Retail", snap.branch?.name, `Receipt: ${receipt.receipt_number || receipt.id}`, `Sale: #${receipt.sale_id}`, ...((snap.items || []).map((item) => `${item.product_name} — ${item.quantity} ${item.unit} — ${money(item.line_total)}`)), `Total: ${money(snap.total)}`, "Thank you for shopping with us."].filter(Boolean).join("\n") }); } catch (cause) { setError(cause.message || "Could not share receipt."); } finally { setSharing(false); } };
  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, justifyContent: "center" }}><ActivityIndicator color={theme.primary} /></SafeAreaView>;
  if (!receipt) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Receipt" back /><ErrorBox theme={theme} text={error || "Receipt not found."} retry={load} /></SafeAreaView>;
  const snap = snapshotOf(receipt); const items = snap.items || [];
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}><ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}><Heading theme={theme} title="Receipt" subtitle={receipt.receipt_number} back /><ErrorBox theme={theme} text={error} /><Card theme={theme} style={{ alignItems: "center", padding: 19 }}><Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 18 }}>{snap.shop?.name || "Solvera Retail"}</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 12, marginTop: 5 }}>{snap.branch?.name || ""}</Text><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginTop: 14 }}>{receipt.receipt_number || `Receipt #${receipt.id}`}</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 4 }}>{dateTime(receipt.issued_at)}</Text></Card>
    <Card theme={theme}><InfoLine theme={theme} label="Sale" value={`#${receipt.sale_id}`} /><InfoLine theme={theme} label="Cashier" value={snap.sale?.cashier || receipt.issued_by?.name || "—"} /><InfoLine theme={theme} label="Customer" value={snap.sale?.customer || "Walk-in customer"} /></Card>
    <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginBottom: 8 }}>Purchase details</Text>{items.map((item, index) => <Card key={`${item.product_name}-${index}`} theme={theme}><Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{item.product_name || "Product"}</Text>{item.variant ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>{item.variant}</Text> : null}<InfoLine theme={theme} label="Quantity" value={`${item.quantity} ${item.unit || ""}`} /><InfoLine theme={theme} label="Line total" value={money(item.line_total)} strong /></Card>)}
    <Card theme={theme}><InfoLine theme={theme} label="Subtotal" value={money(snap.subtotal)} /><InfoLine theme={theme} label="Discount" value={money(snap.discount)} /><InfoLine theme={theme} label="Tax" value={money(snap.tax)} /><InfoLine theme={theme} label="Total" value={money(snap.total)} strong />{(snap.payments || []).map((p, i) => <InfoLine key={i} theme={theme} label={p.bank_name || p.method || "Payment"} value={money(p.amount)} />)}<InfoLine theme={theme} label="Amount received" value={money(snap.amount_received)} /><InfoLine theme={theme} label="Change" value={money(snap.change)} /></Card>
    {can("sales.receipts.view") ? <Button theme={theme} title="Share receipt" icon={Share2} busy={sharing} onPress={share} /> : null}
  </ScrollView></SafeAreaView>;
}

export function ReturnsScreen() {
  const theme = useTheme(); const router = useRouter(); const params = useLocalSearchParams(); const { token } = useAuth(); const { can } = usePermissions(); const [returns, setReturns] = useState([]); const [query, setQuery] = useState(""); const [status, setStatus] = useState(""); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const canViewReturns = can("sales.view") && can("returns.view");
  const { branches: filterBranches, branchId: filterBranch, setBranchId: setFilterBranch, showFilter: showBranchFilter } = useBranchFilter();
  const branchParam = filterBranch ? { branch_id: filterBranch } : {};
  const load = useCallback(async () => { if (!canViewReturns) { setLoading(false); return; } setLoading(true); setError(""); try { const result = await apiService.getReturns(token, { q: query.trim(), status, sale_id: params.sale_id || "", per_page: 50, ...branchParam }); setReturns(rowsOf(result)); } catch (cause) { setError(cause.message || "Could not load returns."); } finally { setLoading(false); } }, [token, canViewReturns, query, status, params.sale_id, filterBranch]); // eslint-disable-line react-hooks/exhaustive-deps useEffect(() => { const timer = setTimeout(load, query ? 300 : 0); return () => clearTimeout(timer); }, [load, query]);
  if (!canViewReturns) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Returns" /><Empty theme={theme} title="Returns access required" detail="You need sales.view and returns.view to open returns." /></SafeAreaView>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}><ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }}><Heading theme={theme} title="Returns" subtitle="Track returned items, approvals, and refunds" />{showBranchFilter ? <Segments value={filterBranch} onChange={setFilterBranch} options={[{ value: "", label: "All branches" }, ...filterBranches.map((b) => ({ value: String(b.id), label: b.name }))]} /> : null}{can("returns.create") ? <View style={{ marginBottom: 13 }}><Button theme={theme} title="Start a return from a sale" icon={RotateCcw} onPress={() => Alert.alert("Create a return", "Open a completed sale from Sales, then choose Create a return.")} /></View> : null}<SearchPill value={query} onChangeText={setQuery} placeholder="Search return number" /><Segments value={status} onChange={setStatus} options={[{ value: "", label: "All" }, { value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }, { value: "reject", label: "Rejected" }, { value: "voided", label: "Voided" }]} /><ErrorBox theme={theme} text={error} retry={load} />{loading ? <View style={{ padding: 24 }}><ActivityIndicator color={theme.primary} /></View> : returns.length ? returns.map((ret) => <Row key={ret.id} icon={RotateCcw}
  title={ret.return_number || `Return #${ret.id}`}
  sub={`Sale #${ret.sale_id} · ${ret.customer?.name || "Walk-in"}`}
  meta={[dateOnly(ret.created_at), ret.branch?.name].filter(Boolean).join(" · ")}
  value={money(ret.total_refund_amount)}
  tag={statusText(ret.status)} tone={statusTone(ret.status, theme)}
  onPress={() => router.push({ pathname: "/(app)/returns/[returnId]", params: { returnId: ret.id } })} />) : <Empty theme={theme} title="No returns found" detail="Returns are linked to completed sales." />}</ScrollView></SafeAreaView>;
}

export function ReturnDetailScreen() {
  const theme = useTheme(); const router = useRouter(); const { returnId } = useLocalSearchParams(); const { token } = useAuth(); const { can } = usePermissions(); const [ret, setRet] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [note, setNote] = useState(""); const [preview, setPreview] = useState(null); const [refunds, setRefunds] = useState([]); const [accounts, setAccounts] = useState([]); const [method, setMethod] = useState("cash"); const [accountId, setAccountId] = useState(""); const [busy, setBusy] = useState(false); const [modal, setModal] = useState("");
  const load = useCallback(async () => { setLoading(true); setError(""); try { const [data, refundData] = await Promise.all([apiService.getReturn(token, returnId), apiService.getRefunds(token, returnId)]); setRet(data); setRefunds(rowsOf(refundData)); } catch (cause) { setError(cause.message || "Could not load this return."); } finally { setLoading(false); } }, [token, returnId]); useEffect(() => { load(); }, [load]); useEffect(() => { apiService.getBankAccounts(token).then((response) => setAccounts(rowsOf(response).filter((account) => account.is_active !== false))).catch(() => {}); }, [token]);
  const updateStatus = async (status) => { if (status === "reject" && !note.trim()) { setError("Add a note explaining why this return is rejected."); return; } setBusy(true); setError(""); try { await apiService.updateReturn(token, returnId, { status, notes: note.trim() || null }); setModal(""); setNote(""); await load(); } catch (cause) { setError(cause.message || "Could not update return status."); } finally { setBusy(false); } };
  const beginRefund = async () => { setBusy(true); setError(""); try { setPreview(await apiService.getRefundPreview(token, returnId)); setModal("refund"); } catch (cause) { setError(cause.message || "Could not calculate refund."); } finally { setBusy(false); } };
  const processRefund = async () => { const selected = accounts.find((account) => String(account.id) === String(accountId)); const refundMethod = selected ? (selected.account_type === "mobile_wallet" ? "mobile_wallet" : "bank_transfer") : method; setBusy(true); setError(""); try { await apiService.processRefund(token, returnId, { refund_method: refundMethod, bank_account_id: selected?.id || null }); setModal(""); await load(); } catch (cause) { setError(cause.message || "Could not process refund."); } finally { setBusy(false); } };
  const deleteReturn = () => Alert.alert("Delete pending return?", "This request will be removed.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { setBusy(true); try { await apiService.deleteReturn(token, returnId); router.replace("/(app)/returns"); } catch (cause) { setError(cause.message || "Could not delete return."); } finally { setBusy(false); } } }]);
  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, justifyContent: "center" }}><ActivityIndicator color={theme.primary} /></SafeAreaView>;
  if (!ret) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Return details" back /><ErrorBox theme={theme} text={error || "Return not found."} retry={load} /></SafeAreaView>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}><ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}><Heading theme={theme} title={ret.return_number || `Return #${ret.id}`} subtitle={dateTime(ret.created_at)} back /><ErrorBox theme={theme} text={error} retry={load} /><Card theme={theme}><InfoLine theme={theme} label="Status" value={statusText(ret.status)} /><InfoLine theme={theme} label="Sale" value={`#${ret.sale_id}`} /><InfoLine theme={theme} label="Branch" value={ret.branch?.name || "—"} /><InfoLine theme={theme} label="Customer" value={ret.customer?.name || "Walk-in"} /><InfoLine theme={theme} label="Refund total" value={money(ret.total_refund_amount)} strong /><InfoLine theme={theme} label="Reason" value={ret.reason || "—"} />{ret.notes ? <InfoLine theme={theme} label="Review note" value={ret.notes} /> : null}</Card><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginBottom: 8 }}>Returned items</Text>{(ret.items || []).map((item) => <Row key={item.id} icon={RotateCcw}
  title={item.product?.name || "Product"}
  meta={`${item.quantity_returned} × ${money(item.unit_price)}`}
  value={money(item.refund_amount)} />)}
    {ret.status === "pending" && can("returns.process") ? <View style={{ gap: 8, marginBottom: 12 }}><TextInput value={note} onChangeText={setNote} placeholder="Review note (required when rejecting)" placeholderTextColor={theme.muted} style={{ minHeight: 44, borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.field, color: theme.text, paddingHorizontal: 12, fontFamily: fontFamily.regular }} /><View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Button theme={theme} title="Approve" icon={Check} busy={busy} onPress={() => updateStatus("approved")} /></View><View style={{ flex: 1 }}><Button theme={theme} danger title="Reject" busy={busy} onPress={() => updateStatus("reject")} /></View></View></View> : null}
    {ret.status === "pending" && can("returns.delete") ? <View style={{ marginBottom: 10 }}><Button theme={theme} danger title="Delete request" onPress={deleteReturn} busy={busy} /></View> : null}
    {ret.status === "approved" && can("returns.process") ? <View style={{ marginBottom: 10 }}><Button theme={theme} title="Process refund" busy={busy} onPress={beginRefund} /></View> : null}
    {refunds.length ? <><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginVertical: 4 }}>Refunds</Text>{refunds.map((refund) => <Card theme={theme} key={refund.id}><InfoLine theme={theme} label={refund.refund_number || `Refund #${refund.id}`} value={statusText(refund.status)} /><InfoLine theme={theme} label="Refund amount" value={money(refund.refund_amount)} strong /><InfoLine theme={theme} label="Paid out" value={money(refund.payout_amount)} /><InfoLine theme={theme} label="Applied to customer balance" value={money(refund.offset_amount)} /></Card>)}</> : null}
  </ScrollView>
    <Modal visible={modal === "refund"} transparent animationType="fade" onRequestClose={() => { setModal(""); setError(""); }}><View style={{ flex: 1, backgroundColor: "rgba(0,0,0,.55)", justifyContent: "center", padding: 18 }}><Card theme={theme} style={{ padding: 18 }}><View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 17 }}>Refund preview</Text><Pressable onPress={() => { setModal(""); setError(""); }}><X size={20} color={theme.muted} /></Pressable></View><InfoLine theme={theme} label="Refund amount" value={money(preview?.refund_amount)} strong /><InfoLine theme={theme} label="Payout" value={money(preview?.payout_amount)} /><InfoLine theme={theme} label="Customer balance offset" value={money(preview?.offset_amount)} /><Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginTop: 6, marginBottom: 7 }}>Refund destination</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 12 }}>{[["cash", "Cash"], ["card", "Card"], ["mobile_wallet", "Wallet"], ["bank_transfer", "Bank transfer"]].map(([value, label]) => <Pressable key={value} onPress={() => { setMethod(value); setAccountId(""); }} style={{ borderWidth: 1, borderColor: method === value && !accountId ? theme.primary : theme.border, backgroundColor: method === value && !accountId ? theme.soft : theme.surface, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 7 }}><Text style={{ color: theme.textSoft, fontFamily: fontFamily.medium, fontSize: 11 }}>{label}</Text></Pressable>)}{accounts.map((account) => <Pressable key={account.id} onPress={() => { setAccountId(String(account.id)); setMethod(account.account_type === "mobile_wallet" ? "mobile_wallet" : "bank_transfer"); }} style={{ borderWidth: 1, borderColor: String(account.id) === accountId ? theme.primary : theme.border, backgroundColor: String(account.id) === accountId ? theme.soft : theme.surface, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 7 }}><Text style={{ color: theme.textSoft, fontFamily: fontFamily.medium, fontSize: 11 }}>{account.bank_name}</Text></Pressable>)}</View><ErrorBox theme={theme} text={error} /><Button theme={theme} title="Confirm refund" busy={busy} onPress={processRefund} /></Card></View></Modal>
  </SafeAreaView>;
}
