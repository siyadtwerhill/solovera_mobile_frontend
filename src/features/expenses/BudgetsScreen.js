import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Plus } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Forbidden, Pill, Sheet, handleActionError, isForbidden } from "../team/TeamUi";
import { isYmd, listOf, money, num, ymd } from "../common/helpers";

export function BudgetsScreen() {
  const theme = useTheme();
  const { token, user } = useAuth();
  const { can } = usePermissions();
  const isOwner = user?.role === "shop_owner";
  const cashOn = user?.features?.cash_register === true;
  const canView = can("expenses.view");

  const [budgets, setBudgets] = useState([]);
  const [registers, setRegisters] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [sheet, setSheet] = useState(null); // { budget? }

  const load = useCallback(async (pull = false, p = page) => {
    if (!canView) { setLoading(false); return; }
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const res = await apiService.getExpenseBudgets(token, { page: p, per_page: 30 });
      setBudgets(listOf(res)); setLastPage(Number(res?.last_page || 1));
      apiService.getCashRegisters(token).then((r) => setRegisters(listOf(r))).catch(() => {});
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message);
      else setError(e.message || "Could not load budgets.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, canView, page]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = (title, message, label, destructive, fn) => Alert.alert(title, message, [
    { text: "Back", style: "cancel" },
    { text: label, style: destructive ? "destructive" : "default", onPress: async () => {
      try { await fn(); load(); } catch (e) { handleActionError(e, setError); }
    } },
  ]);

  if (!canView || forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Budgets" back backHref="/(app)/expenses" />
    <Forbidden detail={canView ? forbidden : "Your role doesn't include expenses.view."} onRetry={canView ? () => load() : undefined} />
  </SafeAreaView>;
  if (!cashOn) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Budgets" back backHref="/(app)/expenses" />
    <Empty theme={theme} title="Cash registers are off" detail="Budgets are paid out through a cash register. Ask the shop owner to enable cash registers in settings." />
  </SafeAreaView>;

  const active = budgets.filter((b) => b.status === "active");
  const closed = budgets.filter((b) => b.status !== "active");

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      {isOwner && can("expenses.create") ? <View style={{ marginBottom: 12 }}><Button theme={theme} title="Allocate budget" icon={Plus} onPress={() => setSheet({})} /></View> : null}
      <ErrorBox theme={theme} text={error} retry={() => load()} />

      {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 24 }} /> : !budgets.length ? <Empty theme={theme} title="No budgets allocated yet" /> : <>
        {active.length ? <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginBottom: 8 }}>Active ({active.length})</Text> : null}
        {active.map((b) => <Card key={b.id} theme={theme}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{b.name}</Text>
              <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>{[b.register?.name, b.branch?.name].filter(Boolean).join(" · ")}</Text>
            </View>
            <Pill text="Active" tone="primary" />
          </View>
          <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 22, marginTop: 10 }}>{money(b.remaining_amount)}</Text>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>left of {money(b.allocated_amount)}</Text>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.soft, marginTop: 8 }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.primary, width: `${Math.max(0, Math.min(100, (num(b.remaining_amount) / (num(b.allocated_amount) || 1)) * 100))}%` }} />
          </View>
          {b.recipient ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 4 }}>For: {b.recipient}</Text> : null}
          {isOwner ? <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
            {can("expenses.edit") ? <View style={{ flex: 1 }}><Button theme={theme} secondary title="Edit" onPress={() => setSheet({ budget: b })} /></View> : null}
            {can("expenses.edit") ? <View style={{ flex: 1 }}><Button theme={theme} secondary title="Settle" onPress={() => act("Settle budget?", `${money(b.remaining_amount)} will be returned to the owner and deducted from the register. The budget will be closed.`, "Settle", false, () => apiService.settleExpenseBudget(token, b.id))} /></View> : null}
            {can("expenses.delete") ? <View style={{ flex: 1 }}><Button theme={theme} danger title="Cancel" onPress={() => act("Cancel budget?", "This closes the budget without returning funds. Use it only for corrections.", "Cancel budget", true, () => apiService.cancelExpenseBudget(token, b.id))} /></View> : null}
          </View> : null}
        </Card>)}

        {closed.length ? <Text style={{ color: theme.textSoft, fontFamily: fontFamily.bold, fontSize: 14, marginVertical: 8 }}>Closed ({closed.length})</Text> : null}
        {closed.map((b) => <Card key={b.id} theme={theme} style={{ opacity: 0.6, padding: 11 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{b.name}</Text>
              <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>Allocated {money(b.allocated_amount)} · left {money(b.remaining_amount)}</Text>
            </View>
            <Pill text={b.status} tone={b.status === "cancelled" ? "danger" : "muted"} />
          </View>
        </Card>)}

        {lastPage > 1 ? <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
          <Button theme={theme} secondary title="Previous" disabled={page <= 1} onPress={() => setPage((n) => n - 1)} />
          <Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 12 }}>{page} / {lastPage}</Text>
          <Button theme={theme} secondary title="Next" disabled={page >= lastPage} onPress={() => setPage((n) => n + 1)} />
        </View> : null}
      </>}
    </ScrollView>
    {sheet ? <BudgetSheet budget={sheet.budget} registers={registers} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); load(); }} /> : null}
  </SafeAreaView>;
}

function BudgetSheet({ budget, registers, onClose, onSaved }) {
  const theme = useTheme();
  const { token } = useAuth();
  const editing = Boolean(budget);
  const openRegisters = registers.filter((r) => r.status === "open");

  const [registerId, setRegisterId] = useState("");
  const [name, setName] = useState(budget?.name ?? "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(ymd(new Date()));
  const [recipient, setRecipient] = useState(budget?.recipient ?? "");
  const [description, setDescription] = useState(budget?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim()) { setError("Enter a budget name."); return; }
    setSaving(true); setError("");
    try {
      if (editing) {
        // The backend only lets name, recipient and notes change after allocation.
        await apiService.updateExpenseBudget(token, budget.id, { name: name.trim(), recipient: recipient.trim(), description: description.trim() });
      } else {
        if (!registerId) throw Object.assign(new Error("Choose an open cash register."), { status: 0 });
        if (num(amount) <= 0) throw Object.assign(new Error("Enter an amount greater than 0."), { status: 0 });
        if (!isYmd(date)) throw Object.assign(new Error("Enter the date as YYYY-MM-DD."), { status: 0 });
        await apiService.createExpenseBudget(token, {
          cash_register_id: Number(registerId), name: name.trim(), allocated_amount: num(amount),
          allocated_date: date, recipient: recipient.trim() || null, description: description.trim() || null,
        });
      }
      onSaved();
    } catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  return <Sheet visible title={editing ? "Edit budget" : "Allocate budget"} onClose={onClose}>
    <ErrorBox theme={theme} text={error} />
    <Field label="Budget name" value={name} onChangeText={setName} placeholder="e.g. November supplies" />
    {!editing ? <>
      {openRegisters.length ? <ChipRow label="Cash register" options={openRegisters.map((r) => ({ value: String(r.id), label: `${r.name}${r.branch?.name ? ` · ${r.branch.name}` : ""}` }))} value={registerId} onChange={setRegisterId} />
        : <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 12 }}>No open cash register. Open one first.</Text>}
      <Field label="Amount (Ks)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" hint="This cash is added to the register." />
      <Field label="Allocated date (YYYY-MM-DD)" value={date} onChangeText={setDate} autoCapitalize="none" />
    </> : <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginBottom: 12 }}>Register, amount and date can't be changed after allocation.</Text>}
    <Field label="Recipient" value={recipient} onChangeText={setRecipient} placeholder="Optional — who can use it" />
    <Field label="Notes" value={description} onChangeText={setDescription} multiline placeholder="Optional" />
    <Button theme={theme} title={editing ? "Save changes" : "Allocate"} busy={saving} onPress={submit} />
  </Sheet>;
}
