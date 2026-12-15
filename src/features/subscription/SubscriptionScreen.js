import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "../../contexts/AuthContext";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";

// Fill in the accounts shop owners should pay into. The API doesn't return these.
const PAY_TO = { kbz_pay: "", wave_pay: "", bank_transfer: "", other: "" };
const METHODS = [["kbz_pay", "KBZPay"], ["wave_pay", "WavePay"], ["bank_transfer", "Bank transfer"], ["other", "Other"]];
const STATUS = { trialing: "Free trial", active: "Active", past_due: "Payment overdue", expired: "Expired", cancelled: "Cancelled", pending_verification: "Waiting for approval", approved: "Approved", rejected: "Rejected" };

const money = (v) => `${Number(v ?? 0).toLocaleString("en-US")} Ks`;
const day = (v) => (v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const limit = (v, word) => (v == null ? `Unlimited ${word}` : `${v} ${word}`);

export default function SubscriptionScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]);
  const [page, setPage] = useState({ current: 1, last: 1 });
  const [method, setMethod] = useState("kbz_pay");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async (n) => {
    const { payments } = await apiService.getSubscriptionPayments(token, n);
    setHistory((old) => (n === 1 ? payments.data : [...old, ...payments.data]));
    setPage({ current: payments.current_page, last: payments.last_page });
  }, [token]);

  const load = useCallback(async () => {
    setError("");
    try {
      const [current] = await Promise.all([apiService.getSubscription(token), loadHistory(1)]);
      setData(current);
    } catch (e) { setError(e.message || "Couldn't load your subscription."); }
    finally { setLoading(false); }
  }, [token, loadHistory]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function run(action) {
    setBusy(true); setError("");
    try { await action(); await load(); }
    catch (e) {
      const message = Object.values(e.errors ?? {}).flat()[0] || e.message || "That didn't work. Try again.";
      await load();
      setError(message);
    } finally { setBusy(false); }
  }

  const sub = data?.subscription;
  const pending = data?.pending_payment;
  const currentPlan = sub?.plan ?? data?.current_plan;
  const ends = sub?.status === "trialing" ? sub?.trial_ends_at : sub?.current_period_end;
  const daysLeft = ends ? Math.ceil((new Date(ends) - Date.now()) / 86400000) : null;
  const lapsed = ["past_due", "expired", "cancelled"].includes(sub?.status);

  const confirm = (title, message, label, action) => Alert.alert(title, message, [
    { text: "Not now", style: "cancel" },
    { text: label, onPress: () => run(action) },
  ]);

  const choose = (plan, downgrade) => {
    if (downgrade) return confirm(`Downgrade to ${plan.name}?`, `You keep ${currentPlan.name} until ${day(sub.current_period_end) || "the period ends"}.`, "Schedule downgrade",
      () => apiService.scheduleDowngrade(token, plan.id));
    confirm(`${plan.name}, ${money(plan.price_monthly)}`, `Pay by ${METHODS.find(([k]) => k === method)[1]}. This request can't be cancelled and you can't start another while it's open.`, "Get reference code",
      () => apiService.initiateSubscription(token, plan.id, method));
  };

  async function uploadProof() {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (picked.canceled) return;
    const file = picked.assets[0];
    if (file.fileSize > 4 * 1024 * 1024) return setError("That image is over 4 MB. Choose a smaller screenshot.");
    run(() => apiService.uploadPaymentProof(token, pending.id, { uri: file.uri, name: file.fileName || "proof.jpg", type: file.mimeType || "image/jpeg" }));
  }

  const text = (size = 13, color = theme.text, family = fontFamily.medium) => ({ color, fontSize: size, fontFamily: family });
  const card = { borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, borderRadius: 16, padding: 14, marginBottom: 10 };
  const muted = text(12, theme.muted, fontFamily.regular);
  const button = (label, onPress, solid = true) => (
    <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={{ minHeight: 44, borderRadius: 13, borderWidth: 1, borderColor: theme.primaryDark, backgroundColor: solid ? theme.primaryDark : "transparent", alignItems: "center", justifyContent: "center", marginTop: 10, opacity: busy ? 0.6 : 1 }}>
      <Text style={text(13, solid ? "#fff" : theme.primaryDark, fontFamily.bold)}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
      <ScrollView contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={theme.primary} />}>
        <Pressable onPress={() => router.back()} style={{ paddingVertical: 8 }}><Text style={text(13, theme.primaryDark)}>Back</Text></Pressable>
        <Text style={[text(22, theme.text, fontFamily.extraBold), { marginBottom: 12 }]}>Subscription</Text>
        {error ? <Text accessibilityRole="alert" style={[text(12, theme.coral), { marginBottom: 10 }]}>{error}</Text> : null}
        {loading ? <ActivityIndicator color={theme.primary} /> : null}

        {data ? <>
          <View style={[card, { borderColor: lapsed ? theme.coral : theme.primary, backgroundColor: theme.soft }]}>
            <Text style={text(20, theme.text, fontFamily.extraBold)}>{currentPlan?.name ?? "No plan yet"}</Text>
            <Text style={text(13, lapsed ? theme.coral : theme.primaryDark, fontFamily.semibold)}>{STATUS[sub?.status] ?? "Not subscribed"}</Text>
            {ends ? <Text style={[text(), { marginTop: 8 }]}>{daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left, until ${day(ends)}` : `Ended ${day(ends)}`}</Text> : null}
            {sub?.pending_plan ? <Text style={[muted, { marginTop: 4 }]}>Changes to {sub.pending_plan.name} after this period.</Text> : null}
          </View>

          {pending ? (
            <View style={card}>
              <Text style={text(15, theme.text, fontFamily.bold)}>{pending.proof_path ? "We're checking your payment" : `Send ${money(pending.amount)}`}</Text>
              <Text style={[muted, { marginTop: 4 }]}>{PAY_TO[pending.method] || "Ask Solvera support for the account to pay into."}</Text>
              <Text style={[muted, { marginTop: 10 }]}>Write this reference in the payment note</Text>
              <Text selectable style={[text(26, theme.primaryDark, fontFamily.extraBold), { letterSpacing: 2 }]}>{pending.reference_code}</Text>
              {pending.expires_at && !pending.proof_path ? <Text style={muted}>Upload your proof before {new Date(pending.expires_at).toLocaleString("en-GB")}.</Text> : null}
              {pending.proof_url ? <Image source={{ uri: pending.proof_url }} accessibilityLabel="Uploaded payment proof" resizeMode="contain" style={{ height: 180, marginTop: 10, borderRadius: 10 }} /> : null}
              {button(busy ? "Uploading…" : pending.proof_path ? "Replace screenshot" : "Upload payment screenshot", uploadProof, !pending.proof_path)}
            </View>
          ) : (
            <>
              <Text style={[text(15, theme.text, fontFamily.bold), { marginVertical: 8 }]}>Plans</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                {METHODS.map(([key, label]) => (
                  <Pressable key={key} accessibilityState={{ selected: method === key }} onPress={() => setMethod(key)} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: method === key ? theme.primary : theme.border, backgroundColor: method === key ? theme.soft : theme.field }}>
                    <Text style={text(12)}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              {data.plans.map((plan) => {
                const price = Number(plan.price_monthly);
                const isCurrent = plan.id === currentPlan?.id;
                const downgrade = Boolean(sub?.plan) && price < Number(sub.plan.price_monthly);
                const scheduled = plan.id === sub?.pending_plan_id;
                return (
                  <View key={plan.id} style={card}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                      <Text style={[text(15, theme.text, fontFamily.bold), { flex: 1 }]}>{plan.name}{isCurrent ? " (current)" : ""}</Text>
                      <Text style={text(14, theme.text, fontFamily.bold)}>{price ? `${money(price)} / month` : "Free"}</Text>
                    </View>
                    {plan.description ? <Text style={[muted, { marginTop: 4 }]}>{plan.description}</Text> : null}
                    <Text style={[muted, { marginTop: 6 }]}>{[limit(plan.max_staff, "staff"), limit(plan.max_branches, "branches"), limit(plan.max_products, "products")].join(", ")}</Text>
                    {scheduled ? <Text style={[text(12, theme.primaryDark), { marginTop: 8 }]}>Downgrade scheduled</Text>
                      : downgrade ? button("Downgrade", () => choose(plan, true), false)
                      : price > 0 ? button(isCurrent ? "Renew" : "Choose plan", () => choose(plan, false))
                      : null}
                  </View>
                );
              })}
            </>
          )}

          <Text style={[text(15, theme.text, fontFamily.bold), { marginVertical: 8 }]}>Payment history</Text>
          {history.map((p) => (
            <View key={p.id} style={card}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={text(13, theme.text, fontFamily.semibold)}>{p.plan?.name ?? "Plan"}</Text>
                <Text style={text(13, theme.text, fontFamily.semibold)}>{money(p.amount)}</Text>
              </View>
              <Text style={[muted, { marginTop: 3 }]}>{p.reference_code}, {day(p.created_at)}</Text>
              <Text style={[text(12, ["rejected", "expired"].includes(p.status) ? theme.coral : theme.primaryDark), { marginTop: 3 }]}>{STATUS[p.status] ?? p.status}{p.rejection_reason ? `: ${p.rejection_reason}` : ""}</Text>
            </View>
          ))}
          {!history.length ? <Text style={muted}>No payments yet.</Text> : null}
          {page.current < page.last ? button("Show older payments", () => loadHistory(page.current + 1).catch((e) => setError(e.message)), false) : null}
        </> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
