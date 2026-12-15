import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { ArrowDownLeft, ArrowUpRight, Landmark, ShieldCheck, Smartphone } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { money, dateTimeText, listOf } from "../common/helpers";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Pill, Sheet, ToggleRow, errorText, handleActionError, isForbidden } from "../team/TeamUi";
import Segments from "../common/Segments";
import { AddButton, Intro, Row, SearchPill } from "../common/Ui";

const TX_TYPES = [
  { value: "", label: "All" }, { value: "in", label: "Money in" }, { value: "out", label: "Money out" },
];
const TX_SOURCES = [
  { value: "", label: "All sources" }, { value: "sale", label: "Sales" }, { value: "expense", label: "Expenses" },
  { value: "reimbursement", label: "Reimbursements" }, { value: "manual", label: "Manual" },
];

function AccountSheet({ token, account, branches, onClose, onSaved, theme }) {
  const editing = !!account;
  const [bankName, setBankName] = useState(account?.bank_name || "");
  const [type, setType] = useState(account?.account_type || "bank");
  const [name, setName] = useState(account?.account_name || "");
  const [number, setNumber] = useState(account?.account_number || "");
  const [branchId, setBranchId] = useState(account?.branch_id ? String(account.branch_id) : "");
  const [notes, setNotes] = useState(account?.notes || "");
  const [active, setActive] = useState(account ? account.is_active !== false : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true); setError("");
    const body = {
      bank_name: bankName.trim(), account_type: type, account_name: name.trim(),
      account_number: number.trim(), notes: notes.trim() || null,
      branch_id: branchId ? Number(branchId) : null,
      ...(editing ? { is_active: active } : {}),
    };
    try {
      if (editing) await apiService.updateBankAccount(token, account.id, body);
      else await apiService.storeBankAccount(token, body);
      onSaved();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  const valid = bankName.trim() && name.trim() && /^[+0-9][0-9\s\-]*$/.test(number.trim());
  return <Sheet visible onClose={onClose} title={editing ? "Edit account" : "Add bank account"}>
    {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
    <Field label="Bank / wallet name" value={bankName} onChangeText={setBankName} placeholder="KBZ Bank" />
    <ChipRow label="Type" options={[{ value: "bank", label: "Bank" }, { value: "mobile_wallet", label: "Mobile wallet" }]} value={type} onChange={setType} />
    <Field label="Account name" value={name} onChangeText={setName} placeholder="Shop current account" />
    <Field label="Account number" value={number} onChangeText={setNumber} placeholder="1234567890" keyboardType="number-pad" />
    {branches.length ? <ChipRow label="Branch (blank = all branches)" options={[{ value: "", label: "All branches" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} value={branchId} onChange={setBranchId} /> : null}
    <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Used for supplier payments" multiline />
    {editing ? <ToggleRow label="Active" hint="Inactive accounts are hidden from payment choices." value={active} onValueChange={setActive} /> : null}
    <Button theme={theme} title={editing ? "Save changes" : "Add account"} busy={busy} disabled={!valid} onPress={save} />
  </Sheet>;
}

function TxRow({ t, sub, meta }) {
  const theme = useTheme();
  const isIn = t.type === "in";
  return <Row icon={isIn ? ArrowDownLeft : ArrowUpRight}
    title={t.description || (isIn ? "Money in" : "Money out")}
    sub={sub} meta={meta}
    value={`${isIn ? "+" : "−"}${money(t.amount)}`}
    tag={isIn ? "In" : "Out"} tone={isIn ? theme.primaryDark : theme.coral} />;
}

function SmallButton({ label, onPress }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: theme.soft }}>
    <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>{label}</Text>
  </Pressable>;
}

function TransactionsSheet({ token, account, onClose, theme }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!account) { setRows([]); return; }
    setLoading(true); setError("");
    apiService.getBankAccountTransactions(token, account.id, { per_page: 50 })
      .then((res) => setRows(res?.data || listOf(res)))
      .catch((e) => setError(e.message || "Could not load transactions."))
      .finally(() => setLoading(false));
  }, [token, account]);

  return <Sheet visible={!!account} title={account ? `${account.bank_name} · ${account.account_name}` : ""} onClose={onClose}>
    {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
    {loading ? <ActivityIndicator color={theme.primary} /> : rows.length ? rows.map((t) => <TxRow key={t.id} t={t}
      sub={[dateTimeText(t.created_at), t.branch?.name, t.creator?.name].filter(Boolean).join(" · ")}
      meta={`Balance ${t.balance_after != null ? money(t.balance_after) : "—"}`} />) : <Empty theme={theme} title="No transactions" detail="Money in and out for this account will appear here." />}
  </Sheet>;
}

function IntegritySheet({ token, visible, onClose, theme }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setReport(null); setError("");
    apiService.getBankIntegrity(token)
      .then(setReport)
      .catch((e) => setError(e.message || "Integrity check failed."));
  }, [token, visible]);

  return <Sheet visible={visible} title="Ledger integrity" onClose={onClose}>
    {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
    {!report ? <ActivityIndicator color={theme.primary} /> : <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: report.ok ? `${theme.primary}55` : `${theme.coral}55`, backgroundColor: report.ok ? theme.soft : `${theme.coral}10` }}>
        <ShieldCheck size={18} color={report.ok ? theme.primaryDark : theme.coral} />
        <Text style={{ flex: 1, color: report.ok ? theme.primaryDark : theme.coral, fontFamily: fontFamily.bold, fontSize: 13 }}>
          {report.ok ? "All account ledgers check out" : "Problems found — review the accounts below"}
        </Text>
      </View>
      {(report.accounts || []).map((a) => {
        const ok = a.chain_breaks === 0 && a.missing_balance === 0 && a.balance_matches !== false;
        return <Card key={a.account_id} theme={theme} style={{ marginBottom: 8, padding: 11 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ flex: 1, color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{a.name}</Text>
            <Pill text={ok ? "OK" : "Check"} tone={ok ? "primary" : "danger"} />
          </View>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 3 }}>
            {a.rows} rows · ledger balance {a.ledger_balance != null ? money(a.ledger_balance) : "—"}
          </Text>
          {a.chain_breaks ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 11, marginTop: 2 }}>{a.chain_breaks} balance break(s)</Text> : null}
          {a.missing_balance ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 11, marginTop: 2 }}>{a.missing_balance} row(s) without a balance</Text> : null}
          {(a.breaks || []).slice(0, 5).map((b) => <Text key={b.transaction_id} style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 10, marginTop: 1 }}>
            Tx #{b.transaction_id}: expected {b.expected}, found {b.actual}
          </Text>)}
        </Card>;
      })}
    </>}
  </Sheet>;
}

function AccountsPanel({ token, isOwner, branches, onNeedBranches }) {
  const theme = useTheme();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [txAccount, setTxAccount] = useState(null);
  const [integrity, setIntegrity] = useState(false);

  const load = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const res = await apiService.getBankAccounts(token, { all: isOwner ? 1 : undefined });
      setRows(Array.isArray(res) ? res : listOf(res));
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to view bank accounts.");
      else setError(e.message || "Could not load bank accounts.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, isOwner]);
  useEffect(() => { load(); }, [load]);

  const toggleActive = (a) => {
    if (!a.account_number) { onNeedBranches?.(); setEditing(a); return; }
    const next = a.is_active === false;
    Alert.alert(next ? "Reactivate account?" : "Deactivate account?", `${a.bank_name} · ${a.account_name}`, [
      { text: "Cancel", style: "cancel" },
      { text: next ? "Reactivate" : "Deactivate", onPress: async () => {
        try { await apiService.updateBankAccount(token, a.id, {
          bank_name: a.bank_name, account_type: a.account_type, account_name: a.account_name,
          account_number: a.account_number, notes: a.notes, branch_id: a.branch_id ?? null, is_active: next,
        }); load(true); }
        catch (e) { handleActionError(e, setError); }
      } },
    ]);
  };

  if (loading) return <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />;
  if (forbidden) return <Forbidden detail={forbidden} onRetry={load} />;

  return <>
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />}>
      {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}
      <Intro hint="Tap an account to see its ledger" action={isOwner ? <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Check ledger integrity" onPress={() => setIntegrity(true)} style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}>
          <ShieldCheck size={20} color={theme.primaryDark} />
        </Pressable>
        <AddButton accessibilityLabel="Add bank account" onPress={() => { onNeedBranches?.(); setCreating(true); }} />
      </View> : null} />
      {rows.length ? rows.map((a) => <View key={a.id} style={{ opacity: a.is_active === false ? 0.55 : 1 }}>
        <Row icon={a.account_type === "mobile_wallet" ? Smartphone : Landmark}
          title={a.bank_name}
          sub={a.account_name}
          meta={[a.number_masked || a.account_number, a.branch?.name, a.notes].filter(Boolean).join(" · ")}
          tag={a.is_active === false ? "Inactive" : "Active"}
          tone={a.is_active === false ? theme.muted : theme.primaryDark}
          onPress={() => setTxAccount(a)}>
          {isOwner ? <>
            <SmallButton label="Edit" onPress={() => setEditing(a)} />
            <SmallButton label={a.is_active === false ? "Reactivate" : "Deactivate"} onPress={() => toggleActive(a)} />
          </> : null}
        </Row>
      </View>) : <Empty theme={theme} title="No bank accounts" detail={isOwner ? "Add the accounts the shop pays from." : "Your manager has not added bank accounts yet."} />}
      {!isOwner ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginBottom: 20 }}>Account numbers are masked for staff.</Text> : null}
    </ScrollView>
    {(creating || editing) ? <AccountSheet token={token} account={editing} branches={branches} theme={theme}
      onClose={() => { setCreating(false); setEditing(null); }} onSaved={() => { setCreating(false); setEditing(null); load(true); }} /> : null}
    <TransactionsSheet token={token} account={txAccount} onClose={() => setTxAccount(null)} theme={theme} />
    <IntegritySheet token={token} visible={integrity} onClose={() => setIntegrity(false)} theme={theme} />
  </>;
}

function LedgerPanel({ token, isOwner, accounts }) {
  const theme = useTheme();
  const [type, setType] = useState("");
  const [source, setSource] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const latest = useRef(0);
  const load = useCallback(async () => {
    const id = ++latest.current;
    setLoading(true); setError("");
    try {
      const res = await apiService.getBankAuditLog(token, { type, source, search: search.trim(), per_page: 50 });
      if (id === latest.current) setData(res);
    } catch (e) { if (id === latest.current) setError(e.message || "Could not load the ledger."); }
    finally { if (id === latest.current) setLoading(false); }
  }, [token, type, source, search]);
  useEffect(() => { const timer = setTimeout(load, 300); return () => clearTimeout(timer); }, [load]);

  const rows = data?.page?.data || [];
  const summary = data?.summary;
  return <ScrollView>
    <Segments options={TX_TYPES} value={type} onChange={setType} />
    <Segments options={TX_SOURCES} value={source} onChange={setSource} />
    <SearchPill value={search} onChangeText={setSearch} placeholder="Search descriptions" />
    {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}
    {summary ? <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
      {[["In", summary.total_in], ["Out", summary.total_out], ["Net", summary.net]].map(([label, v]) =>
        <View key={label} style={{ flex: 1, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, padding: 10 }}>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.semibold, fontSize: 10, textTransform: "uppercase" }}>{label}</Text>
          <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 15 }}>{money(v)}</Text>
        </View>)}
    </View> : null}
    {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 20 }} /> : rows.length ? rows.map((t) => <TxRow key={t.id} t={t}
      sub={t.account ? `${t.account.bank_name} · ${t.account.account_name}` : "—"}
      meta={[dateTimeText(t.created_at), t.branch?.name].filter(Boolean).join(" · ")} />) : <Empty theme={theme} title="No ledger rows" detail="Bank and wallet transactions will appear here." />}
  </ScrollView>;
}

export function BankAccountsScreen() {
  const theme = useTheme();
  const { token, user, role } = useAuth();
  const params = useLocalSearchParams();
  const isOwner = role === "shop_owner" || role === "superadmin";
  const [tab, setTab] = useState(params.tab === "ledger" ? "ledger" : "accounts");
  const [branches, setBranches] = useState([]);

  useEffect(() => {
    if (isOwner) {
      apiService.getBranches(token).then((res) => setBranches(res?.data || res?.branches?.data || res?.branches || listOf(res))).catch(() => {});
    }
  }, [token, isOwner]);

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["top"]}>
    <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
      <Heading theme={theme} title="Bank accounts" />
      <Segments options={[{ value: "accounts", label: "Accounts" }, { value: "ledger", label: "Ledger" }]} value={tab} onChange={setTab} />
    </View>
    <View style={{ flex: 1, paddingHorizontal: 16 }}>
      {tab === "accounts" ? <AccountsPanel token={token} isOwner={isOwner} branches={branches} theme={theme} /> : <LedgerPanel token={token} isOwner={isOwner} accounts={branches} theme={theme} />}
    </View>
  </SafeAreaView>;
}
