import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Banknote, ChevronRight, Clock3, Plus } from "lucide-react-native";
import Button from "../../components/Button";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";

const money = (value) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value ?? 0))} Ks`;
const rowsOf = (value) => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : Array.isArray(value?.branches) ? value.branches : [];
const dateTime = (value) => value ? new Date(value).toLocaleString() : "—";

function Card({ children, style }) {
  const theme = useTheme();
  return <View style={[{ backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 17, padding: 15, marginBottom: 11 }, style]}>{children}</View>;
}

function Field({ label, value, onChangeText, placeholder, keyboardType = "default", multiline = false }) {
  const theme = useTheme();
  return <View style={{ gap: 6, marginBottom: 12 }}>
    <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12 }}>{label}</Text>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={theme.muted} keyboardType={keyboardType} multiline={multiline} style={{ minHeight: multiline ? 76 : 46, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, color: theme.text, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fontFamily.regular, textAlignVertical: multiline ? "top" : "center" }} />
  </View>;
}

function Page({ children }) {
  const theme = useTheme();
  return <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1, backgroundColor: theme.page }}>{children}</SafeAreaView>;
}

function ScreenTitle({ title, subtitle, action }) {
  const theme = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 15 }}>
    <View style={{ flex: 1, paddingRight: 10 }}><Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 22 }}>{title}</Text>{subtitle ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>{subtitle}</Text> : null}</View>
    {action || null}
  </View>;
}

function ActionModal({ visible, title, children, onClose }) {
  const theme = useTheme();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={{ flex: 1, justifyContent: "center", padding: 18, backgroundColor: "rgba(0,0,0,.62)" }}>
      <View style={{ maxHeight: "90%", borderRadius: 20, padding: 18, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }}>
        <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 18, marginBottom: 15 }}>{title}</Text>
        <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View>
    </View>
  </Modal>;
}

export function CashRegistersScreen() {
  const theme = useTheme(); const router = useRouter(); const { token, role } = useAuth(); const { can, features } = usePermissions();
  const [registers, setRegisters] = useState([]); const [branches, setBranches] = useState([]); const [selectedBranch, setSelectedBranch] = useState("");
  const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState("");
  const [modal, setModal] = useState(""); const [target, setTarget] = useState(null); const [name, setName] = useState(""); const [notes, setNotes] = useState(""); const [amount, setAmount] = useState(""); const [note, setNote] = useState(""); const [saving, setSaving] = useState(false);
  const owner = role === "shop_owner" || role === "superadmin";
  const enabled = features?.cash_register !== false;
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); setError("");
    try {
      const list = await apiService.getCashRegisters(token);
      setRegisters(rowsOf(list));
      if (owner && can("cash_registers.create")) {
        const branchList = rowsOf(await apiService.getBranches(token));
        setBranches(branchList);
        setSelectedBranch((current) => current || String(branchList[0]?.id ?? ""));
      }
    } catch (cause) { setError(cause.message || "Couldn't load cash registers."); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token, owner, can]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const startAction = (kind, register) => { setTarget(register); setModal(kind); setAmount(""); setNote(""); };
  const submitAction = async () => {
    if (!target) return;
    setSaving(true);
    try {
      if (modal === "open") await apiService.openCashRegister(token, target.id, amount);
      if (modal === "close") await apiService.closeCashRegister(token, target.id, { counted_balance: amount, note: note.trim() || undefined });
      if (modal === "transaction") await apiService.addCashRegisterTransaction(token, target.id, { transaction_type: note, amount, description: name.trim() || undefined });
      setModal(""); await load(true);
      if (modal === "close") Alert.alert("Register closed", "The counted cash and variance have been recorded.");
    } catch (cause) { Alert.alert("Couldn't complete action", cause.message || "Please check the values and try again."); }
    finally { setSaving(false); }
  };
  const createRegister = async () => {
    setSaving(true);
    try {
      await apiService.createCashRegister(token, { name: name.trim(), notes: notes.trim() || undefined, ...(owner ? { branch_id: selectedBranch } : {}) });
      setModal(""); setName(""); setNotes(""); await load(true);
    } catch (cause) { Alert.alert("Couldn't create register", cause.message || "Check the name and branch and try again."); }
    finally { setSaving(false); }
  };

  if (!can("cash_registers.view")) return <Page><View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 26 }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 17 }}>Cash register access required</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, textAlign: "center", marginTop: 7 }}>Ask the shop owner to grant cash_registers.view.</Text></View></Page>;
  if (!enabled) return <Page><View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 26 }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 17 }}>Cash registers are turned off</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, textAlign: "center", marginTop: 7 }}>Ask the shop owner to enable this feature in shop settings.</Text></View></Page>;

  return <Page><ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={theme.primary} />}>
    <ScreenTitle title="Cash registers" subtitle="Open drawers, track cash movement, and reconcile each shift." action={can("cash_registers.create") ? <Pressable onPress={() => { setName(""); setNotes(""); setModal("create"); }} style={{ width: 43, height: 43, borderRadius: 14, backgroundColor: theme.primary, alignItems: "center", justifyContent: "center" }}><Plus size={21} color={theme.onPrimary} /></Pressable> : null} />
    {error ? <Card><Text style={{ color: theme.coral, fontFamily: fontFamily.medium }}>{error}</Text><Pressable onPress={() => load()} style={{ marginTop: 8 }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold }}>Try again</Text></Pressable></Card> : null}
    {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} /> : registers.length ? registers.map((register) => <Card key={register.id}>
      <Pressable onPress={() => router.push({ pathname: "/(app)/cash-registers/[registerId]", params: { registerId: String(register.id) } })}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text numberOfLines={1} style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 16, flex: 1 }}>{register.name}</Text><Text style={{ color: register.status === "open" ? theme.primaryDark : theme.muted, fontFamily: fontFamily.bold, fontSize: 11 }}>{register.status === "open" ? "OPEN" : "CLOSED"}</Text></View>
        <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 5 }}>{register.branch?.name || "Branch"}{register.assigned_to ? ` · Assigned` : ""}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 13 }}><View><Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 11 }}>{register.status === "open" ? "Current drawer" : "Last counted"}</Text><Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 20, marginTop: 2 }}>{money(register.current_balance ?? register.counted_balance ?? 0)}</Text></View><ChevronRight size={19} color={theme.muted} /></View>
      </Pressable>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 13 }}>
        {register.status === "open" && can("cash_registers.edit") ? <Button title="Cash movement" variant="secondary" onPress={() => startAction("transaction", register)} /> : null}
        {register.status === "open" && can("cash_registers.close") ? <Button title="Close shift" onPress={() => startAction("close", register)} /> : null}
        {register.status !== "open" && can("cash_registers.open") ? <Button title="Open register" onPress={() => startAction("open", register)} /> : null}
      </View>
    </Card>) : <Card style={{ alignItems: "center", paddingVertical: 26 }}><Banknote size={25} color={theme.muted} /><Text style={{ color: theme.text, fontFamily: fontFamily.bold, marginTop: 10 }}>No cash registers yet</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, textAlign: "center", marginTop: 4 }}>Create a register for a branch, then record opening cash before sales.</Text></Card>}
    {can("cash_registers.audit") ? <Pressable onPress={() => router.push("/(app)/cash-registers/audit")} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 5 }}><Clock3 size={16} color={theme.primaryDark} /><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold, fontSize: 13 }}>View register audit</Text></Pressable> : null}
  </ScrollView>

  <ActionModal visible={!!modal} title={modal === "create" ? "Create cash register" : modal === "open" ? `Open ${target?.name || "register"}` : modal === "close" ? `Close ${target?.name || "register"}` : "Record cash movement"} onClose={() => setModal("")}>
    {modal === "create" ? <>
      <Field label="Register name" value={name} onChangeText={setName} placeholder="e.g. Front counter" />
      {owner ? <View style={{ marginBottom: 12 }}><Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 7 }}>Branch</Text><ScrollView horizontal>{branches.map((branch) => <Pressable key={branch.id} onPress={() => setSelectedBranch(String(branch.id))} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: 20, marginRight: 7, backgroundColor: selectedBranch === String(branch.id) ? theme.soft : theme.field, borderWidth: 1, borderColor: selectedBranch === String(branch.id) ? theme.primary : theme.border }}><Text style={{ color: theme.text, fontFamily: fontFamily.medium }}>{branch.name}</Text></Pressable>)}</ScrollView></View> : null}
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Optional details" multiline />
      <Button title="Create register" loading={saving} disabled={!name.trim() || (owner && !selectedBranch)} onPress={createRegister} />
    </> : <>
      {modal === "open" ? <Field label="Opening cash (Ks)" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" /> : null}
      {modal === "close" ? <><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, marginBottom: 10 }}>Expected: {money(target?.expected_balance ?? target?.current_balance)}</Text><Field label="Counted cash (Ks)" value={amount} onChangeText={setAmount} placeholder="Enter drawer count" keyboardType="decimal-pad" /><Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Shift handover note" /></> : null}
      {modal === "transaction" ? <><View style={{ flexDirection: "row", gap: 7, marginBottom: 12 }}>{["payout", "drop", "adjustment"].map((type) => <Pressable key={type} onPress={() => setNote(type)} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, backgroundColor: note === type ? theme.soft : theme.field, borderWidth: 1, borderColor: note === type ? theme.primary : theme.border }}><Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 11 }}>{type === "payout" ? "Payout" : type === "drop" ? "Cash drop" : "Adjustment"}</Text></Pressable>)}</View><Field label="Amount (Ks)" value={amount} onChangeText={setAmount} placeholder="Enter amount" keyboardType="decimal-pad" /><Field label="Reason" value={name} onChangeText={setName} placeholder="What is this movement for?" multiline /></> : null}
      <View style={{ flexDirection: "row", gap: 9 }}><View style={{ flex: 1 }}><Button title="Cancel" variant="secondary" onPress={() => setModal("")} /></View><View style={{ flex: 1 }}><Button title={modal === "open" ? "Open register" : modal === "close" ? "Close and reconcile" : "Save movement"} loading={saving} disabled={!amount || (modal === "transaction" && (!note || !name.trim()))} onPress={submitAction} /></View></View>
    </>}
  </ActionModal>
  </Page>;
}

export function CashRegisterDetailScreen() {
  const theme = useTheme(); const router = useRouter(); const { token } = useAuth(); const { can } = usePermissions(); const { registerId } = useLocalSearchParams();
  const [register, setRegister] = useState(null); const [transactions, setTransactions] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const load = useCallback(async () => { setLoading(true); setError(""); try { const [item, txs] = await Promise.all([apiService.getCashRegister(token, registerId), apiService.getCashRegisterTransactions(token, registerId)]); setRegister(item); setTransactions(rowsOf(txs)); } catch (cause) { setError(cause.message || "Couldn't load register activity."); } finally { setLoading(false); } }, [token, registerId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return <Page><ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.primary} />}>
    <ScreenTitle title={register?.name || "Register details"} subtitle={register?.branch?.name || "Cash activity"} action={<Pressable onPress={() => router.back()} style={{ padding: 9 }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold }}>Back</Text></Pressable>} />
    {loading ? <ActivityIndicator color={theme.primary} /> : error ? <Card><Text style={{ color: theme.coral }}>{error}</Text><Button title="Try again" variant="secondary" onPress={load} /></Card> : <>
      <Card><Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 12 }}>Current drawer balance</Text><Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 28, marginTop: 5 }}>{money(register?.current_balance)}</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, marginTop: 6 }}>Status: {register?.status} · Opened {dateTime(register?.opened_at)}</Text></Card>
      <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15, marginBottom: 8 }}>Recent transactions</Text>
      {transactions.length ? transactions.map((tx) => <Card key={tx.id} style={{ paddingVertical: 12 }}><View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, textTransform: "capitalize", flex: 1 }}>{String(tx.transaction_type || "movement").replaceAll("_", " ")}</Text><Text style={{ color: Number(tx.amount) < 0 ? theme.coral : theme.primaryDark, fontFamily: fontFamily.bold }}>{money(tx.amount)}</Text></View><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 5 }}>{tx.description || "No note"} · {dateTime(tx.created_at)}</Text><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>Recorded by {tx.created_by?.name || "System"}</Text></Card>) : <Card><Text style={{ color: theme.muted, fontFamily: fontFamily.regular }}>No cash movements recorded yet.</Text></Card>}
    </>}
  </ScrollView></Page>;
}

export function CashRegisterAuditScreen() {
  const theme = useTheme(); const { token } = useAuth(); const { can } = usePermissions();
  const [logs, setLogs] = useState([]); const [selectedLog, setSelectedLog] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const load = useCallback(async () => { setLoading(true); try { const result = await apiService.getCashRegisterAudit(token, { per_page: 50 }); setLogs(rowsOf(result)); setError(""); } catch (cause) { setError(cause.message || "Couldn't load register audit."); } finally { setLoading(false); } }, [token]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!can("cash_registers.audit")) return <Page><View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24 }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold }}>Audit permission required</Text></View></Page>;
  return <Page><ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.primary} />}>
    <ScreenTitle title="Register audit" subtitle="Cash register actions and balance changes" />
    {error ? <Card><Text style={{ color: theme.coral }}>{error}</Text></Card> : null}
    {loading ? <ActivityIndicator color={theme.primary} /> : logs.length ? logs.map((log) => <Pressable key={log.id} onPress={() => setSelectedLog(log)}><Card style={{ paddingVertical: 12 }}><View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, flex: 1 }}>{log.description || log.action}</Text><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 11 }}>{log.action}</Text></View><Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 5 }}>{log.register?.name || "Register"} · {log.branch?.name || "Branch"} · {dateTime(log.created_at)}</Text>{log.user?.name ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>By {log.user.name}</Text> : null}{log.amount != null ? <Text style={{ color: theme.text, fontFamily: fontFamily.bold, marginTop: 6 }}>{money(log.amount)} · {money(log.balance_before)} → {money(log.balance_after)}</Text> : null}<Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 10, marginTop: 7 }}>Tap for full details</Text></Card></Pressable>) : <Card><Text style={{ color: theme.muted, fontFamily: fontFamily.regular }}>No register audit entries yet.</Text></Card>}
  </ScrollView>
  <ActionModal visible={!!selectedLog} title="Audit entry details" onClose={() => setSelectedLog(null)}>
    {selectedLog ? <>
      {[["Action", selectedLog.action], ["Description", selectedLog.description], ["Register", selectedLog.register?.name], ["Branch", selectedLog.branch?.name], ["Recorded by", selectedLog.user?.name], ["Date and time", dateTime(selectedLog.created_at)], ["Amount", selectedLog.amount == null ? null : money(selectedLog.amount)], ["Balance before", selectedLog.balance_before == null ? null : money(selectedLog.balance_before)], ["Balance after", selectedLog.balance_after == null ? null : money(selectedLog.balance_after)], ["Sale", selectedLog.sale_id ? `Sale #${selectedLog.sale_id}${selectedLog.sale?.total_amount != null ? ` · ${money(selectedLog.sale.total_amount)}` : ""}` : null], ["IP address", selectedLog.ip_address]].filter(([, value]) => value != null && value !== "").map(([label, value]) => <View key={label} style={{ paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: theme.border }}><Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 11 }}>{label}</Text><Text selectable style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13, marginTop: 3 }}>{String(value)}</Text></View>)}
      {selectedLog.meta && Object.keys(selectedLog.meta).length ? <View style={{ marginTop: 12 }}><Text style={{ color: theme.text, fontFamily: fontFamily.bold, marginBottom: 6 }}>Additional details</Text><Text selectable style={{ color: theme.textSoft, backgroundColor: theme.field, borderRadius: 11, padding: 11, fontFamily: fontFamily.regular, fontSize: 11 }}>{JSON.stringify(selectedLog.meta, null, 2)}</Text></View> : null}
      <View style={{ marginTop: 14 }}><Button title="Done" variant="secondary" onPress={() => setSelectedLog(null)} /></View>
    </> : null}
  </ActionModal>
  </Page>;
}
