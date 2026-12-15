import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BookOpen, Mail, MapPin, Phone, Plus, Search, Trash2, Wallet, X } from "lucide-react-native";
import { useAuth } from "../../../src/contexts/AuthContext";
import { usePermissions } from "../../../src/hooks/usePermissions";
import apiService from "../../../src/services/api";
import { fontFamily, useTheme } from "../../../src/theme";

const rowsOf = (value) => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : Array.isArray(value?.branches) ? value.branches : [];
const money = (value) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value || 0)) + " Ks";
const initialForm = () => ({ name: "", email: "", phone: "", address: "", status: "active" });
const methods = ["cash", "card", "mobile_wallet", "bank_transfer"];
const methodText = { cash: "Cash", card: "Card", mobile_wallet: "Mobile wallet", bank_transfer: "Bank transfer" };

function Field({ theme, label, multiline, ...props }) {
  return <View style={{ gap: 6 }}>
    {label ? <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12 }}>{label}</Text> : null}
    <TextInput placeholderTextColor={theme.muted} multiline={multiline} textAlignVertical={multiline ? "top" : "center"} {...props}
      style={[{ minHeight: multiline ? 76 : 46, borderRadius: 13, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, color: theme.text, paddingHorizontal: 12, paddingVertical: multiline ? 10 : 0, fontFamily: fontFamily.regular, fontSize: 14 }, props.style]} />
  </View>;
}

function Chip({ theme, active, label, onPress, disabled }) {
  return <Pressable disabled={disabled} onPress={onPress} style={{ minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: active ? theme.primary : theme.border, backgroundColor: active ? theme.soft : theme.surface, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.5 : 1 }}>
    <Text style={{ color: active ? theme.primaryDark : theme.textSoft, fontFamily: active ? fontFamily.bold : fontFamily.medium, fontSize: 12 }}>{label}</Text>
  </Pressable>;
}

export default function CustomersScreen() {
  const theme = useTheme();
  const { token, user } = useAuth();
  const { can } = usePermissions();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [onlyOwing, setOnlyOwing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [ledger, setLedger] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [payFor, setPayFor] = useState(null);
  const [pay, setPay] = useState({ amount: "", method: "cash", accountId: "", branchId: "", note: "" });
  const [payError, setPayError] = useState("");
  const [paying, setPaying] = useState(false);
  const [branches, setBranches] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const assignedBranch = user?.staff?.branch_id ?? user?.staff?.branch?.id ?? user?.branch?.id ?? null;
  const owner = user?.role === "shop_owner" || user?.role === "superadmin";
  const branchAccounts = useMemo(() => accounts.filter((account) => account.is_active !== false && (!account.branch_id || !pay.branchId || String(account.branch_id) === String(pay.branchId))), [accounts, pay.branchId]);
  const outstanding = Math.max(0, Number(payFor?.balance || 0));
  const amount = Number(pay.amount) || 0;
  const payInvalid = amount <= 0 || amount > outstanding || !pay.branchId;

  const loadCustomers = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const response = await apiService.getCustomers(token, { search: search.trim(), has_balance: onlyOwing ? 1 : "", per_page: 100 });
      setCustomers(rowsOf(response));
    } catch (cause) { setError(cause.message || "Could not load customers."); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token, search, onlyOwing]);

  useEffect(() => {
    const timer = setTimeout(() => loadCustomers(), search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [loadCustomers, search]);

  useEffect(() => {
    if (!token) return;
    apiService.getBankAccounts(token).then((response) => setAccounts(rowsOf(response))).catch(() => {});
    if (assignedBranch) {
      setBranches([{ id: assignedBranch, name: user?.staff?.branch?.name ?? user?.branch?.name ?? "Assigned branch" }]);
    } else if (owner) {
      apiService.getBranches(token).then((response) => setBranches(rowsOf(response).filter((branch) => branch.is_active !== false))).catch(() => {});
    }
  }, [token, assignedBranch, owner, user]);

  const openCreate = () => { setEditing(null); setForm(initialForm()); setFormError(""); setFormOpen(true); };
  const openEdit = (customer) => {
    setEditing(customer);
    setForm({ name: customer.name || "", email: customer.email || "", phone: customer.phone || "", address: customer.address || "", status: customer.status || "active" });
    setFormError(""); setFormOpen(true);
  };
  const saveCustomer = async () => {
    if (!form.name.trim()) { setFormError("Enter the customer's name."); return; }
    setSaving(true); setFormError("");
    try {
      const data = { ...form, name: form.name.trim(), email: form.email.trim() || null, phone: form.phone.trim() || null, address: form.address.trim() || null };
      if (editing) await apiService.updateCustomer(token, editing.id, data);
      else await apiService.createCustomer(token, data);
      setFormOpen(false); setForm(initialForm()); setEditing(null); loadCustomers();
    } catch (cause) { setFormError(Object.values(cause.errors || {}).flat().join(" ") || cause.message || "Could not save customer."); }
    finally { setSaving(false); }
  };
  const deleteCustomer = async () => {
    if (!deleteTarget) return;
    setDeleting(true); setError("");
    try { await apiService.deleteCustomer(token, deleteTarget.id); setDeleteTarget(null); loadCustomers(); }
    catch (cause) { setError(cause.message || "This customer cannot be deleted. Set them to inactive if they have account history."); }
    finally { setDeleting(false); }
  };
  const openLedger = async (customer) => {
    setLedgerLoading(true); setLedger({ customer, balance: customer.balance || 0, open_sales: [], entries: { data: [] } });
    try { setLedger(await apiService.getCustomerLedger(token, customer.id)); }
    catch (cause) { setError(cause.message || "Could not load this customer's ledger."); setLedger(null); }
    finally { setLedgerLoading(false); }
  };
  const openPayment = (customer) => {
    setPayFor(customer); setPayError("");
    setPay({ amount: String(Number(customer.balance || 0)), method: "cash", accountId: "", branchId: String(assignedBranch || branches[0]?.id || ""), note: "" });
  };
  const receivePayment = async () => {
    if (payInvalid) return;
    setPaying(true); setPayError("");
    try {
      const account = branchAccounts.find((item) => String(item.id) === String(pay.accountId));
      const method = account ? (account.account_type === "mobile_wallet" ? "mobile_wallet" : "bank_transfer") : pay.method;
      const response = await apiService.receiveCustomerPayment(token, payFor.id, { amount, method, bank_account_id: account?.id || null, branch_id: Number(pay.branchId), note: pay.note.trim() || null });
      setPayFor(null); setNotice("Received " + money(amount) + " from " + payFor.name + ". New balance: " + money(response.balance) + ".");
      loadCustomers(false);
    } catch (cause) { setPayError(Object.values(cause.errors || {}).flat().join(" ") || cause.message || "Could not record payment."); }
    finally { setPaying(false); }
  };

  if (!can("customers.view")) return <SafeAreaView style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.page, padding: 28 }}>
    <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 19 }}>Customer access required</Text>
    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, textAlign: "center", marginTop: 8 }}>Ask the shop owner to grant customers.view permission.</Text>
  </SafeAreaView>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadCustomers(false); }} tintColor={theme.primary} colors={[theme.primary]} />} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 30, gap: 13 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View><Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 24 }}>Customers</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>{customers.length} shown · balances and account history</Text></View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {can("customers.create") && <Pressable accessibilityRole="button" accessibilityLabel="Add customer" onPress={openCreate} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: theme.primaryDark }}><Plus size={20} color="#fff" /></Pressable>}
        </View>
      </View>
      <View style={{ borderRadius: 17, padding: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderColor: theme.border, borderRadius: 13, backgroundColor: theme.field, paddingHorizontal: 11 }}><Search size={17} color={theme.muted} /><TextInput value={search} onChangeText={setSearch} placeholder="Search name, phone, or email" placeholderTextColor={theme.muted} style={{ flex: 1, minHeight: 44, color: theme.text, fontFamily: fontFamily.regular, fontSize: 13 }} />{search ? <Pressable onPress={() => setSearch("")}><X size={16} color={theme.muted} /></Pressable> : null}</View>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: onlyOwing }} onPress={() => setOnlyOwing((value) => !value)} style={{ flexDirection: "row", alignItems: "center", gap: 9, minHeight: 34 }}>
          <View style={{ width: 18, height: 18, borderWidth: 1.5, borderColor: onlyOwing ? theme.primary : theme.border, borderRadius: 5, backgroundColor: onlyOwing ? theme.primary : "transparent", alignItems: "center", justifyContent: "center" }}>{onlyOwing ? <Text style={{ color: theme.onPrimary, fontSize: 12 }}>✓</Text> : null}</View>
          <Text style={{ color: theme.textSoft, fontFamily: fontFamily.medium, fontSize: 12 }}>Only customers who owe money</Text>
        </Pressable>
      </View>
      {!!error && <View accessibilityRole="alert" style={{ borderRadius: 13, padding: 12, borderWidth: 1, borderColor: theme.coral + "55", backgroundColor: theme.coral + "15" }}><Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12 }}>{error}</Text></View>}
      {!!notice && <View accessibilityRole="status" style={{ borderRadius: 13, padding: 12, borderWidth: 1, borderColor: theme.primary + "55", backgroundColor: theme.soft }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.medium, fontSize: 12 }}>{notice}</Text></View>}
      {loading ? <View style={{ padding: 42, alignItems: "center", gap: 10 }}><ActivityIndicator color={theme.primary} /><Text style={{ color: theme.muted, fontFamily: fontFamily.regular }}>Loading customers…</Text></View> : customers.length === 0 ? <View style={{ padding: 30, borderRadius: 18, alignItems: "center", backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }}><Text style={{ color: theme.text, fontFamily: fontFamily.semibold }}>No customers found</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, textAlign: "center", marginTop: 5 }}>{search ? "Try another name, phone number, or email." : "Add a customer to track purchases and balances."}</Text></View> : customers.map((customer) => <View key={customer.id} style={{ padding: 14, borderRadius: 18, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold, fontSize: 16 }}>{customer.name?.trim()?.[0]?.toUpperCase() || "C"}</Text></View>
          <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15 }}>{customer.name}</Text><Text style={{ color: customer.status === "active" ? theme.primaryDark : theme.muted, fontFamily: fontFamily.semibold, fontSize: 10, marginTop: 4 }}>{customer.status || "active"}</Text></View>
          {can("customers.edit") && <Pressable onPress={() => openEdit(customer)} style={{ padding: 6 }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 12 }}>Edit</Text></Pressable>}
          {can("customers.delete") && <Pressable accessibilityLabel={"Delete " + customer.name} onPress={() => setDeleteTarget(customer)} style={{ padding: 6 }}><Trash2 size={16} color={theme.coral} /></Pressable>}
        </View>
        {(customer.phone || customer.email || customer.address) && <View style={{ gap: 6 }}>
          {customer.phone ? <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}><Phone size={14} color={theme.muted} /><Text style={{ color: theme.textSoft, fontFamily: fontFamily.regular, fontSize: 12 }}>{customer.phone}</Text></View> : null}
          {customer.email ? <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}><Mail size={14} color={theme.muted} /><Text numberOfLines={1} style={{ color: theme.textSoft, fontFamily: fontFamily.regular, fontSize: 12, flex: 1 }}>{customer.email}</Text></View> : null}
          {customer.address ? <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 7 }}><MapPin size={14} color={theme.muted} /><Text style={{ color: theme.textSoft, fontFamily: fontFamily.regular, fontSize: 12, flex: 1 }}>{customer.address}</Text></View> : null}
        </View>}
        <View style={{ borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 10, gap: 7 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12 }}>Total purchases</Text><Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>{money(customer.total_purchases)}</Text></View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12 }}>Balance owed</Text><Text style={{ color: Number(customer.balance) > 0 ? theme.coral : theme.text, fontFamily: fontFamily.bold, fontSize: 13 }}>{money(customer.balance)}</Text></View>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
            <Pressable onPress={() => openLedger(customer)} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 11, borderRadius: 11, backgroundColor: theme.soft }}><BookOpen size={15} color={theme.primaryDark} /><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 12 }}>Ledger</Text></Pressable>
            {Number(customer.balance) > 0 && can("customers.collect_payments") && <Pressable onPress={() => openPayment(customer)} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 11, borderRadius: 11, backgroundColor: theme.primaryDark }}><Wallet size={15} color="#fff" /><Text style={{ color: "#fff", fontFamily: fontFamily.semibold, fontSize: 12 }}>Receive payment</Text></Pressable>}
          </View>
        </View>
      </View>)}
    </ScrollView>

    <Modal visible={formOpen} transparent animationType="slide" onRequestClose={() => setFormOpen(false)}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.5)" }}><View style={{ maxHeight: "90%", padding: 19, paddingBottom: 26, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: theme.page }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}><View><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 19 }}>{editing ? "Edit customer" : "Add customer"}</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>Customer details and account status</Text></View><Pressable onPress={() => setFormOpen(false)} hitSlop={10}><X size={21} color={theme.muted} /></Pressable></View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
          <Field theme={theme} label="Name *" value={form.name} onChangeText={(name) => setForm((current) => ({ ...current, name }))} placeholder="Customer name" autoCapitalize="words" />
          <Field theme={theme} label="Phone" value={form.phone} onChangeText={(phone) => setForm((current) => ({ ...current, phone }))} placeholder="Phone number" keyboardType="phone-pad" />
          <Field theme={theme} label="Email" value={form.email} onChangeText={(email) => setForm((current) => ({ ...current, email }))} placeholder="Email address" keyboardType="email-address" autoCapitalize="none" />
          <Field theme={theme} label="Address" value={form.address} onChangeText={(address) => setForm((current) => ({ ...current, address }))} placeholder="Address (optional)" multiline />
          <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12 }}>Status</Text><View style={{ flexDirection: "row", gap: 8 }}><Chip theme={theme} label="Active" active={form.status === "active"} onPress={() => setForm((current) => ({ ...current, status: "active" }))} /><Chip theme={theme} label="Inactive" active={form.status === "inactive"} onPress={() => setForm((current) => ({ ...current, status: "inactive" }))} /></View>
          {!!formError && <Text accessibilityRole="alert" style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12 }}>{formError}</Text>}
          <Pressable disabled={saving} onPress={saveCustomer} style={{ minHeight: 48, borderRadius: 14, backgroundColor: theme.primaryDark, alignItems: "center", justifyContent: "center", marginTop: 4, opacity: saving ? 0.6 : 1 }}><Text style={{ color: "#fff", fontFamily: fontFamily.bold }}>{saving ? "Saving…" : editing ? "Save changes" : "Create customer"}</Text></Pressable>
        </ScrollView>
      </View></View>
    </Modal>

    <Modal visible={Boolean(deleteTarget)} transparent animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 22, backgroundColor: "rgba(0,0,0,.5)" }}><View style={{ width: "100%", padding: 18, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }}>
        <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 18 }}>Delete customer?</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, marginTop: 7 }}>{deleteTarget?.name} will be removed if they have no account history. Customers with history must be made inactive.</Text>
        {!!error && <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginTop: 10 }}>{error}</Text>}
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 9, marginTop: 18 }}><Pressable onPress={() => { setDeleteTarget(null); setError(""); }} style={{ minHeight: 42, justifyContent: "center", paddingHorizontal: 13 }}><Text style={{ color: theme.muted, fontFamily: fontFamily.semibold }}>Cancel</Text></Pressable><Pressable disabled={deleting} onPress={deleteCustomer} style={{ minHeight: 42, borderRadius: 12, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", backgroundColor: theme.coral, opacity: deleting ? 0.6 : 1 }}><Text style={{ color: "#fff", fontFamily: fontFamily.bold }}>{deleting ? "Deleting…" : "Delete"}</Text></Pressable></View>
      </View></View>
    </Modal>

    <Modal visible={Boolean(ledger)} transparent animationType="slide" onRequestClose={() => setLedger(null)}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.5)" }}><View style={{ maxHeight: "88%", padding: 18, paddingBottom: 25, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: theme.page }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 18 }}>{ledger?.customer?.name} · Ledger</Text><Text style={{ color: theme.coral, fontFamily: fontFamily.semibold, fontSize: 13, marginTop: 3 }}>Balance {money(ledger?.balance)}</Text></View><Pressable onPress={() => setLedger(null)} hitSlop={10}><X size={21} color={theme.muted} /></Pressable></View>
        {ledgerLoading ? <ActivityIndicator color={theme.primary} style={{ margin: 24 }} /> : <ScrollView style={{ marginTop: 15 }}>
          {(ledger?.open_sales || []).length > 0 && <View style={{ marginBottom: 14 }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14, marginBottom: 5 }}>Unpaid sales</Text>{ledger.open_sales.map((sale) => <View key={sale.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: theme.border }}><View><Text style={{ color: theme.textSoft, fontFamily: fontFamily.medium, fontSize: 12 }}>Sale #{sale.id}</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>{sale.created_at ? new Date(sale.created_at).toLocaleDateString() : ""}</Text></View><Text style={{ color: theme.coral, fontFamily: fontFamily.semibold, fontSize: 12 }}>{money(sale.amount_due)} due</Text></View>)}</View>}
          <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14, marginBottom: 5 }}>Account history</Text>
          {(ledger?.entries?.data || []).length === 0 ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, paddingVertical: 16 }}>No ledger entries yet.</Text> : ledger.entries.data.map((entry) => <View key={entry.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 9, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border }}><View style={{ flex: 1 }}><Text style={{ color: theme.textSoft, fontFamily: fontFamily.medium, fontSize: 12, textTransform: "capitalize" }}>{String(entry.type || "entry").replaceAll("_", " ")}{entry.sale_id ? " · Sale #" + entry.sale_id : ""}</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 3 }}>{entry.created_at ? new Date(entry.created_at).toLocaleString() : ""}{entry.created_by?.name ? " · " + entry.created_by.name : ""}</Text></View><Text style={{ color: Number(entry.amount) < 0 ? theme.primaryDark : theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>{money(entry.amount)}</Text></View>)}
        </ScrollView>}
      </View></View>
    </Modal>

    <Modal visible={Boolean(payFor)} transparent animationType="slide" onRequestClose={() => setPayFor(null)}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.5)" }}><View style={{ maxHeight: "90%", padding: 18, paddingBottom: 25, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: theme.page }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 5 }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 18 }}>Receive payment</Text><Pressable onPress={() => setPayFor(null)} hitSlop={10}><X size={21} color={theme.muted} /></Pressable></View>
        <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 14 }}>{payFor?.name} owes {money(outstanding)} · applied to oldest unpaid sales first.</Text>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
          <Field theme={theme} label="Payment amount" value={pay.amount} onChangeText={(value) => setPay((current) => ({ ...current, amount: value }))} keyboardType="decimal-pad" placeholder="0" />
          <Pressable onPress={() => setPay((current) => ({ ...current, amount: String(outstanding) }))} style={{ alignSelf: "flex-start" }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 12 }}>Use full balance</Text></Pressable>
          {amount > outstanding && <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12 }}>Payment cannot exceed the customer's outstanding balance.</Text>}
          <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12 }}>Collected at branch</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>{branches.map((branch) => <Chip key={branch.id} theme={theme} label={branch.name} active={String(pay.branchId) === String(branch.id)} disabled={Boolean(assignedBranch)} onPress={() => setPay((current) => ({ ...current, branchId: String(branch.id), accountId: "" }))} />)}</ScrollView>
          <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12 }}>Payment method</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{methods.map((method) => <Chip key={method} theme={theme} label={methodText[method]} active={pay.method === method && !pay.accountId} onPress={() => setPay((current) => ({ ...current, method, accountId: "" }))} />)}</View>
          {branchAccounts.length > 0 && (pay.method === "mobile_wallet" || pay.method === "bank_transfer") && <View style={{ gap: 7 }}><Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12 }}>Shop account (optional)</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}><Chip theme={theme} label="No account" active={!pay.accountId} onPress={() => setPay((current) => ({ ...current, accountId: "" }))} />{branchAccounts.map((account) => <Chip key={account.id} theme={theme} label={account.bank_name + " · " + account.account_name} active={String(pay.accountId) === String(account.id)} onPress={() => setPay((current) => ({ ...current, accountId: String(account.id) }))} />)}</ScrollView></View>}
          <Field theme={theme} label="Note (optional)" value={pay.note} onChangeText={(value) => setPay((current) => ({ ...current, note: value }))} placeholder="Payment note" />
          {!!payError && <Text accessibilityRole="alert" style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12 }}>{payError}</Text>}
          <Pressable disabled={paying || payInvalid} onPress={receivePayment} style={{ minHeight: 48, marginTop: 3, borderRadius: 14, backgroundColor: theme.primaryDark, alignItems: "center", justifyContent: "center", opacity: paying || payInvalid ? 0.55 : 1 }}><Text style={{ color: "#fff", fontFamily: fontFamily.bold }}>{paying ? "Saving payment…" : "Receive " + money(amount)}</Text></Pressable>
        </ScrollView>
      </View></View>
    </Modal>
  </SafeAreaView>;
}
