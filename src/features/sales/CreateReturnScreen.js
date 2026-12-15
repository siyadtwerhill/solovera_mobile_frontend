import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Button, Card, Empty, ErrorBox, Heading } from "./SalesScreens";
import { Field } from "../team/TeamUi";

const money = (value) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value || 0))} Ks`;

export default function CreateReturnScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { sale_id: saleId } = useLocalSearchParams();
  const { token } = useAuth();
  const { can } = usePermissions();
  const [sale, setSale] = useState(null);
  const [returnable, setReturnable] = useState({});
  const [quantities, setQuantities] = useState({});
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiService.getSale(token, saleId);
      setSale(data);
      const alreadyReturned = new Map();
      (data.product_returns || data.productReturns || [])
        .filter((ret) => !["voided", "reject"].includes(ret.status))
        .forEach((ret) => (ret.items || []).forEach((item) => {
          const key = String(item.sale_item_id);
          alreadyReturned.set(key, (alreadyReturned.get(key) || 0) + Number(item.quantity_returned || 0));
        }));
      const available = {};
      (data.items || []).forEach((item) => {
        available[item.id] = Math.max(0, Number(item.quantity) - (alreadyReturned.get(String(item.id)) || 0));
      });
      setReturnable(available);
      setQuantities({});
    } catch (cause) {
      setError(cause.message || "Could not load this sale's items.");
    } finally {
      setLoading(false);
    }
  }, [token, saleId]);

  useEffect(() => { load(); }, [load]);
  const items = Array.isArray(sale?.items) ? sale.items : [];
  const selected = useMemo(() => items.map((item) => ({
    sale_item_id: item.id,
    quantity_returned: Number(quantities[item.id] || 0),
  })).filter((item) => item.quantity_returned > 0), [items, quantities]);

  const changeQuantity = (id, max, next) => {
    if (!/^\d*\.?\d*$/.test(next)) return;
    const limit = Math.round(max * 10000) / 10000;
    setQuantities((current) => ({ ...current, [id]: Number(next) > limit ? String(limit) : next }));
  };

  const submit = async () => {
    if (!selected.length) {
      setError("Enter a return quantity for at least one item.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const created = await apiService.createReturn(token, {
        sale_id: Number(saleId),
        branch_id: sale.branch_id,
        items: selected,
        reason: reason.trim() || null,
      });
      router.replace({ pathname: "/(app)/returns/[returnId]", params: { returnId: created.id } });
    } catch (cause) {
      setError(Object.values(cause.errors || {}).flat().join(" ") || cause.message || "Could not submit this return.");
    } finally {
      setSaving(false);
    }
  };

  if (!can("returns.create")) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Create return" back /><Empty theme={theme} title="Permission required" detail="Your role does not have returns.create." /></SafeAreaView>;
  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, justifyContent: "center" }}><ActivityIndicator color={theme.primary} /></SafeAreaView>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
    <Heading theme={theme} title="Create return" subtitle={`Sale #${saleId} · ${money(sale?.total_amount)}`} back />
    <ErrorBox theme={theme} text={error} retry={load} />
    {sale?.status !== "completed" ? <Empty theme={theme} title="Sale cannot be returned" detail="Only completed sales are eligible." /> : <>
      <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 10 }}>Enter the quantity for each item. The return will be sent for approval, and stock is restored only after approval.</Text>
      {items.map((item) => {
        const max = Number(returnable[item.id] || 0);
        const value = quantities[item.id] ?? "";
        return <Card theme={theme} key={item.id}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{item.product?.name || "Product"}</Text>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 4 }}>Purchased {item.quantity} {item.unit?.name || item.unit_name || ""} · {money(item.unit_price)} each</Text>
          <Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 11, marginTop: 3 }}>{max} returnable</Text>
          <View style={{ marginTop: 10 }}>
            <Field label="Quantity to return" value={String(value)} keyboardType="decimal-pad" placeholder="0"
              onChangeText={(next) => changeQuantity(item.id, max, next)} />
          </View>
        </Card>;
      })}
      <Field label="Reason (optional)" value={reason} onChangeText={setReason} multiline placeholder="Why is the customer returning these items?" />
      <Button theme={theme} title="Submit return for approval" icon={Check} busy={saving} disabled={sale?.status !== "completed" || !selected.length} onPress={submit} />
    </>}
  </ScrollView></SafeAreaView>;
}
