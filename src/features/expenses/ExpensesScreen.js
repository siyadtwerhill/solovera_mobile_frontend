import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Paperclip, Plus, Wallet } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import useDebounce from "../../hooks/useDebounce";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Forbidden, Pill, SearchBox, Sheet, handleActionError, isForbidden } from "../team/TeamUi";
import { METHOD_LABELS, buildPayOptions, isYmd, listOf, money, num, ymd } from "../common/helpers";
import Segments from "../common/Segments";

const PERIODS = {
  today: ["Today", () => { const t = new Date(); return [ymd(t), ymd(t)]; }],
  week: ["7 days", () => { const t = new Date(); const s = new Date(); s.setDate(t.getDate() - 6); return [ymd(s), ymd(t)]; }],
  month: ["This month", () => { const t = new Date(); return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), ymd(t)]; }],
  last: ["Last month", () => { const t = new Date(); return [ymd(new Date(t.getFullYear(), t.getMonth() - 1, 1)), ymd(new Date(t.getFullYear(), t.getMonth(), 0))]; }],
};
const EMPTY_FILTERS = { category_id: "", payment_method: "", branch_id: "", status: "active" };

function HChips({ options, value, onChange }) {
  return <Segments options={options.map((o) => ({ ...o, value: String(o.value) }))} value={String(value)} onChange={onChange} />;
}

function toFormData(payload, receipt) {
  const fd = new FormData();
  Object.entries(payload).forEach(([k, v]) => { if (v != null) fd.append(k, typeof v === "boolean" ? (v ? "1" : "0") : String(v)); });
  if (receipt) fd.append("receipt", { uri: receipt.uri, name: receipt.name, type: receipt.type });
  return fd;
}

/* ───────────────────────────── Screen ───────────────────────────── */
export function ExpensesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token, user } = useAuth();
  const { can } = usePermissions();
  const branchLocked = Boolean(user?.is_branch_head || user?.staff?.branch_id);
  const isOwner = user?.role === "shop_owner";
  const cashOn = user?.features?.cash_register === true;
  const canView = can("expenses.view");

  const [period, setPeriod] = useState("month");
  const [range, setRange] = useState(() => PERIODS.month[1]());
  const [draft, setDraft] = useState({ from: "", to: "" });
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 300);
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [sheet, setSheet] = useState(null); // { type: "form" | "void", expense? }
  const [from, to] = range;

  useEffect(() => {
    if (!canView) return;
    apiService.getExpenseCategories(token).then((r) => setCategories(listOf(r))).catch(() => {});
    apiService.getBankAccounts(token, { all: true }).then((r) => setAccounts(listOf(r))).catch(() => {});
    if (!branchLocked && can("branches.view")) {
      apiService.getBranches(token).then((r) => setBranches((r.branches || []).filter((b) => b.is_active !== false))).catch(() => {});
    }
  }, [token, canView, branchLocked, can]);

  const loadBudgets = useCallback(() => {
    if (!cashOn || !canView) return;
    apiService.getExpenseBudgets(token, { active_only: 1, per_page: 100 }).then((r) => setBudgets(listOf(r).filter((b) => b.status === "active"))).catch(() => {});
  }, [token, cashOn, canView]);

  const load = useCallback(async (pull = false) => {
    if (!canView) { setLoading(false); return; }
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const [list, sum] = await Promise.all([
        apiService.getExpenses(token, { from, to, ...filters, search: debounced.trim(), page, per_page: 20 }),
        apiService.getExpenseSummary(token, { from, to, branch_id: filters.branch_id }),
      ]);
      setData(list); setSummary(sum);
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message);
      else setError(e.message || "Could not load expenses.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, canView, from, to, filters, debounced, page]);

  useFocusEffect(useCallback(() => { load(); loadBudgets(); }, [load, loadBudgets]));

  const pickPeriod = (key) => {
    setPage(1);
    if (key === "custom") { setPeriod("custom"); setDraft({ from, to }); return; }
    setPeriod(key); setRange(PERIODS[key][1]());
  };
  const editDraft = (k, v) => {
    const next = { ...draft, [k]: v };
    setDraft(next);
    if (isYmd(next.from) && isYmd(next.to) && next.from <= next.to) { setRange([next.from, next.to]); setPage(1); }
  };
  const setFilter = (k) => (v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };

  const change = useMemo(() => {
    if (!summary) return null;
    if (summary.previous_total <= 0) return summary.total > 0 ? { text: "No spending in the period before", bad: false } : null;
    const pct = ((summary.total - summary.previous_total) / summary.previous_total) * 100;
    if (Math.abs(pct) < 0.5) return { text: "Same as the period before", bad: false };
    return { text: `${Math.abs(pct).toFixed(0)}% ${pct > 0 ? "more" : "less"} than the period before`, bad: pct > 0 };
  }, [summary]);

  if (!canView || forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Expenses" back backHref="/(app)/(tabs)" />
    <Forbidden detail={canView ? forbidden : "Your role doesn't include expenses.view."} onRetry={canView ? () => load() : undefined} />
  </SafeAreaView>;

  const rows = data?.data ?? [];
  const maxCat = Math.max(1, ...(summary?.by_category ?? []).map((c) => c.total));
  const filtersActive = filters.category_id || filters.payment_method || filters.branch_id || filters.status !== "active" || query;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
        {can("expenses.create") ? <View style={{ flex: 1 }}><Button theme={theme} title="Add expense" icon={Plus} onPress={() => setSheet({ type: "form" })} /></View> : null}
        {cashOn ? <View style={{ flex: 1 }}><Button theme={theme} secondary title="Budgets" icon={Wallet} onPress={() => router.push("/(app)/expenses/budgets")} /></View> : null}
      </View>
      <ErrorBox theme={theme} text={error} retry={() => load()} />

      <HChips options={[...Object.entries(PERIODS).map(([k, [l]]) => ({ value: k, label: l })), { value: "custom", label: "Custom" }]} value={period} onChange={pickPeriod} />
      {period === "custom" ? <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="From (YYYY-MM-DD)" value={draft.from} onChangeText={(v) => editDraft("from", v)} autoCapitalize="none" /></View>
        <View style={{ flex: 1 }}><Field label="To (YYYY-MM-DD)" value={draft.to} onChangeText={(v) => editDraft("to", v)} autoCapitalize="none" /></View>
      </View> : null}

      {summary ? <>
        <View style={{ borderRadius: 16, padding: 18, marginBottom: 12, backgroundColor: theme.primary }}>
          <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.medium, fontSize: 12 }}>Total spent · {summary.count} recorded</Text>
          <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.extraBold, fontSize: 28 }}>{money(summary.total)}</Text>
          {!!change && <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.regular, fontSize: 11 }}>{change.text}</Text>}
        </View>
        {summary.by_category.length ? <Card theme={theme}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 13, marginBottom: 8 }}>Where the money went</Text>
          {summary.by_category.map((c) => <Pressable key={String(c.category_id)} onPress={() => setFilter("category_id")(String(c.category_id))} style={{ marginBottom: 9 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: theme.text, fontFamily: fontFamily.medium, fontSize: 12 }}>{c.name} <Text style={{ color: theme.muted }}>({c.count})</Text></Text>
              <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12 }}>{money(c.total)} · {summary.total ? Math.round((c.total / summary.total) * 100) : 0}%</Text>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.border, marginTop: 4 }}><View style={{ height: 6, borderRadius: 3, backgroundColor: theme.primary, width: `${(c.total / maxCat) * 100}%` }} /></View>
          </Pressable>)}
        </Card> : null}
      </> : null}

      <SearchBox value={query} onChangeText={(v) => { setQuery(v); setPage(1); }} placeholder="Search payee, bill no. or notes" />
      <HChips options={[{ value: "", label: "All categories" }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))]} value={filters.category_id} onChange={setFilter("category_id")} />
      <HChips options={[{ value: "", label: "Any method" }, ...Object.entries(METHOD_LABELS).map(([v, l]) => ({ value: v, label: l }))]} value={filters.payment_method} onChange={setFilter("payment_method")} />
      <HChips options={[{ value: "active", label: "Active" }, { value: "voided", label: "Voided" }, { value: "all", label: "Both" }]} value={filters.status} onChange={setFilter("status")} />
      {!branchLocked && branches.length > 0 ? <HChips options={[{ value: "", label: "All branches" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} value={filters.branch_id} onChange={setFilter("branch_id")} /> : null}
      {filtersActive ? <Pressable onPress={() => { setFilters(EMPTY_FILTERS); setQuery(""); setPage(1); }} style={{ marginBottom: 10 }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 12 }}>Clear filters</Text></Pressable> : null}

      {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 20 }} /> : rows.length ? rows.map((x) => {
        const voided = x.status === "voided";
        return <Card key={x.id} theme={theme} style={voided ? { opacity: 0.55 } : null}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14, textDecorationLine: voided ? "line-through" : "none" }}>{x.category?.name || "Uncategorised"}</Text>
              <Text style={{ color: theme.textSoft, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 2 }}>{x.payee || x.description || "—"}</Text>
              {x.payee && x.description ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>{x.description}</Text> : null}
              {x.reference ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>Bill {x.reference}</Text> : null}
              {voided ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 11, marginTop: 2 }}>Voided: {x.void_reason}</Text> : null}
            </View>
            <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 15 }}>{money(x.amount)}</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 8 }}>
            <Pill text={x.expense_date} />
            <Pill text={x.branch?.name || "Shop-wide"} />
            <Pill text={x.bank_account?.bank_name || METHOD_LABELS[x.payment_method] || x.payment_method} />
            {x.register ? <Pill text={`Register: ${x.register.name}`} /> : null}
            {x.funding_source === "owner_given" && x.budget ? <Pill text={`Budget: ${x.budget.name}`} tone="violet" /> : null}
            {x.funding_source === "owner_paid" ? <Pill text="Owner paid" tone="violet" /> : null}
          </View>
          {!voided ? <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
            {x.receipt_url ? <Pressable onPress={() => Linking.openURL(x.receipt_url)} style={{ width: 44, height: 46, borderRadius: 13, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}><Paperclip size={16} color={theme.text} /></Pressable> : null}
            {can("expenses.edit") ? <View style={{ flex: 1 }}><Button theme={theme} secondary title="Edit" onPress={() => setSheet({ type: "form", expense: x })} /></View> : null}
            {can("expenses.delete") ? <View style={{ flex: 1 }}><Button theme={theme} danger title="Void" onPress={() => setSheet({ type: "void", expense: x })} /></View> : null}
          </View> : null}
        </Card>;
      }) : <Empty theme={theme} title={filtersActive ? "No expenses match these filters" : "No expenses in this period"} />}

      {data && data.last_page > 1 ? <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
        <Button theme={theme} secondary title="Previous" disabled={page <= 1} onPress={() => setPage((n) => n - 1)} />
        <Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 12 }}>{data.current_page} / {data.last_page}</Text>
        <Button theme={theme} secondary title="Next" disabled={page >= data.last_page} onPress={() => setPage((n) => n + 1)} />
      </View> : null}
    </ScrollView>

    {sheet?.type === "form" ? <ExpenseSheet expense={sheet.expense} categories={categories} branches={branches} budgets={budgets} accounts={accounts}
      branchLocked={branchLocked} isOwner={isOwner}
      onCategoryAdded={(c) => setCategories((l) => [...l, c].sort((a, b) => a.name.localeCompare(b.name)))}
      onClose={() => setSheet(null)} onSaved={() => { setSheet(null); load(); loadBudgets(); }} /> : null}
    {sheet?.type === "void" ? <VoidSheet expense={sheet.expense} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); load(); loadBudgets(); }} /> : null}
  </SafeAreaView>;
}

/* ───────────────────────── Add / edit expense ───────────────────────── */
function ExpenseSheet({ expense, categories, branches, budgets, accounts, branchLocked, isOwner, onCategoryAdded, onClose, onSaved }) {
  const theme = useTheme();
  const { token } = useAuth();
  const editing = Boolean(expense);
  const drawerLocked = editing && (expense.cash_register_id != null || expense.funding_source === "owner_paid");
  const today = ymd(new Date());

  const [date, setDate] = useState(expense?.expense_date ?? today);
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [categoryId, setCategoryId] = useState(expense?.expense_category_id ? String(expense.expense_category_id) : "");
  const [newCat, setNewCat] = useState(null);
  const [payee, setPayee] = useState(expense?.payee ?? "");
  const [reference, setReference] = useState(expense?.reference ?? "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [pay, setPay] = useState(expense?.bank_account_id ? `a:${expense.bank_account_id}` : expense?.payment_method ?? "cash");
  const [branchId, setBranchId] = useState(expense?.branch_id ? String(expense.branch_id) : "");
  const [funding, setFunding] = useState("none"); // none | owner_paid | b:<id>
  const [receipt, setReceipt] = useState(null);
  const [removeReceipt, setRemoveReceipt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const budget = funding.startsWith("b:") ? budgets.find((b) => String(b.id) === funding.slice(2)) : null;
  const fixedBranch = budget?.branch_id ?? null;
  const effBranch = fixedBranch != null ? String(fixedBranch) : branchId;
  const payOptions = buildPayOptions(accounts, effBranch);
  const usableBudgets = budgets.filter((b) => !branchId || String(b.branch_id) === branchId);

  const pickFunding = (v) => { setFunding(v); if (v.startsWith("b:")) setPay("cash"); };

  const addCategory = async () => {
    const name = (newCat || "").trim();
    if (!name) return;
    try {
      const created = await apiService.createExpenseCategory(token, { name });
      onCategoryAdded(created); setCategoryId(String(created.id)); setNewCat(null); setError("");
    } catch (e) { handleActionError(e, setError); }
  };

  const pickReceipt = async (camera) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { setError("Permission to use the camera or photos was denied."); return; }
    const res = camera ? await ImagePicker.launchCameraAsync({ quality: 0.6 }) : await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
    if (res.canceled) return;
    const a = res.assets[0];
    if (a.fileSize && a.fileSize > 4 * 1024 * 1024) { setError("The receipt must be 4 MB or smaller."); return; }
    setReceipt({ uri: a.uri, name: a.fileName || `receipt-${Date.now()}.jpg`, type: a.mimeType || "image/jpeg" });
    setRemoveReceipt(false); setError("");
  };

  const submit = async () => {
    if (!isYmd(date)) { setError("Enter the date as YYYY-MM-DD."); return; }
    if (date > today) { setError("The date can't be in the future."); return; }
    if (!categoryId) { setError("Choose a category."); return; }
    if (!drawerLocked && num(amount) <= 0) { setError("Enter an amount greater than 0."); return; }
    if (budget && num(amount) > num(budget.remaining_amount)) { setError("This budget does not have enough left."); return; }

    const payload = { expense_date: date, expense_category_id: Number(categoryId), payee: payee.trim(), reference: reference.trim(), description: description.trim() };
    if (!drawerLocked) {
      const option = payOptions.find((o) => o.value === pay) ?? payOptions[0];
      payload.amount = num(amount);
      payload.payment_method = budget ? "cash" : option.method;
      payload.bank_account_id = budget ? null : option.account?.id ?? null;
    }
    if (!editing) {
      payload.funding_source = budget ? "owner_given" : funding === "owner_paid" ? "owner_paid" : "business";
      if (budget) payload.expense_budget_id = budget.id;
      if (!branchLocked && effBranch) payload.branch_id = Number(effBranch);
    }
    if (removeReceipt) payload.remove_receipt = true;

    setSaving(true); setError("");
    try {
      const body = receipt ? toFormData(payload, receipt) : payload;
      if (editing) await apiService.updateExpense(token, expense.id, body);
      else await apiService.createExpense(token, body);
      onSaved();
    } catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  return <Sheet visible title={editing ? `Edit expense #${expense.id}` : "Add expense"} onClose={onClose}>
    <ErrorBox theme={theme} text={error} />
    <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} autoCapitalize="none" />
    <ChipRow options={[{ value: today, label: "Today" }, { value: ymd(new Date(Date.now() - 86400000)), label: "Yesterday" }]} value={date} onChange={setDate} />
    <Field label="Amount (Ks)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" hint={drawerLocked ? "Locked — paid from a register or by the owner." : undefined} />

    <ChipRow label="Category" options={[...categories.map((c) => ({ value: String(c.id), label: c.name })), { value: "__new__", label: "+ New" }]} value={newCat !== null ? "__new__" : categoryId}
      onChange={(v) => (v === "__new__" ? setNewCat("") : (setNewCat(null), setCategoryId(v)))} />
    {newCat !== null ? <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
      <View style={{ flex: 1 }}><Field label="New category name" value={newCat} onChangeText={setNewCat} /></View>
      <View style={{ marginBottom: 12 }}><Button theme={theme} secondary title="Add" onPress={addCategory} /></View>
    </View> : null}

    <Field label="Paid to" value={payee} onChangeText={setPayee} placeholder="Optional — shop or person" />
    <Field label="Invoice / bill no." value={reference} onChangeText={setReference} placeholder="Optional" />

    {!drawerLocked ? <ChipRow label={budget ? "Paid by (cash for budgets)" : "Paid by"} options={(budget ? payOptions.filter((o) => o.value === "cash") : payOptions).map((o) => ({ value: o.value, label: o.label }))} value={budget ? "cash" : pay} onChange={setPay} /> : null}

    {!editing && !branchLocked ? <ChipRow label={fixedBranch != null ? "Branch (set from the budget)" : "Branch"}
      options={fixedBranch != null ? branches.filter((b) => String(b.id) === String(fixedBranch)).map((b) => ({ value: String(b.id), label: b.name })) : [{ value: "", label: "Shop-wide" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]}
      value={effBranch} onChange={(v) => { setBranchId(v); setFunding("none"); }} /> : null}

    {!editing ? <ChipRow label="Paid from" options={[
      { value: "none", label: "No budget" },
      ...(isOwner ? [{ value: "owner_paid", label: "Owner pays personally" }] : []),
      ...usableBudgets.filter((b) => b.register?.status === "open" && num(b.remaining_amount) > 0).map((b) => ({ value: `b:${b.id}`, label: `${b.name} · ${money(b.remaining_amount)} left` })),
    ]} value={funding} onChange={pickFunding} /> : null}
    {!editing && funding === "owner_paid" ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginBottom: 12 }}>The owner paid personally. A reimbursement is created automatically.</Text> : null}
    {editing && expense.funding_source !== "business" ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 12 }}>
      {expense.funding_source === "owner_given" ? `Paid from budget ${expense.budget?.name ?? ""}.` : expense.funding_source === "owner_paid" ? "Paid personally by the owner." : `Paid from register ${expense.register?.name ?? ""}.`} Amount and method are locked.
    </Text> : null}

    <Field label="Notes" value={description} onChangeText={setDescription} multiline placeholder="Optional" />

    <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 6 }}>Receipt (photo, up to 4 MB)</Text>
    <View style={{ flexDirection: "row", gap: 8, marginBottom: 6 }}>
      <View style={{ flex: 1 }}><Button theme={theme} secondary title="Take photo" onPress={() => pickReceipt(true)} /></View>
      <View style={{ flex: 1 }}><Button theme={theme} secondary title="Choose photo" onPress={() => pickReceipt(false)} /></View>
    </View>
    {receipt ? <Text style={{ color: theme.primaryDark, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>Attached: {receipt.name}</Text> : null}
    {editing && expense.receipt_url && !receipt ? <Pressable onPress={() => setRemoveReceipt((v) => !v)} style={{ marginBottom: 10 }}>
      <Text style={{ color: removeReceipt ? theme.coral : theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 12 }}>{removeReceipt ? "Current receipt will be removed (tap to keep)" : "Remove current receipt"}</Text>
    </Pressable> : null}

    <Button theme={theme} title={editing ? "Save changes" : "Add expense"} busy={saving} onPress={submit} />
  </Sheet>;
}

/* ───────────────────────────── Void ───────────────────────────── */
function VoidSheet({ expense, onClose, onSaved }) {
  const theme = useTheme();
  const { token } = useAuth();
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!reason.trim()) { setError("Add a reason for voiding."); return; }
    setSaving(true); setError("");
    try { await apiService.voidExpense(token, expense.id, reason.trim()); onSaved(); }
    catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  return <Sheet visible title={`Void expense #${expense.id}`} onClose={onClose}>
    <ErrorBox theme={theme} text={error} />
    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 12 }}>
      {money(expense.amount)} · {expense.category?.name}{expense.payee ? ` · ${expense.payee}` : ""}. It stays in the list as voided and is left out of totals.
      {expense.cash_register_id ? ` The cash goes back into ${expense.register?.name ?? "the register"} if that register is still open.` : ""}
    </Text>
    <Field label="Why is it being voided?" value={reason} onChangeText={setReason} />
    <View style={{ flexDirection: "row", gap: 8 }}>
      <View style={{ flex: 1 }}><Button theme={theme} secondary title="Keep it" onPress={onClose} /></View>
      <View style={{ flex: 1 }}><Button theme={theme} danger title="Void expense" busy={saving} onPress={submit} /></View>
    </View>
  </Sheet>;
}
