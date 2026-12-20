import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Camera, Minus, Plus, Search, ShoppingCart, Trash2, UserRound, X } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { useCart, linePrice } from "../../contexts/CartContext";
import { usePermissions } from "../../hooks/usePermissions";
import useDebounce from "../../hooks/useDebounce";
import apiService from "../../services/api";
import { useTheme } from "../../theme";
import { useT } from "../../i18n/useT";
import { Row, SearchPill } from "../common/Ui";
import BarcodeScanner from "../common/BarcodeScanner";

const rowsOf = (value, key) => { const v = key ? value?.[key] ?? value : value; return Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []; };
const money = (value) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value ?? 0))} Ks`;
const qty = (value) => Number(value ?? 0).toLocaleString("en-US", { maximumFractionDigits: 4 });
const num = (value) => { const n = Number(value); return Number.isFinite(n) ? n : 0; };
const uuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16); });

const variantLabel = (v, t) => v?.display_label || v?.name || Object.values(v?.attributes || {}).join(" / ") || t("pos.variantFallback", { id: v?.id, defaultValue: `Variant ${v?.id}` });

const locationOptions = (data, key, t) => rowsOf(data, key).filter((row) => row && typeof row === "object" && (row.id ?? row.branch_id) != null).map((row) => { const id = row.id ?? row.branch_id; const name = row.name ?? row.branch_name ?? row.label ?? row.branch?.name; return { ...row, id, name: typeof name === "string" && name.trim() ? name.trim() : t(key === "warehouses" ? "pos.warehouseFallback" : "pos.branchFallback", { id, defaultValue: `${key === "warehouses" ? "Warehouse" : "Branch"} ${id}` }) }; });
const branchOptions = (data, user, t) => { const rows = locationOptions(data, "branches", t); const staff = user?.staff; const ownId = staff?.branch_id ?? user?.branch?.id; const ownName = staff?.branch?.name ?? user?.branch?.name; if (ownId != null && !rows.some((row) => String(row.id) === String(ownId))) rows.unshift({ id: ownId, name: ownName || t("pos.myBranch", { defaultValue: "My branch" }) }); return rows; };

const DEFAULT_RULES = { customer_mode: "optional", allow_discount: true, max_discount_percent: null, allowed_payment_methods: ["cash", "card", "mobile_wallet", "bank_transfer"], allow_partial: false, allow_credit: false, allow_alternate_units: false };
const wfKey = (w) => String(w?.id ?? "standard");

function availableStock(product, variant) {
  if (product?.track_stock === false || product?.allow_negative_stock) return Infinity;
  if (product?.stock_mode === "from_variants") return Number(variant?.current_stock ?? 0);
  return Number(product?.available_stock ?? product?.stock_snapshot?.available_stock ?? product?.current_stock ?? 0);
}

function sellableUnits(product) {
  const units = (product?.units || []).filter((u) => u && u.is_sellable !== false);
  if (units.length) return units;
  return product?.base_unit ? [product.base_unit] : [];
}

function unitPriceOf(product, unit, variant) {
  return Number(variant?.selling_price ?? product?.bundle?.bundle_price ?? unit?.selling_price ?? product?.selling_price ?? product?.base_unit?.selling_price ?? 0);
}

const unitsFor = (product, rules) => sellableUnits(product).filter((u) => rules.allow_alternate_units || u.is_base);
const overrideAllowed = (product, can) => product?.pricing_mode === "price_range" || (product?.pricing_mode === "negotiable" && can("negotiate-price"));
const knownStock = (product, variant) => (product?.stock_mode === "from_variants" ? variant?.current_stock : product?.available_stock ?? product?.stock_snapshot?.available_stock) != null;

function Page({ children }) { const theme = useTheme(); return <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: theme.page, paddingHorizontal: 16, paddingTop: 10 }}>{children}</SafeAreaView>; }
function Card({ children, style }) { const theme = useTheme(); return <View style={[{ borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, padding: 13, marginBottom: 9 }, style]}>{children}</View>; }
function Field({ label, value, onChangeText, placeholder, keyboardType = "default", multiline = false }) { const theme = useTheme(); const { ff } = useT(); return <View style={{ marginBottom: 10 }}><Text style={{ color: theme.textSoft, fontFamily: ff.semibold, fontSize: 12, marginBottom: 5 }}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={theme.muted} keyboardType={keyboardType} multiline={multiline} style={{ minHeight: multiline ? 72 : 42, textAlignVertical: multiline ? "top" : "center", borderRadius: 11, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, paddingHorizontal: 11, paddingVertical: 8, color: theme.text, fontFamily: ff.regular }} /></View>; }
function Chips({ rows = [], value, onChange, labelOf = (item) => item?.name ?? "Unnamed", valueOf = (item) => String(item?.id ?? ""), theme, wrap = false }) {
  const { t, ff } = useT();
  const chipId = (item) => { try { const id = valueOf(item); return id == null || id === "" ? null : id; } catch { return null; } };
  const options = (Array.isArray(rows) ? rows : []).filter((item) => item && typeof item === "object" && chipId(item) != null);
  const content = options.map((item) => {
    try {
      const id = chipId(item);
      if (id == null) return null;
      const active = String(value ?? "") === String(id);
      const label = labelOf(item);
      const text = typeof label === "string" || typeof label === "number" ? String(label) : item.name || item.label || item.symbol || t("pos.unnamed", { defaultValue: "Unnamed" });
      return <Pressable key={String(id)} onPress={() => onChange?.(id)} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: active ? theme.primary : theme.border, backgroundColor: active ? theme.soft : theme.field, marginRight: 6, marginBottom: 6 }}><Text style={{ color: theme.text, fontFamily: ff.medium, fontSize: 11 }}>{text}</Text></Pressable>;
    } catch (e) {
      console.log("Chips crash", e.message, JSON.stringify(item)?.slice(0, 300));
      return null;
    }
  });
  return wrap ? <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>{content}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 9 }}>{content}</ScrollView>;
}
function Sheet({ visible, title, close, children, tall }) { const theme = useTheme(); const { t, ff } = useT(); return <Modal visible={visible} transparent animationType="slide" onRequestClose={close}><View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.62)" }}><View style={{ maxHeight: tall ? "96%" : "94%", padding: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}><View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}><Text style={{ color: theme.text, fontFamily: ff.bold, fontSize: 18, flex: 1 }}>{title}</Text><Pressable accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={close} style={{ width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}><X size={17} color={theme.muted} /></Pressable></View><ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView></View></View></Modal>; }
function SearchField({ value, onChangeText, placeholder }) { const theme = useTheme(); const { t, ff } = useT(); return <View style={{ minHeight: 43, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, paddingHorizontal: 11, marginBottom: 12 }}><Search size={17} color={theme.muted} /><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder ?? t("common.search", { defaultValue: "Search" })} placeholderTextColor={theme.muted} style={{ flex: 1, color: theme.text, fontFamily: ff.regular }} /></View>; }

function QtyInput({ quantity, onCommit, style }) {
  const [text, setText] = useState(String(quantity));
  useEffect(() => { setText(String(quantity)); }, [quantity]);
  return <TextInput value={text} keyboardType="decimal-pad" style={style}
    onChangeText={(next) => {
      if (!/^\d*\.?\d*$/.test(next)) return;
      setText(next);
      if (Number(next) > 0) onCommit(next);
    }}
    onBlur={() => setText(String(quantity))} />;
}

export function PosScreen() {
  const theme = useTheme();
  const { t, ff } = useT();
  const { token, user, role } = useAuth();
  const { can } = usePermissions();
  const cart = useCart();

  // Staff and branch heads sell from their assigned branch only, like the web POS.
  const fixedBranchId = role === "branch_head" ? user?.branch?.id : user?.staff?.branch_id;
  const isFixedBranch = Number(fixedBranchId) > 0;
  const ownBranchId = isFixedBranch ? fixedBranchId : (user?.staff?.branch_id ?? user?.branch?.id ?? "");

  const [products, setProducts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [branchError, setBranchError] = useState("");
  const [branchId, setBranchId] = useState(String(ownBranchId));
  const [workflows, setWorkflows] = useState([]);
  const [workflowId, setWorkflowId] = useState("");
  const [accounts, setAccounts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const debouncedSearch = useDebounce(customerSearch, 300);

  const [search, setSearch] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const debouncedProductSearch = useDebounce(search, 300);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [picker, setPicker] = useState(null); // { product, units, variants, unitId, variantId }
  const [pickerBusy, setPickerBusy] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customer, setCustomer] = useState(null);
  const [discount, setDiscount] = useState("");
  const [payments, setPayments] = useState([{ method: "cash", amount: "" }]);
  const [payLater, setPayLater] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const attempt = useRef({});

  const rules = useMemo(() => ({ ...DEFAULT_RULES, ...(workflows.find((w) => wfKey(w) === String(workflowId))?.rules ?? workflows.find((w) => w.is_default)?.rules ?? {}) }), [workflows, workflowId]);
  const workflow = workflows.find((w) => wfKey(w) === String(workflowId)) ?? workflows.find((w) => w.is_default) ?? workflows[0] ?? { id: null, name: "Standard", rules: DEFAULT_RULES };

  const loadBranches = useCallback(async () => {
    if (isFixedBranch) {
      // The assigned branch comes from the session; no API call needed.
      setBranchError("");
      return [{ id: fixedBranchId, name: user?.staff?.branch?.name ?? user?.branch?.name ?? t("pos.branchFallback", { id: fixedBranchId, defaultValue: `Branch ${fixedBranchId}` }) }];
    }
    try {
      const raw = await apiService.getBranches(token);
      const list = branchOptions(raw, user, t);
      setBranchError("");
      return list;
    } catch (e) {
      setBranchError(e.message || t("pos.branchesLoadError", { defaultValue: "Couldn't load branches." }));
      return [];
    }
  }, [token, user, isFixedBranch, fixedBranchId, t]);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true); else setLoading(true);
    setError("");
    // Branches load independently so a product failure can't hide the picker.
    const b = await loadBranches();
    setBranches(b);
    // Resolve the effective branch locally so the first product fetch is already scoped.
    const resolved = (branchId && b.some((row) => String(row.id) === String(branchId))) ? String(branchId)
      : (ownBranchId && b.some((row) => String(row.id) === String(ownBranchId))) ? String(ownBranchId)
      : String(b[0]?.id ?? ownBranchId ?? "");
    setBranchId(resolved);
    try {
      const p = await apiService.getProducts(token, { status: "active", include_units: 1, per_page: 100, branch_id: resolved || undefined, search: debouncedProductSearch.trim() || undefined });
      setProducts(rowsOf(p, "products"));
    } catch (e) {
      setError(e.message || t("pos.productsLoadError", { defaultValue: "Couldn't load products." }));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, branchId, debouncedProductSearch, loadBranches, user, ownBranchId, t]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useFocusEffect(useCallback(() => {
    if (!branchId) return;
    let mounted = true;
    apiService.getPosWorkflows(token, branchId).then((rows) => {
      if (!mounted) return;
      const list = rowsOf(rows);
      setWorkflows(list);
      setWorkflowId((current) => {
        if (current && list.some((w) => wfKey(w) === current)) return current;
        return wfKey(list.find((w) => w.is_default) ?? list[0]);
      });
    }).catch(() => { if (mounted) setWorkflows([]); });
    return () => { mounted = false; };
  }, [token, branchId]));

  useEffect(() => {
    apiService.getBankAccounts(token).then((response) => setAccounts(rowsOf(response).filter((a) => a.is_active !== false))).catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!checkoutOpen || rules.customer_mode === "hidden") { setCustomers([]); return; }
    let mounted = true;
    apiService.getCustomers(token, { search: debouncedSearch.trim() || undefined, per_page: 50 }).then((response) => { if (mounted) setCustomers(rowsOf(response, "customers")); }).catch(() => { if (mounted) setCustomers([]); });
    return () => { mounted = false; };
  }, [token, checkoutOpen, rules.customer_mode, debouncedSearch]);

  const openPicker = async (product) => {
    const units = unitsFor(product, rules);
    if (!units.length) { setError(t("pos.noSellableUnit", { name: product.name, defaultValue: `${product.name} has no sellable unit.` })); return; }
    const state = { product, units, variants: [], unitId: String(units.find((u) => u.is_base)?.id ?? units[0].id), variantId: "" };
    if (product.stock_mode === "from_variants") {
      setPickerBusy(true);
      try {
        state.variants = rowsOf(await apiService.getVariants(token, product.id, branchId || undefined)).filter((v) => (v.status ?? "active") === "active");
        state.variantId = String(state.variants[0]?.id ?? "");
      } catch (e) {
        setPickerBusy(false);
        setError(e.message || t("pos.variantsLoadError", { defaultValue: "Variants could not be loaded." }));
        return;
      }
      setPickerBusy(false);
    }
    setPicker(state);
  };

  const handleScan = async (barcode) => {
    setScannerOpen(false);
    if (!branchId) { setError(t("pos.chooseBranchScan", { defaultValue: "Choose a branch before scanning a product." })); return; }
    setError("");
    try {
      const data = await apiService.lookupBarcode(token, barcode, branchId || undefined);
      if (!data?.found || !data.product) { setError(t("pos.noBarcodeMatch", { code: barcode, defaultValue: `No product matches barcode ${barcode}.` })); return; }
      const product = data.product;
      if (data.variant_id && product.stock_mode === "from_variants") {
        const variants = rowsOf(await apiService.getVariants(token, product.id, branchId || undefined));
        const variant = variants.find((v) => String(v.id) === String(data.variant_id));
        const units = sellableUnits(product);
        const unit = units.find((u) => u.is_base) ?? units[0];
        if (variant && unit) { cart.add(product, unit, variant); return; }
      }
      openPicker(product);
    } catch (e) {
      setError(e.message || t("pos.barcodeLookupError", { defaultValue: "Couldn't look up that barcode." }));
    }
  };

  const confirmPicker = () => {
    if (!picker) return;
    const unit = picker.units.find((u) => String(u.id) === picker.unitId) ?? picker.units[0];
    const variant = picker.variants.find((v) => String(v.id) === picker.variantId) ?? null;
    if (picker.product.stock_mode === "from_variants" && picker.variants.length && !variant) {
      setError(t("pos.chooseVariant", { defaultValue: "Choose a variant before adding this product." }));
      return;
    }
    cart.add(picker.product, unit, variant);
    setPicker(null);
    setError("");
  };

  const payOptions = useMemo(() => {
    const branchAccounts = accounts.filter((a) => !a.branch_id || !branchId || String(a.branch_id) === String(branchId));
    const options = [
      { id: "cash", value: "cash", label: t("pos.method.cash", { defaultValue: "Cash" }), method: "cash", account: null },
      ...branchAccounts.map((a) => ({ id: `a:${a.id}`, value: `a:${a.id}`, label: `${a.bank_name || t("pos.method.account", { defaultValue: "Account" })} · ${a.number_masked || a.account_name || ""}`.trim(), method: a.account_type === "mobile_wallet" ? "mobile_wallet" : "bank_transfer", account: a })),
      ...(branchAccounts.length ? [] : [
        { id: "bank_transfer", value: "bank_transfer", label: t("pos.method.bank_transfer", { defaultValue: "Bank transfer" }), method: "bank_transfer", account: null },
        { id: "mobile_wallet", value: "mobile_wallet", label: t("pos.method.mobile_wallet", { defaultValue: "Mobile wallet" }), method: "mobile_wallet", account: null },
      ]),
      { id: "card", value: "card", label: t("pos.method.card", { defaultValue: "Card" }), method: "card", account: null },
    ];
    return options.filter((o) => rules.allowed_payment_methods.includes(o.method));
  }, [accounts, branchId, rules.allowed_payment_methods, t]);

  const openCheckout = () => {
    setCheckoutError("");
    setCustomer(null);
    setCustomerSearch("");
    setDiscount("");
    setPayLater(false);
    setPayments([{ method: payOptions[0]?.value ?? "cash", amount: "" }]);
    setCheckoutOpen(true);
  };

  const [quotes, setQuotes] = useState({});
  const pricing = cart.lines.map((line) => {
    const quantity = cart.lines.filter((l) => l.product.id === line.product.id && l.unit.id === line.unit.id).reduce((sum, l) => sum + num(l.quantity), 0);
    const requested = overrideAllowed(line.product, can) && line.requestedPrice !== "" && line.requestedPrice != null ? num(line.requestedPrice) : null;
    return { line, quantity, requested, sig: [branchId, line.key, line.product.id, line.unit.id, line.variant?.id, quantity, requested].join("|") };
  });
  const pricingKey = pricing.map((p) => p.sig).join(";");
  useEffect(() => {
    if (!branchId) return;
    const timer = setTimeout(() => {
      pricing.forEach(({ line, quantity, requested, sig }) => {
        if (quotes[sig]?.price != null || (line.product.pricing_mode === "negotiable" && requested == null)) return;
        apiService.quotePrice(token, { product_id: line.product.id, unit_id: line.unit.id, variant_id: line.variant?.id ?? null, quantity, requested_price: requested, branch_id: Number(branchId) })
          .then((q) => setQuotes((all) => ({ ...all, [sig]: { price: Number(q.price) } })))
          .catch((e) => setQuotes((all) => ({ ...all, [sig]: { error: e.message || t("pos.priceError", { defaultValue: "Couldn't price this item." }) } })));
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [pricingKey, checkoutOpen, token, t]);
  const priceOf = (line) => quotes[pricing.find((p) => p.line.key === line.key)?.sig]?.price ?? linePrice(line);
  const subtotal = cart.lines.reduce((sum, line) => sum + priceOf(line) * num(line.quantity), 0);
  const unpriced = pricing.find((p) => quotes[p.sig]?.price == null);
  const short = pricing.find(({ line }) => knownStock(line.product, line.variant) && cart.lines
    .filter((l) => l.product.id === line.product.id && l.variant?.id === line.variant?.id)
    .reduce((sum, l) => sum + num(l.quantity) * Number(l.unit.conversion_factor ?? 1), 0) > availableStock(line.product, line.variant));

  const discountValue = rules.allow_discount ? Math.max(0, num(discount)) : 0;
  const total = Math.max(0, Math.round((subtotal - discountValue) * 100) / 100);
  const isSinglePayment = payments.length === 1;
  const effAmount = (p) => (isSinglePayment && p.amount === "" && !payLater ? total : num(p.amount));
  const paid = Math.round(payments.reduce((sum, p) => sum + effAmount(p), 0) * 100) / 100;
  const cashPaid = Math.round(payments.filter((p) => p.method === "cash").reduce((sum, p) => sum + effAmount(p), 0) * 100) / 100;
  const remaining = Math.max(0, Math.round((total - paid) * 100) / 100);
  const change = Math.max(0, Math.round((paid - total) * 100) / 100);
  const canCredit = Boolean(customer) && (rules.allow_credit || rules.allow_partial);
  const shortfallOk = remaining > 0 && canCredit && (paid > 0 ? (rules.allow_partial || rules.allow_credit) : rules.allow_credit);
  const customerOk = rules.customer_mode !== "required" || Boolean(customer);
  const paymentsValid = total > 0 && (remaining === 0 || shortfallOk || payLater) && change <= cashPaid && (payLater || payments.every((p) => effAmount(p) > 0));
  const blockReason = !cart.lines.length ? t("pos.block.empty", { defaultValue: "Add a product to start a sale." })
    : !branchId ? t("pos.block.branch", { defaultValue: "Choose a branch before completing a sale." })
    : unpriced ? quotes[unpriced.sig]?.error ?? (unpriced.line.product.pricing_mode === "negotiable" && unpriced.requested == null ? t("pos.block.agreedPrice", { name: unpriced.line.product.name, defaultValue: `Enter the agreed price for ${unpriced.line.product.name}.` }) : t("pos.block.waitingPrices", { defaultValue: "Waiting for item prices." }))
    : short ? t("pos.block.noStock", { name: short.line.product.name, defaultValue: `Not enough stock for ${short.line.product.name}.` })
    : cart.lines.some((l) => !rules.allow_alternate_units && !l.unit.is_base) ? t("pos.block.baseUnits", { defaultValue: "This sales flow only sells base units. Change the unit." })
    : discountValue > subtotal ? t("pos.block.discountOver", { defaultValue: "Discount is more than the subtotal." })
    : rules.max_discount_percent != null && discountValue * 100 > subtotal * Number(rules.max_discount_percent) ? t("pos.block.discountLimit", { percent: Number(rules.max_discount_percent), defaultValue: `Discount is limited to ${Number(rules.max_discount_percent)}%.` })
    : payLater && !customer ? t("pos.block.payLaterCustomer", { defaultValue: "Select a customer to charge the balance to their account." })
    : !customerOk ? t("pos.block.customerRequired", { defaultValue: "This sales flow requires a customer." })
    : remaining > 0 && !shortfallOk && !payLater ? t("pos.block.paymentShort", { amount: money(remaining), defaultValue: `Payment is short by ${money(remaining)}.` })
    : change > cashPaid ? t("pos.block.changeCash", { defaultValue: "Change can only be given from cash." })
    : !paymentsValid ? t("pos.block.paymentAmount", { defaultValue: "Enter an amount for each payment." })
    : null;

  const updatePayment = (index, patch) => setPayments((rows) => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const addPayment = () => {
    const used = new Set(payments.map((p) => p.method));
    const next = payOptions.find((o) => !used.has(o.value));
    if (next) setPayments((rows) => [...rows, { method: next.value, amount: "" }]);
  };
  const removePayment = (index) => setPayments((rows) => { const next = rows.filter((_, i) => i !== index); return next.length ? next : rows; });

  const completeSale = async () => {
    if (blockReason || submitting) { if (blockReason) setCheckoutError(blockReason); return; }
    setSubmitting(true);
    setCheckoutError("");
    const payload = {
      branch_id: Number(branchId) || undefined,
      workflow_id: workflow?.id ?? null,
      customer_id: customer?.id ?? null,
      discount_amount: discountValue || 0,
      items: cart.lines.map((line) => ({
        product_id: line.product.id,
        unit_id: line.unit.id,
        variant_id: line.variant?.id ?? null,
        quantity: line.quantity,
        requested_price: line.requestedPrice === "" || line.requestedPrice == null ? null : num(line.requestedPrice),
      })),
      payments: payLater ? [] : payments.map((p) => {
        const option = payOptions.find((o) => o.value === p.method) ?? payOptions[0];
        return { method: option?.method ?? "cash", bank_account_id: option?.account?.id ?? null, amount: Math.round(effAmount(p) * 100) / 100 };
      }).filter((p) => p.amount > 0),
    };
    const body = JSON.stringify(payload);
    if (attempt.current.body !== body) attempt.current = { body, key: uuid() };
    payload.idempotency_key = attempt.current.key;
    try {
      const sale = await apiService.completeSale(token, payload);
      attempt.current = {};
      cart.clear();
      setCheckoutOpen(false);
      const receipt = sale?.receipt?.receipt_number ?? t("pos.saleFallback", { id: sale?.id ?? "", defaultValue: `Sale #${sale?.id ?? ""}` });
      const changeSuffix = change > 0 ? t("pos.changeSuffix", { amount: money(change), defaultValue: ` · Change ${money(change)}` }) : "";
      Alert.alert(
        t("pos.saleComplete", { defaultValue: "Sale complete" }),
        t("pos.saleCompleteMsg", { receipt, total: money(sale?.total_amount ?? total), change: changeSuffix, defaultValue: `${receipt} · Total ${money(sale?.total_amount ?? total)}${changeSuffix}` })
      );
    } catch (e) {
      const first = e.errors ? Object.values(e.errors).flat()[0] : null;
      setCheckoutError(first || e.message || t("pos.saleFailed", { defaultValue: "The sale could not be completed." }));
    } finally {
      setSubmitting(false);
    }
  };

  const pickerUnit = picker?.units.find((u) => String(u.id) === picker.unitId);
  const pickerVariant = picker?.variants.find((v) => String(v.id) === picker.variantId) ?? null;
  const unitName = (u) => `${u.unit?.name || u.unit?.symbol || t("pos.unit", { defaultValue: "Unit" })}${u.is_base ? "" : ` · ×${qty(u.conversion_factor)}`}`;

  return <Page>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
      <View style={{ flex: 1 }}><Text style={{ color: theme.text, fontFamily: ff.extraBold, fontSize: 22 }}>{t("pos.title", { defaultValue: "Point of sale" })}</Text>{workflow?.name ? <Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 12, marginTop: 2 }}>{workflow.name}</Text> : null}</View>
      {cart.lines.length ? <Pressable onPress={() => cart.clear()} style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: theme.border }}><Text style={{ color: theme.coral, fontFamily: ff.semibold, fontSize: 12 }}>{t("pos.clear", { defaultValue: "Clear" })}</Text></Pressable> : null}
    </View>

    {isFixedBranch ? <Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 12, marginBottom: 10 }}>{t("pos.sellingFrom", { branch: branches[0]?.name ?? user?.staff?.branch?.name ?? user?.branch?.name ?? t("pos.assignedBranch", { defaultValue: "Assigned branch" }), defaultValue: `Selling from: ${branches[0]?.name ?? user?.staff?.branch?.name ?? user?.branch?.name ?? "Assigned branch"}` })}</Text> : null}
    {!isFixedBranch && branchError ? <Text style={{ color: theme.coral, fontFamily: ff.regular, fontSize: 12, marginBottom: 10 }}>{branchError}</Text> : null}
    {!isFixedBranch && branches.length > 1 ? <View style={{ marginBottom: 10 }}><Chips rows={branches} value={branchId} onChange={(id) => { if (String(id) !== String(branchId)) cart.clear(); setBranchId(String(id)); }} labelOf={(b) => b.name} theme={theme} /></View> : null}
    {workflows.length > 1 ? <View style={{ marginBottom: 10 }}><Chips rows={workflows} value={workflowId} onChange={setWorkflowId} labelOf={(w) => w.name} valueOf={(w) => String(w.id ?? "standard")} theme={theme} /></View> : null}

    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}><SearchPill value={search} onChangeText={setSearch} placeholder={t("pos.searchProducts", { defaultValue: "Search products or SKU" })} /></View>
      <Pressable accessibilityRole="button" accessibilityLabel={t("pos.scanBarcode", { defaultValue: "Scan barcode" })} onPress={() => setScannerOpen(true)} style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: theme.primary, alignItems: "center", justifyContent: "center" }}>
        <Camera size={20} color={theme.onPrimary} />
      </Pressable>
    </View>
    {!!error && <Card style={{ backgroundColor: `${theme.coral}12`, borderColor: `${theme.coral}55`, padding: 11, marginBottom: 10 }}><Text style={{ color: theme.coral, fontFamily: ff.medium, fontSize: 12 }}>{error}</Text></Card>}

    {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} /> : <ScrollView contentContainerStyle={{ paddingBottom: 110 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />}>
      {products.length ? products.map((product) => {
        const units = sellableUnits(product);
        const price = units.length ? unitPriceOf(product, units.find((u) => u.is_base) ?? units[0], null) : 0;
        const stock = product.stock_mode === "from_variants" ? null : availableStock(product, null);
        return <Row key={product.id} image={product.image_url} initial={product.name} title={product.name}
          sub={money(price)} meta={product.sku || t("pos.noSku", { defaultValue: "No SKU" })} onPress={() => openPicker(product)}
          tag={stock === null ? t("pos.options", { defaultValue: "Options" }) : !Number.isFinite(stock) ? t("pos.available", { defaultValue: "Available" }) : stock <= 0 ? t("pos.out", { defaultValue: "Out" }) : t("pos.left", { count: qty(stock), defaultValue: `${qty(stock)} left` })}
          tone={stock !== null && stock <= 0 ? theme.coral : theme.primaryDark} />;
      }) : <Card><Text style={{ color: theme.muted, fontFamily: ff.regular, textAlign: "center", paddingVertical: 16 }}>{debouncedProductSearch ? t("pos.noMatch", { defaultValue: "No products match that search." }) : t("pos.empty", { defaultValue: "No products to sell yet." })}</Text></Card>}
    </ScrollView>}

    {cart.lines.length ? <View style={{ position: "absolute", left: 14, right: 14, bottom: 10, borderRadius: 17, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, paddingHorizontal: 14, paddingVertical: 11, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}><ShoppingCart size={18} color={theme.primaryDark} /></View>
      <View style={{ flex: 1 }}><Text style={{ color: theme.text, fontFamily: ff.bold, fontSize: 13 }}>{t("pos.items", { count: cart.lines.length })}</Text><Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 11, marginTop: 1 }}>{money(total)}</Text></View>
      <Pressable onPress={openCheckout} style={{ minHeight: 42, paddingHorizontal: 18, borderRadius: 13, backgroundColor: theme.primaryDark, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontFamily: ff.bold, fontSize: 13 }}>{t("pos.charge", { defaultValue: "Charge" })}</Text></Pressable>
    </View> : null}

    <Sheet visible={Boolean(picker)} title={picker?.product?.name || t("pos.chooseOptions", { defaultValue: "Choose options" })} close={() => setPicker(null)}>
      {pickerBusy ? <ActivityIndicator color={theme.primary} style={{ marginVertical: 20 }} /> : picker ? <View>
        {picker.variants.length ? <View style={{ marginBottom: 10 }}><Text style={{ color: theme.textSoft, fontFamily: ff.semibold, fontSize: 12, marginBottom: 6 }}>{t("pos.variant", { defaultValue: "Variant" })}</Text><Chips rows={picker.variants} value={picker.variantId} onChange={(v) => setPicker((p) => ({ ...p, variantId: v }))} labelOf={(v) => variantLabel(v, t)} theme={theme} /></View> : null}
        {picker.units.length > 1 ? <View style={{ marginBottom: 10 }}><Text style={{ color: theme.textSoft, fontFamily: ff.semibold, fontSize: 12, marginBottom: 6 }}>{t("pos.unit", { defaultValue: "Unit" })}</Text><Chips rows={picker.units} value={picker.unitId} onChange={(u) => setPicker((p) => ({ ...p, unitId: u }))} labelOf={unitName} theme={theme} /></View> : null}
        {pickerUnit ? <Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 12, marginBottom: 12 }}>{pickerVariant ? `${variantLabel(pickerVariant, t)} · ` : ""}{money(unitPriceOf(picker.product, pickerUnit, pickerVariant))} {t("pos.each", { defaultValue: "each" })}{Number.isFinite(availableStock(picker.product, pickerVariant)) ? ` · ${t("pos.availableCount", { count: qty(availableStock(picker.product, pickerVariant)), defaultValue: `${qty(availableStock(picker.product, pickerVariant))} available` })}` : ""}</Text> : null}
        <Pressable onPress={confirmPicker} style={{ minHeight: 46, borderRadius: 13, backgroundColor: theme.primaryDark, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontFamily: ff.bold }}>{t("pos.addToSale", { defaultValue: "Add to sale" })}</Text></Pressable>
      </View> : null}
    </Sheet>

    <Sheet visible={checkoutOpen} tall title={t("pos.checkoutTitle", { count: cart.lines.length })} close={() => setCheckoutOpen(false)}>
      {cart.lines.map((line) => <Card key={line.key} style={{ padding: 11 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}><Text style={{ color: theme.text, fontFamily: ff.semibold, fontSize: 13 }} numberOfLines={1}>{line.product.name}</Text><Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 11, marginTop: 2 }}>{line.variant ? `${variantLabel(line.variant, t)} · ` : ""}{line.unit?.unit?.name || line.unit?.unit?.symbol || t("pos.unit", { defaultValue: "Unit" })} · {money(priceOf(line))}</Text></View>
          <Pressable accessibilityLabel={t("pos.removeItem", { name: line.product.name, defaultValue: `Remove ${line.product.name}` })} onPress={() => cart.setQuantity(line.key, 0)} style={{ width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: `${theme.coral}55`, alignItems: "center", justifyContent: "center" }}><Trash2 size={14} color={theme.coral} /></Pressable>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 9 }}>
          <Pressable onPress={() => cart.setQuantity(line.key, line.quantity - 1)} style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}><Minus size={15} color={theme.text} /></Pressable>
          <QtyInput quantity={line.quantity} onCommit={(v) => cart.setQuantity(line.key, v)} style={{ flex: 1, minHeight: 38, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, textAlign: "center", color: theme.text, fontFamily: ff.semibold }} />
          <Pressable onPress={() => cart.setQuantity(line.key, line.quantity + 1)} style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}><Plus size={15} color={theme.text} /></Pressable>
          <Text style={{ color: theme.text, fontFamily: ff.bold, fontSize: 13, minWidth: 74, textAlign: "right" }}>{money(priceOf(line) * num(line.quantity))}</Text>
        </View>
        {unitsFor(line.product, rules).length > 1 ? <View style={{ marginTop: 8 }}><Chips rows={unitsFor(line.product, rules)} value={line.unit?.id} onChange={(u) => cart.setUnit(line.key, sellableUnits(line.product).find((x) => String(x.id) === String(u)))} labelOf={unitName} theme={theme} /></View> : null}
        {overrideAllowed(line.product, can) ? <Field label={line.product.pricing_mode === "negotiable" ? t("pos.agreedPrice", { defaultValue: "Agreed unit price" }) : t("pos.salePrice", { defaultValue: "Sale unit price" })} value={line.requestedPrice ?? ""} onChangeText={(v) => cart.setRequestedPrice(line.key, v)} keyboardType="decimal-pad" placeholder={String(priceOf(line))} /> : null}
      </Card>)}

      {rules.allow_discount ? <Card><Field label={t("pos.discountAmount", { defaultValue: "Discount amount" })} value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" placeholder="0" />{rules.max_discount_percent != null ? <Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 11, marginTop: -4, marginBottom: 8 }}>{t("pos.maxDiscount", { percent: rules.max_discount_percent, defaultValue: `Max ${rules.max_discount_percent}% in this sales flow.` })}</Text> : null}</Card> : null}

      {rules.customer_mode !== "hidden" ? <Card>
        <Text style={{ color: theme.textSoft, fontFamily: ff.semibold, fontSize: 12, marginBottom: 7 }}>{customer ? t("pos.customer", { defaultValue: "Customer" }) : t("pos.customerOptional", { defaultValue: "Customer (optional)" })}</Text>
        {customer ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}><UserRound size={16} color={theme.primaryDark} /><Text style={{ color: theme.text, fontFamily: ff.semibold, flex: 1 }}>{customer.name}</Text><Pressable onPress={() => { setCustomer(null); setPayLater(false); }}><X size={16} color={theme.muted} /></Pressable></View> : <View>
          <SearchField value={customerSearch} onChangeText={setCustomerSearch} placeholder={t("pos.searchCustomers", { defaultValue: "Search customers" })} />
          {customers.slice(0, 8).map((c) => <Pressable key={c.id} onPress={() => setCustomer(c)} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.border }}><Text style={{ color: theme.text, fontFamily: ff.medium, fontSize: 13 }}>{c.name}</Text><Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 11 }}>{[c.phone, c.email].filter(Boolean).join(" · ")}</Text></Pressable>)}
        </View>}
      </Card> : null}

      {rules.allow_credit && customer ? <Card style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}><Text style={{ color: theme.text, fontFamily: ff.semibold, fontSize: 13 }}>{t("pos.payLater", { defaultValue: "Pay later" })}</Text><Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 11, marginTop: 2 }}>{t("pos.payLaterDesc", { defaultValue: "Leave a balance on the customer's account." })}</Text></View>
        <Pressable onPress={() => { if (customer || !payLater) setPayLater((v) => !v); }} style={{ width: 46, height: 27, borderRadius: 14, backgroundColor: payLater ? theme.primary : theme.border, justifyContent: "center", paddingHorizontal: 3 }}><View style={{ width: 21, height: 21, borderRadius: 11, backgroundColor: "#fff", alignSelf: payLater ? "flex-end" : "flex-start" }} /></Pressable>
      </Card> : null}

      {!payLater ? <Card>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}><Text style={{ color: theme.text, fontFamily: ff.bold, fontSize: 14 }}>{t("pos.payments", { defaultValue: "Payments" })}</Text>{payments.length < payOptions.length ? <Pressable onPress={addPayment}><Text style={{ color: theme.primaryDark, fontFamily: ff.semibold, fontSize: 12 }}>+ {t("pos.addPayment", { defaultValue: "Add payment" })}</Text></Pressable> : null}</View>
        {payments.map((p, index) => <View key={index} style={{ borderTopWidth: index ? 1 : 0, borderTopColor: theme.border, paddingTop: index ? 9 : 0, marginBottom: 9 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flex: 1 }}><Chips rows={payOptions} value={p.method} onChange={(method) => updatePayment(index, { method, ...(payments.length === 1 && method !== "cash" ? { amount: "" } : {}) })} labelOf={(o) => o.label} valueOf={(o) => o.value} theme={theme} wrap /></View>
            {payments.length > 1 ? <Pressable onPress={() => removePayment(index)} style={{ width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: `${theme.coral}55`, alignItems: "center", justifyContent: "center" }}><X size={14} color={theme.coral} /></Pressable> : null}
          </View>
          <TextInput value={p.amount} onChangeText={(v) => updatePayment(index, { amount: v })} placeholder={payments.length === 1 ? t("pos.exactAmount", { amount: money(total), defaultValue: `Exact ${money(total)}` }) : t("pos.amount", { defaultValue: "Amount" })} placeholderTextColor={theme.muted} keyboardType="decimal-pad" style={{ minHeight: 40, borderRadius: 11, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, paddingHorizontal: 11, color: theme.text, fontFamily: ff.medium }} />
        </View>)}
      </Card> : null}

      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}><Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 13 }}>{t("common.subtotal", { defaultValue: "Subtotal" })}</Text><Text style={{ color: theme.text, fontFamily: ff.semibold, fontSize: 13 }}>{money(subtotal)}</Text></View>
        {discountValue > 0 ? <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}><Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 13 }}>{t("common.discount", { defaultValue: "Discount" })}</Text><Text style={{ color: theme.coral, fontFamily: ff.semibold, fontSize: 13 }}>− {money(discountValue)}</Text></View> : null}
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderTopWidth: 1, borderTopColor: theme.border, marginTop: 4 }}><Text style={{ color: theme.text, fontFamily: ff.bold, fontSize: 15 }}>{t("common.total", { defaultValue: "Total" })}</Text><Text style={{ color: theme.primaryDark, fontFamily: ff.extraBold, fontSize: 17 }}>{money(total)}</Text></View>
        {!payLater ? <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}><Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 13 }}>{t("pos.paid", { defaultValue: "Paid" })}</Text><Text style={{ color: theme.text, fontFamily: ff.semibold, fontSize: 13 }}>{money(paid)}</Text></View>
          {remaining > 0 ? <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}><Text style={{ color: theme.coral, fontFamily: ff.medium, fontSize: 13 }}>{t("pos.due", { defaultValue: "Due" })}</Text><Text style={{ color: theme.coral, fontFamily: ff.bold, fontSize: 13 }}>{money(remaining)}</Text></View> : null}
          {change > 0 ? <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}><Text style={{ color: theme.primaryDark, fontFamily: ff.medium, fontSize: 13 }}>{t("pos.change", { defaultValue: "Change" })}</Text><Text style={{ color: theme.primaryDark, fontFamily: ff.bold, fontSize: 15 }}>{money(change)}</Text></View> : null}
        </> : <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}><Text style={{ color: theme.coral, fontFamily: ff.medium, fontSize: 13 }}>{t("pos.dueAccount", { defaultValue: "Due (customer account)" })}</Text><Text style={{ color: theme.coral, fontFamily: ff.bold, fontSize: 13 }}>{money(total)}</Text></View>}
      </Card>

      {!!checkoutError && <Text accessibilityRole="alert" style={{ color: theme.coral, fontFamily: ff.medium, fontSize: 12, marginBottom: 8 }}>{checkoutError}</Text>}
      <Pressable disabled={submitting || Boolean(blockReason)} onPress={completeSale} style={{ minHeight: 50, borderRadius: 14, backgroundColor: theme.primaryDark, alignItems: "center", justifyContent: "center", opacity: submitting || blockReason ? 0.55 : 1, marginBottom: 8 }}><Text style={{ color: "#fff", fontFamily: ff.bold, fontSize: 15 }}>{submitting ? t("pos.completing", { defaultValue: "Completing…" }) : payLater ? t("pos.chargeToAccount", { amount: money(total), defaultValue: `Charge ${money(total)} to account` }) : t("pos.completeSale", { amount: money(total), defaultValue: `Complete sale · ${money(total)}` })}</Text></Pressable>
      {blockReason && !checkoutError ? <Text style={{ color: theme.muted, fontFamily: ff.regular, fontSize: 11, textAlign: "center", marginBottom: 6 }}>{blockReason}</Text> : null}
    </Sheet>
    <BarcodeScanner visible={scannerOpen} onClose={() => setScannerOpen(false)} onScan={handleScan} />
  </Page>;
}
