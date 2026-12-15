import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Activity, ArrowDownLeft, ArrowUpRight, Boxes, Layers, Package } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import Segments from "../common/Segments";
import { Row } from "../common/Ui";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Sheet, errorText } from "../team/TeamUi";

const listOf = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const money = (n) => (n == null ? "—" : `${Number(n).toLocaleString("en-US")} Ks`);
const qty = (n) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 4 });
const words = (s) => (s ? String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—");
const when = (v) => (v ? new Date(v).toLocaleString() : "—");
const unitName = (u) => u?.unit?.name || u?.unit?.symbol || "Unit";
const REASONS = [
  ["count_correction", "Count correction"], ["damage", "Damaged"], ["expired", "Expired"], ["lost", "Lost"],
  ["theft", "Theft"], ["opening_balance", "Opening balance"], ["other", "Other"],
].map(([value, label]) => ({ value, label }));

function Info({ label, value }) {
  const theme = useTheme();
  return <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 7 }}>
    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12 }}>{label}</Text>
    <Text style={{ flexShrink: 1, textAlign: "right", color: theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>{value ?? "—"}</Text>
  </View>;
}

function AdjustStock({ product, branchId, onSaved }) {
  const theme = useTheme();
  const { token } = useAuth();
  const units = product.units || [];
  const [direction, setDirection] = useState("add");
  const [unitId, setUnitId] = useState(String((units.find((u) => u.is_base) || units[0])?.id ?? ""));
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    const n = Number(amount);
    if (!unitId) return setError("This product has no unit yet.");
    if (!(n > 0)) return setError("Enter a quantity greater than zero.");
    if (product.blueprint?.capabilities?.decimal_quantities === false && !Number.isInteger(n)) return setError("This product only takes whole numbers.");
    if (!reason) return setError("Choose a reason.");
    setBusy(true); setError("");
    try {
      await apiService.addMovement(token, product.id, {
        unit_id: Number(unitId), quantity: direction === "add" ? n : -n,
        branch_id: Number(branchId), reason, note: note.trim() || undefined,
      });
      setAmount(""); setReason(""); setNote("");
      Alert.alert("Saved", "Stock updated.");
      onSaved();
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };

  return <Card theme={theme}>
    <Segments value={direction} onChange={setDirection} options={[{ value: "add", label: "Add stock" }, { value: "remove", label: "Remove stock" }]} />
    <ChipRow label="Unit" value={unitId} onChange={setUnitId} options={units.map((u) => ({ value: String(u.id), label: unitName(u) }))} />
    <Field label="Quantity" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
    <ChipRow label="Reason" value={reason} onChange={setReason} options={REASONS} />
    <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Delivery, stocktake, supplier" />
    <ErrorBox theme={theme} text={error} />
    <Button theme={theme} danger={direction === "remove"} title={direction === "add" ? "Add stock" : "Remove stock"} busy={busy} onPress={submit} />
  </Card>;
}

function Units({ product, base, onSaved }) {
  const theme = useTheme();
  const { token } = useAuth();
  const { can } = usePermissions();
  const units = product.units || [];
  const [editing, setEditing] = useState(null); // {} = new, unit = edit
  const [catalog, setCatalog] = useState([]);
  const [unitId, setUnitId] = useState("");
  const [factor, setFactor] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const open = async (unit) => {
    setError(""); setUnitId(""); setFactor(unit.id ? String(unit.conversion_factor) : ""); setEditing(unit);
    if (unit.id) return;
    try {
      const used = units.map((u) => Number(u.unit_id));
      setCatalog(listOf(await apiService.getUnits(token)).filter((u) => !used.includes(Number(u.id))));
    } catch (e) { setError(errorText(e)); }
  };
  const save = async () => {
    if (!(Number(factor) > 0) || (!editing.id && !unitId)) return setError("Choose a unit and enter a number above zero.");
    setBusy(true); setError("");
    try {
      if (editing.id) await apiService.updateProductUnit(token, product.id, editing.id, { conversion_factor: factor });
      else await apiService.createProductUnit(token, product.id, { unit_id: Number(unitId), conversion_factor: factor, is_sellable: true, is_purchasable: true });
      setEditing(null); onSaved();
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  const remove = (unit) => Alert.alert("Remove conversion?", `Remove ${unitName(unit)} from ${product.name}?`, [
    { text: "Cancel", style: "cancel" },
    { text: "Remove", style: "destructive", onPress: async () => {
      try { await apiService.deleteProductUnit(token, product.id, unit.id); onSaved(); }
      catch (e) { Alert.alert("Can't remove unit", errorText(e)); }
    } },
  ]);

  return <>
    {units.length ? units.map((u) => <Row key={u.id} icon={Boxes} title={unitName(u)}
      sub={u.is_base ? "Base unit" : `1 = ${qty(u.conversion_factor)} ${unitName(base)}`}
      meta={u.is_purchasable ? "Can purchase" : "Not purchasable"}
      tag={u.is_sellable === false ? "Not for sale" : "Can sell"} tone={u.is_sellable === false ? theme.muted : theme.primaryDark}>
      {!u.is_base && can("products.units.edit") ? <Button theme={theme} secondary title="Edit" onPress={() => open(u)} /> : null}
      {!u.is_base && can("products.units.delete") ? <Button theme={theme} danger title="Remove" onPress={() => remove(u)} /> : null}
    </Row>) : <Empty theme={theme} title="No units yet" />}
    {can("products.units.create") ? <Button theme={theme} title="Add conversion" onPress={() => open({})} /> : null}
    <Sheet visible={!!editing} title={editing?.id ? "Edit conversion" : "Add conversion"} onClose={() => setEditing(null)}>
      {editing && !editing.id ? <ChipRow label="Unit" value={unitId} onChange={setUnitId} options={catalog.map((u) => ({ value: String(u.id), label: u.name }))} /> : null}
      <Field label={`Quantity in ${unitName(base)}`} value={factor} onChangeText={setFactor} keyboardType="decimal-pad" placeholder="12" />
      <ErrorBox theme={theme} text={error} />
      <Button theme={theme} title="Save" busy={busy} onPress={save} />
    </Sheet>
  </>;
}

export default function ProductDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const id = params.productId ?? params.id;
  const { token, user, role } = useAuth();
  const { can, isBranchHead } = usePermissions();
  const ownBranch = String(user?.staff?.branch_id ?? user?.branch?.id ?? "");
  const fixedBranch = role === "staff" || role === "branch_head";

  const [product, setProduct] = useState(null);
  const [tab, setTab] = useState("overview");
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState(String((fixedBranch ? ownBranch : params.branchId ?? ownBranch) || ""));
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [version, setVersion] = useState(0);
  const request = useRef(0);

  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true); setError("");
    try {
      const data = await apiService.getProduct(token, id, branchId ? { branch_id: branchId } : {});
      if (current === request.current) setProduct(data?.product ?? data);
    } catch (e) { if (current === request.current) setError(e.message || "Could not load this product."); }
    finally { if (current === request.current) setLoading(false); }
  }, [token, id, branchId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    if (fixedBranch || !can("branches.view")) return;
    apiService.getBranches(token).then((r) => setBranches(listOf(r?.branches ?? r))).catch(() => {});
  }, [token, fixedBranch]);

  useEffect(() => { setRows([]); setPage(1); setLastPage(1); }, [tab, branchId, id]);

  useEffect(() => {
    if (!["inventory", "variants", "activity"].includes(tab)) return;
    let active = true;
    setListLoading(true); setListError("");
    const call = tab === "inventory" ? apiService.getMovements(token, id, branchId || undefined)
      : tab === "variants" ? apiService.getVariants(token, id, branchId || undefined)
      : apiService.getProductActivity(token, id, page);
    call.then((r) => {
      if (!active) return;
      setRows((old) => (tab === "activity" && page > 1 ? [...old, ...listOf(r)] : listOf(r)));
      setLastPage(Number(r?.last_page || 1));
    }).catch((e) => { if (active) setListError(e.message || "Could not load this list."); })
      .finally(() => { if (active) setListLoading(false); });
    return () => { active = false; };
  }, [token, id, tab, branchId, page, version]);

  if (!product) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Product" />
    {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} /> : <ErrorBox theme={theme} text={error || "Product not found."} retry={load} />}
  </SafeAreaView>;

  const units = product.units || [];
  const base = product.base_unit ?? units.find((u) => u.is_base);
  const priceRaw = (product.stock_mode === "from_variants" ? product.variants_min_selling_price : null) ?? base?.selling_price ?? product.selling_price;
  const price = priceRaw != null ? Number(priceRaw) : null;
  const costRaw = product.cost_price ?? base?.purchase_price;
  const cost = costRaw != null ? Number(costRaw) : null;
  const margin = price && cost != null ? `${Math.round(((price - cost) / price) * 1000) / 10}%` : "—";
  const stock = Number(product.available_stock ?? product.current_stock ?? 0);
  const symbol = base?.unit?.symbol ?? base?.unit?.name ?? "";
  const low = product.min_stock != null && stock <= Number(product.min_stock);
  const status = stock <= 0 ? "Out of stock" : low ? "Low stock" : "In stock";
  const statusColor = stock <= 0 ? theme.coral : low ? theme.warning : theme.primaryDark;
  const bundle = product.product_type === "bundle";
  const fromVariants = product.stock_mode === "from_variants";

  const tabs = [
    ["overview", "Overview", true],
    ["pricing", "Pricing", true],
    ["units", "Units", true],
    ["variants", "Variants", product.blueprint?.capabilities?.variants && can("products.variants.view")],
    ["inventory", "Inventory", !bundle && can("inventory.stock.view")],
    ["activity", "Activity", !isBranchHead],
  ].filter((t) => t[2]).map(([value, label]) => ({ value, label }));

  const archive = () => Alert.alert("Archive this product?", `${product.name} will be hidden from the catalog and POS. Sales history stays.`, [
    { text: "Keep product", style: "cancel" },
    { text: "Archive", style: "destructive", onPress: async () => {
      try { await apiService.deleteProduct(token, product.id); router.back(); }
      catch (e) { setError(errorText(e)); }
    } },
  ]);

  const branchPicker = branches.length > 1 ? <ChipRow value={branchId} onChange={setBranchId}
    options={[{ value: "", label: "All branches" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} /> : null;

  const listState = listLoading ? <ActivityIndicator color={theme.primary} style={{ marginVertical: 16 }} />
    : listError ? <ErrorBox theme={theme} text={listError} retry={() => setVersion((v) => v + 1)} />
    : !rows.length ? <Empty theme={theme} title="Nothing here yet" /> : null;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["left", "right"]}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 30 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { load(); setPage(1); setVersion((v) => v + 1); }} tintColor={theme.primary} />}>
      <Heading theme={theme} title="Product details" />
      <ErrorBox theme={theme} text={error} retry={load} />

      <Card theme={theme}>
        <View style={{ flexDirection: "row", gap: 13 }}>
          <View style={{ width: 84, height: 84, borderRadius: 14, overflow: "hidden", backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}>
            {product.image_url ? <Image source={{ uri: product.image_url }} style={{ width: 84, height: 84 }} /> : <Package size={30} color={theme.primaryDark} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 18 }}>{product.name}</Text>
            <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 3 }}>SKU {product.sku || "—"} · {words(product.status || "active")}</Text>
            <Text style={{ color: theme.primaryDark, fontFamily: fontFamily.extraBold, fontSize: 20, marginTop: 6 }}>{money(price)}</Text>
            <Text style={{ color: statusColor, fontFamily: fontFamily.semibold, fontSize: 12 }}>{status} · {qty(stock)} {symbol}</Text>
          </View>
        </View>
      </Card>

      <Segments options={tabs} value={tab} onChange={setTab} />

      {tab === "overview" ? <>
        <Card theme={theme}>
          <Info label="Category" value={product.category?.name} />
          <Info label="Brand" value={product.brand?.name} />
          <Info label="Barcode" value={(product.barcodes?.find((b) => b.is_primary) ?? product.barcodes?.[0])?.barcode} />
          <Info label="Product type" value={product.blueprint?.name} />
          <Info label="Low-stock level" value={product.min_stock != null ? `${qty(product.min_stock)} ${symbol}` : "—"} />
          {Object.entries(product.custom_fields || {}).map(([k, v]) => <Info key={k} label={words(k)} value={String(v)} />)}
        </Card>
        {product.description ? <Card theme={theme}><Text style={{ color: theme.textSoft, fontFamily: fontFamily.regular, fontSize: 12 }}>{product.description}</Text></Card> : null}
        {(product.bundle?.items || []).map((item, i) => <Row key={item.id || i} icon={Package}
          title={item.component?.name || item.product?.name || "Component"} sub="In this bundle"
          value={`${qty(item.quantity)} ${item.unit?.name || item.unit?.symbol || ""}`} />)}
        {can("products.edit") ? <View style={{ marginBottom: 10 }}><Button theme={theme} title="Edit product" onPress={() => router.push({ pathname: "/(app)/products/edit", params: { id: String(product.id) } })} /></View> : null}
        {can("products.delete") && product.status !== "archived" ? <Button theme={theme} danger title="Archive product" onPress={archive} /> : null}
      </> : null}

      {tab === "pricing" ? <Card theme={theme}>
        <Info label="Selling price" value={money(price)} />
        <Info label="Cost price" value={money(cost)} />
        <Info label="Gross margin" value={margin} />
        <Info label="Minimum margin" value={product.min_margin_value == null ? "—" : product.min_margin_type === "amount" ? money(product.min_margin_value) : `${product.min_margin_value}%`} />
        <Info label="Pricing mode" value={words(product.pricing_mode)} />
      </Card> : null}
      {tab === "pricing" ? (product.price_rules || []).map((r) => <Row key={r.id} icon={Layers}
        title={r.name || words(r.rule_type || "price_rule")} sub={r.min_quantity ? `From ${qty(r.min_quantity)}` : null}
        value={money(r.price ?? r.selling_price)} />) : null}

      {tab === "units" ? <Units product={product} base={base} onSaved={load} /> : null}

      {tab === "variants" ? listState || rows.map((v) => <Row key={v.id} icon={Layers}
        title={v.display_label || v.name || Object.values(v.attributes || {}).join(" / ") || `Variant ${v.id}`}
        sub={v.sku} meta={`${qty(v.current_stock)} ${symbol}`} value={money(v.selling_price ?? price)} />) : null}

      {tab === "inventory" ? <>
        {branchPicker}
        {can("inventory.stock.edit") ? fromVariants
          ? <Card theme={theme}><Info label="Stock is tracked per variant" value="Adjust on the web" /></Card>
          : branchId ? <AdjustStock key={branchId} product={product} branchId={branchId} onSaved={() => { load(); setVersion((v) => v + 1); }} />
          : <Card theme={theme}><Info label="Select a branch to adjust stock" value="" /></Card> : null}
        {listState || rows.map((m) => {
          const n = Number(m.quantity);
          return <Row key={m.id} icon={n < 0 ? ArrowUpRight : ArrowDownLeft} title={words(m.movement_type)}
            sub={[m.reason && words(m.reason), m.note].filter(Boolean).join(" · ")}
            meta={[when(m.created_at), m.branch?.name].filter(Boolean).join(" · ")}
            value={`${n > 0 ? "+" : ""}${qty(n)} ${m.unit?.unit?.symbol || symbol}`} />;
        })}
      </> : null}

      {tab === "activity" ? <>
        {rows.map((a) => <Row key={a.id} icon={Activity} title={a.description || `${words(a.action)} ${a.field || ""}`}
          sub={a.old_value != null || a.new_value != null ? `${a.old_value ?? "—"} → ${a.new_value ?? "—"}` : null}
          meta={`${a.user?.name || "System"} · ${when(a.created_at)}`} />)}
        {listLoading || listError || !rows.length ? listState
          : page < lastPage ? <Button theme={theme} secondary title="Load more" onPress={() => setPage((p) => p + 1)} /> : null}
      </> : null}
    </ScrollView>
  </SafeAreaView>;
}
