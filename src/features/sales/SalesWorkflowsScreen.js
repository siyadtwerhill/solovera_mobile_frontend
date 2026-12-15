import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { useAuth } from "../../contexts/AuthContext";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";

const METHODS = [["cash", "Cash"], ["card", "Card"], ["mobile_wallet", "Mobile wallet"], ["bank_transfer", "Bank transfer"]];
const CUSTOMER = [["hidden", "Don't ask"], ["optional", "Optional"], ["required", "Required"]];
const rows = (v) => (Array.isArray(v) ? v : v?.branches ?? v?.data ?? []);
const blank = () => ({ name: "", branch_id: null, is_default: false, is_active: true, rules: { customer_mode: "optional", allow_discount: true, max_discount_percent: null, allowed_payment_methods: METHODS.map(([k]) => k), allow_partial: false, allow_credit: false, allow_alternate_units: false } });

function summary({ rules: r }) {
  return [
    r.customer_mode === "required" ? "Customer required" : r.customer_mode === "hidden" ? "No customer step" : "Customer optional",
    r.allow_discount ? (r.max_discount_percent != null ? `discounts up to ${Number(r.max_discount_percent)}%` : "discounts allowed") : "no discounts",
    METHODS.filter(([k]) => r.allowed_payment_methods.includes(k)).map(([, l]) => l).join(", "),
    r.allow_credit ? "credit sales" : r.allow_partial ? "part payment" : "paid in full",
  ].join(". ") + ".";
}

export default function SalesWorkflowsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token } = useAuth();
  const [list, setList] = useState([]);
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setBusy(true); setError("");
    try {
      setList(rows(await apiService.getSalesWorkflows(token)));
      setBranches(rows(await apiService.getBranches(token).catch(() => [])));
    } catch (e) { setError(e.message || "Couldn't load sales flows."); }
    finally { setBusy(false); }
  }, [token]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const text = (size = 13, color = theme.text, family = fontFamily.medium) => ({ color, fontSize: size, fontFamily: family });
  const box = { borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, borderRadius: 14, padding: 13, marginBottom: 10 };
  const input = { ...box, ...text(14), backgroundColor: theme.field, padding: 11 };
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const rule = (patch) => setForm((f) => ({ ...f, rules: { ...f.rules, ...patch } }));

  const button = (label, onPress, solid = true, color = theme.primaryDark) => (
    <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={{ minHeight: 46, borderRadius: 13, borderWidth: 1, borderColor: color, backgroundColor: solid ? color : "transparent", alignItems: "center", justifyContent: "center", marginBottom: 10, opacity: busy ? 0.6 : 1 }}>
      <Text style={text(14, solid ? "#fff" : color, fontFamily.bold)}>{label}</Text>
    </Pressable>
  );
  const chips = (options, isOn, onPress) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
      {options.map(([key, label]) => (
        <Pressable key={String(key)} accessibilityRole="button" accessibilityState={{ selected: isOn(key) }} onPress={() => onPress(key)} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: isOn(key) ? theme.primary : theme.border, backgroundColor: isOn(key) ? theme.soft : theme.field }}>
          <Text style={text(12)}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
  const toggle = (label, value, onChange) => (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
      <Text style={[text(), { flex: 1 }]}>{label}</Text>
      <Switch accessibilityLabel={label} value={Boolean(value)} onValueChange={onChange} trackColor={{ true: theme.primary, false: theme.border }} />
    </View>
  );
  const heading = (label) => <Text style={[text(12, theme.textSoft, fontFamily.semibold), { marginBottom: 6 }]}>{label}</Text>;

  async function run(action) {
    setBusy(true); setError("");
    try { await action(); setForm(null); await load(); }
    catch (e) { setError(Object.values(e.errors ?? {}).flat()[0] || e.message || "That didn't save. Try again."); setBusy(false); }
  }

  function save() {
    const r = form.rules;
    const max = String(r.max_discount_percent ?? "").trim();
    if (!form.name.trim()) return setError("Give the flow a name.");
    if (!r.allowed_payment_methods.length) return setError("Pick at least one payment method.");
    if (max && !(Number(max) >= 0 && Number(max) <= 100)) return setError("Maximum discount must be 0 to 100.");
    const body = { name: form.name.trim(), branch_id: form.branch_id, is_default: Boolean(form.is_default), is_active: Boolean(form.is_active), rules: { ...r, max_discount_percent: max ? Number(max) : null } };
    run(() => (form.id ? apiService.updateSalesWorkflow(token, form.id, body) : apiService.createSalesWorkflow(token, body)));
  }

  const remove = () => Alert.alert("Delete sales flow?", `"${form.name}" will be removed. Past sales keep their rules.`, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => run(() => apiService.deleteSalesWorkflow(token, form.id)) },
  ]);

  const r = form?.rules;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => { setError(""); form ? setForm(null) : router.back(); }} style={{ paddingVertical: 8 }}><Text style={text(13, theme.primaryDark)}>{form ? "Cancel" : "Back"}</Text></Pressable>
        <Text style={[text(22, theme.text, fontFamily.extraBold), { marginBottom: 12 }]}>{form ? (form.id ? "Edit sales flow" : "New sales flow") : "Sales flows"}</Text>
        {error ? <Text accessibilityRole="alert" style={[text(12, theme.coral), { marginBottom: 10 }]}>{error}</Text> : null}

        {!form ? <>
          {button("New sales flow", () => { setError(""); setForm(blank()); })}
          {busy ? <ActivityIndicator color={theme.primary} /> : list.map((w) => {
            const full = { ...blank(), ...w, rules: { ...blank().rules, ...w.rules } };
            return (
              <Pressable key={w.id} onPress={() => { setError(""); setForm(full); }} style={[box, { opacity: full.is_active ? 1 : 0.55 }]}>
                <Text style={text(15, theme.text, fontFamily.bold)}>{w.name}{full.is_default ? " (default)" : ""}</Text>
                <Text style={[text(11, theme.primaryDark), { marginTop: 2 }]}>{branches.find((b) => b.id === w.branch_id)?.name ?? (w.branch_id ? "One branch" : "All branches")}{full.is_active ? "" : ", turned off"}</Text>
                <Text style={[text(12, theme.muted, fontFamily.regular), { marginTop: 6 }]}>{summary(full)}</Text>
              </Pressable>
            );
          })}
          {!busy && !list.length ? <Text style={text(13, theme.muted)}>The POS is using the built-in Standard flow. Create one to change what cashiers can do.</Text> : null}
        </> : <>
          <TextInput accessibilityLabel="Flow name" placeholder="Flow name, e.g. Wholesale counter" placeholderTextColor={theme.muted} value={form.name} maxLength={100} onChangeText={(name) => set({ name })} style={input} />
          {heading("Used at")}
          {chips([[null, "All branches"], ...branches.map((b) => [b.id, b.name])], (k) => form.branch_id === k, (branch_id) => set({ branch_id }))}
          {heading("Customer")}
          {chips(CUSTOMER, (k) => r.customer_mode === k, (k) => rule({ customer_mode: k, ...(k === "hidden" ? { allow_partial: false, allow_credit: false } : {}) }))}
          {heading("Payment methods")}
          {chips(METHODS, (k) => r.allowed_payment_methods.includes(k), (k) => rule({ allowed_payment_methods: r.allowed_payment_methods.includes(k) ? r.allowed_payment_methods.filter((m) => m !== k) : [...r.allowed_payment_methods, k] }))}
          <View style={box}>
            {toggle("Allow discounts", r.allow_discount, (v) => rule({ allow_discount: v }))}
            {r.allow_discount ? <TextInput accessibilityLabel="Maximum discount percent" placeholder="Maximum discount % (blank for no limit)" placeholderTextColor={theme.muted} keyboardType="decimal-pad" value={String(r.max_discount_percent ?? "")} onChangeText={(v) => rule({ max_discount_percent: v })} style={input} /> : null}
            {r.customer_mode !== "hidden" ? <>
              {toggle("Allow part payment", r.allow_partial, (v) => rule({ allow_partial: v }))}
              {toggle("Allow credit (pay later)", r.allow_credit, (v) => rule({ allow_credit: v }))}
            </> : null}
            {toggle("Sell in other units (box, pack)", r.allow_alternate_units, (v) => rule({ allow_alternate_units: v }))}
            {toggle("Use as default", form.is_default, (is_default) => set({ is_default }))}
            {toggle("Active", form.is_active, (is_active) => set({ is_active }))}
          </View>
          {button(busy ? "Saving…" : "Save sales flow", save)}
          {form.id ? button("Delete sales flow", remove, false, theme.coral) : null}
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}
