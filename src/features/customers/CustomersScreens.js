import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Pencil, Plus, Trash2, Wallet } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import useDebounce from "../../hooks/useDebounce";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Forbidden, Pill, Sheet, handleActionError, isForbidden } from "../team/TeamUi";
import { buildPayOptions, dateText, listOf, money, num } from "../common/helpers";
import Segments from "../common/Segments";
import { Row, SearchPill } from "../common/Ui";

const TYPE_LABEL = { sale: "Sale", payment: "Payment", return: "Return offset", reversal: "Reversal", adjustment: "Adjustment" };

/* ───────────────────────────── List ───────────────────────────── */
export function CustomersScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token } = useAuth();
  const { can } = usePermissions();

  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 300);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const canView = can("customers.view");

  const load = useCallback(async (pull = false) => {
    if (!canView) { setLoading(false); return; }
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const res = await apiService.getCustomers(token, {
        page, per_page: 20, search: debounced.trim(),
        has_balance: filter === "balance" ? 1 : undefined,
        status: filter === "inactive" ? "inactive" : undefined,
      });
      setRows(listOf(res));
      setLastPage(Number(res?.last_page || 1));
      setTotal(Number(res?.total ?? 0));
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message);
      else setError(e.message || "Could not load customers.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, canView, page, debounced, filter]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!canView || forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Customers" back backHref="/(app)/(tabs)" />
    <Forbidden detail={canView ? forbidden : "Your role doesn't include customers.view."} onRetry={canView ? () => load() : undefined} />
  </SafeAreaView>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      {can("customers.create") ? <View style={{ marginBottom: 12 }}><Button theme={theme} title="Add customer" icon={Plus} onPress={() => setSheetOpen(true)} /></View> : null}
      <SearchPill value={query} onChangeText={(v) => { setQuery(v); setPage(1); }} placeholder="Search name, phone or email" />
      <Segments options={[{ value: "", label: "All" }, { value: "balance", label: "Owes money" }, { value: "inactive", label: "Inactive" }]} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} />
      <ErrorBox theme={theme} text={error} retry={() => load()} />

      {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 24 }} /> : rows.length ? rows.map((c) => {
        const balance = num(c.balance);
        return <Row key={c.id} initial={c.name} title={c.name}
          meta={[c.phone, c.email].filter(Boolean).join(" · ") || "No contact details"}
          tag={balance > 0 ? `Owes ${money(balance)}` : c.status === "inactive" ? "Inactive" : "Active"}
          tone={balance > 0 || c.status === "inactive" ? theme.coral : theme.primaryDark}
          onPress={() => router.push({ pathname: "/(app)/customers/[customerId]", params: { customerId: c.id } })} />;
      }) : <Empty theme={theme} title="No customers found" detail="Try another search or add a customer." />}

      {!loading && lastPage > 1 ? <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
        <Button theme={theme} secondary title="Previous" disabled={page <= 1} onPress={() => setPage((n) => Math.max(1, n - 1))} />
        <Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 12 }}>Page {page} / {lastPage}</Text>
        <Button theme={theme} secondary title="Next" disabled={page >= lastPage} onPress={() => setPage((n) => Math.min(lastPage, n + 1))} />
      </View> : null}
    </ScrollView>
    {sheetOpen ? <CustomerSheet onClose={() => setSheetOpen(false)} onSaved={() => { setSheetOpen(false); load(); }} /> : null}
  </SafeAreaView>;
}

/* ───────────────────────── Add / edit sheet ───────────────────────── */
function CustomerSheet({ customer, onClose, onSaved }) {
  const theme = useTheme();
  const { token } = useAuth();
  const isEdit = Boolean(customer);
  const [name, setName] = useState(customer?.name || "");
  const [email, setEmail] = useState(customer?.email || "");
  const [phone, setPhone] = useState(customer?.phone || "");
  const [address, setAddress] = useState(customer?.address || "");
  const [status, setStatus] = useState(customer?.status || "active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim()) { setError("Enter the customer's name."); return; }
    setSaving(true); setError("");
    const body = { name: name.trim(), email: email.trim() || null, phone: phone.trim() || null, address: address.trim() || null, status };
    try {
      if (isEdit) await apiService.updateCustomer(token, customer.id, body);
      else await apiService.createCustomer(token, body);
      onSaved();
    } catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  return <Sheet visible title={isEdit ? "Edit customer" : "Add customer"} onClose={onClose}>
    <ErrorBox theme={theme} text={error} />
    <Field label="Name" value={name} onChangeText={setName} placeholder="Customer name" />
    <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Optional (max 20 characters)" />
    <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Optional" />
    <Field label="Address" value={address} onChangeText={setAddress} multiline placeholder="Optional" />
    {isEdit ? <ChipRow label="Status" options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} value={status} onChange={setStatus} /> : null}
    <Button theme={theme} title={isEdit ? "Save changes" : "Add customer"} busy={saving} onPress={submit} />
  </Sheet>;
}

/* ───────────────────────────── Detail + ledger ───────────────────────────── */
export function CustomerDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { customerId } = useLocalSearchParams();
  const { token } = useAuth();
  const { can } = usePermissions();

  const [data, setData] = useState(null);
  const [entries, setEntries] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [sheet, setSheet] = useState("");

  const load = useCallback(async (p = 1) => {
    p === 1 ? setLoading(true) : setMore(true);
    setError(""); setForbidden(null);
    try {
      const res = await apiService.getCustomerLedger(token, customerId, p);
      setData({ customer: res.customer, balance: res.balance, open_sales: res.open_sales || [] });
      const rows = res.entries?.data || [];
      setEntries((prev) => (p === 1 ? rows : [...prev, ...rows]));
      setPage(res.entries?.current_page || p);
      setLastPage(res.entries?.last_page || 1);
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message);
      else setError(e.message || "Could not load this customer.");
    } finally { setLoading(false); setMore(false); }
  }, [token, customerId]);

  useEffect(() => { load(1); }, [load]);

  const remove = () => Alert.alert("Delete customer?", `${data.customer.name} will be deleted. Customers with account history can't be deleted — set them to inactive instead.`, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => {
      try { await apiService.deleteCustomer(token, customerId); router.replace("/(app)/customers"); }
      catch (e) { handleActionError(e, setError); }
    } },
  ]);

  if (forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Customer" back backHref="/(app)/customers" /><Forbidden detail={forbidden} onRetry={() => load(1)} /></SafeAreaView>;
  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, justifyContent: "center" }}><ActivityIndicator color={theme.primary} /></SafeAreaView>;
  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Customer" back backHref="/(app)/customers" /><ErrorBox theme={theme} text={error || "Customer not found."} retry={() => load(1)} /></SafeAreaView>;

  const c = data.customer;
  const balance = num(data.balance);

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      <Heading theme={theme} title={c.name} subtitle={[c.phone, c.email].filter(Boolean).join(" · ") || undefined} back backHref="/(app)/customers" />
      <ErrorBox theme={theme} text={error} />

      <Card theme={theme}>
        <Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 11 }}>Outstanding balance</Text>
        <Text style={{ color: balance > 0 ? theme.coral : theme.text, fontFamily: fontFamily.extraBold, fontSize: 26, marginTop: 4 }}>{money(balance)}</Text>
        <View style={{ flexDirection: "row", marginTop: 8 }}><Pill text={c.status === "inactive" ? "Inactive" : "Active"} tone={c.status === "inactive" ? "danger" : "primary"} /></View>
        {c.address ? <Text style={{ color: theme.textSoft, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 4 }}>{c.address}</Text> : null}
      </Card>

      <View style={{ gap: 8, marginBottom: 14 }}>
        {can("customers.collect_payments") && balance > 0 ? <Button theme={theme} title="Collect payment" icon={Wallet} onPress={() => setSheet("pay")} /> : null}
        <View style={{ flexDirection: "row", gap: 8 }}>
          {can("customers.edit") ? <View style={{ flex: 1 }}><Button theme={theme} secondary title="Edit" icon={Pencil} onPress={() => setSheet("edit")} /></View> : null}
          {can("customers.delete") ? <View style={{ flex: 1 }}><Button theme={theme} danger title="Delete" icon={Trash2} onPress={remove} /></View> : null}
        </View>
      </View>

      {data.open_sales.length ? <>
        <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginBottom: 8 }}>Unpaid sales</Text>
        {data.open_sales.map((s) => {
          const Row = can("sales.view") ? Pressable : View;
          return <Row key={s.id} {...(can("sales.view") ? { onPress: () => router.push({ pathname: "/(app)/sales/[saleId]", params: { saleId: s.id } }) } : {})}>
            <Card theme={theme} style={{ padding: 11 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>Sale #{s.id}</Text>
                <Text style={{ color: theme.coral, fontFamily: fontFamily.bold, fontSize: 13 }}>Due {money(s.amount_due)}</Text>
              </View>
              <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 3 }}>{dateText(s.created_at)} · total {money(s.total_amount)}</Text>
            </Card>
          </Row>;
        })}
      </> : null}

      <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginVertical: 8 }}>Ledger</Text>
      {entries.length ? entries.map((en) => {
        const amount = num(en.amount);
        return <Card key={en.id} theme={theme} style={{ padding: 11 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{TYPE_LABEL[en.type] || en.type}{en.sale_id ? ` · Sale #${en.sale_id}` : ""}</Text>
              <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>{dateText(en.created_at)}{en.created_by?.name ? ` · ${en.created_by.name}` : ""}</Text>
            </View>
            <Text style={{ color: amount > 0 ? theme.coral : theme.primaryDark, fontFamily: fontFamily.bold, fontSize: 13 }}>{amount > 0 ? "+" : "−"}{money(Math.abs(amount))}</Text>
          </View>
        </Card>;
      }) : <Empty theme={theme} title="No account activity yet" />}
      {page < lastPage ? <Button theme={theme} secondary title="Load more" busy={more} onPress={() => load(page + 1)} /> : null}
    </ScrollView>

    {sheet === "edit" ? <CustomerSheet customer={c} onClose={() => setSheet("")} onSaved={() => { setSheet(""); load(1); }} /> : null}
    {sheet === "pay" ? <PaymentSheet customer={c} balance={balance} onClose={() => setSheet("")} onDone={() => { setSheet(""); load(1); }} /> : null}
  </SafeAreaView>;
}

/* ───────────────────────── Collect payment ───────────────────────── */
function PaymentSheet({ customer, balance, onClose, onDone }) {
  const theme = useTheme();
  const { token, user } = useAuth();
  const { can } = usePermissions();
  const ownBranch = String(user?.staff?.branch_id ?? user?.branch?.id ?? "");

  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState(ownBranch);
  const [accounts, setAccounts] = useState([]);
  const [amount, setAmount] = useState(String(balance));
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiService.getBankAccounts(token).then((r) => setAccounts(listOf(r))).catch(() => {});
    if (!ownBranch && can("branches.view")) {
      apiService.getBranches(token).then((r) => {
        const list = (r.branches || []).filter((b) => b.is_active !== false);
        setBranches(list);
        setBranchId((cur) => cur || String(list[0]?.id ?? ""));
      }).catch(() => {});
    }
  }, [token, ownBranch, can]);

  const payOptions = buildPayOptions(accounts, branchId);

  const submit = async () => {
    const value = Math.round(num(amount) * 100) / 100;
    if (value <= 0) { setError("Enter an amount greater than 0."); return; }
    if (value > balance) { setError(`Amount exceeds the outstanding balance of ${money(balance)}.`); return; }
    const option = payOptions.find((o) => o.value === method) ?? payOptions[0];
    setSaving(true); setError("");
    try {
      const res = await apiService.receiveCustomerPayment(token, customer.id, {
        amount: value, method: option.method, bank_account_id: option.account?.id ?? null,
        branch_id: branchId ? Number(branchId) : undefined, note: note.trim() || null,
      });
      Alert.alert("Payment recorded", `New balance: ${money(res?.balance)}`);
      onDone();
    } catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  return <Sheet visible title={`Collect from ${customer.name}`} onClose={onClose}>
    <ErrorBox theme={theme} text={error} />
    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 10 }}>Outstanding: {money(balance)}. Payments are applied to the oldest unpaid sales first.</Text>
    <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
    <ChipRow options={[{ value: String(balance), label: "Full balance" }]} value={amount} onChange={setAmount} />
    {branches.length > 1 ? <ChipRow label="Branch" options={branches.map((b) => ({ value: String(b.id), label: b.name }))} value={branchId} onChange={setBranchId} /> : null}
    <ChipRow label="Payment method" options={payOptions.map((o) => ({ value: o.value, label: o.label }))} value={method} onChange={setMethod} />
    <Field label="Note" value={note} onChangeText={setNote} placeholder="Optional" />
    <Button theme={theme} title="Record payment" busy={saving} onPress={submit} />
  </Sheet>;
}
