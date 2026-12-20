import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { CheckCircle, CreditCard, RotateCcw } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Card } from "../common/Ui";

const FEATURES = [
  {
    key: "returns",
    icon: RotateCcw,
    title: "Product Returns",
    description: "Allow staff to create and process product return requests. Enables the Returns section in the navigation and unlocks the returns API endpoints.",
  },
  {
    key: "cash_register",
    icon: CreditCard,
    title: "Cash Registers",
    description: "Enable cash register management for your shop. Staff can open and close registers, record payouts, drops, and track cash balances per branch.",
  },
];

function FeatureRow({ icon: Icon, title, description, checked, onChange, saving, saved, disabled }) {
  const theme = useTheme();
  const text = (size, color, family = fontFamily.medium) => ({ color, fontSize: size, fontFamily: family });
  return (
    <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.border, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: theme.field, alignItems: "center", justifyContent: "center" }}>
          <Icon size={20} color={theme.muted} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={text(15, theme.text, fontFamily.semibold)}>{title}</Text>
            {saved ? <CheckCircle size={16} color={theme.primary} /> : null}
          </View>
          <Text style={text(12, theme.muted)}>{description}</Text>
        </View>
        <Switch
          value={checked}
          onValueChange={onChange}
          disabled={saving || disabled}
          trackColor={{ false: theme.border, true: theme.primary }}
          thumbColor={theme.onPrimary}
        />
      </View>
    </View>
  );
}

export default function ShopFeaturesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token, role, refreshUser } = useAuth();
  const isOwner = role === "shop_owner" || role === "superadmin";

  const [features, setFeatures] = useState({ returns: false, cash_register: false });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState(null);
  const [error, setError] = useState("");

  const text = (size = 13, color = theme.text, family = fontFamily.medium) => ({ color, fontSize: size, fontFamily: family });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiService.getShopSettings(token);
      setFeatures((prev) => ({ ...prev, ...(data.features ?? {}) }));
    } catch (e) {
      setError(e.message || "Could not load settings.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async (key, value) => {
    const prev = features[key];
    const updated = { ...features, [key]: value };
    setFeatures(updated);
    setSaving(true);
    setError("");
    try {
      const result = await apiService.updateFeatureSettings(token, {
        returns: updated.returns,
        cash_register: updated.cash_register,
      });
      setFeatures(result.features);
      await refreshUser();
      setSavedKey(key);
      setTimeout(() => setSavedKey(null), 2000);
    } catch (e) {
      setFeatures((f) => ({ ...f, [key]: prev }));
      setError(e.message || "Failed to save setting.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {!isOwner ? (
          <Card>
            <Text style={text(14, theme.muted)}>Only the shop owner can change feature settings.</Text>
          </Card>
        ) : null}

        <Card>
          <Text style={[text(15, theme.text, fontFamily.semibold), { marginBottom: 4 }]}>Optional features</Text>
          <Text style={[text(12, theme.muted), { marginBottom: 8 }]}>
            Turn features on or off for your whole shop. Changes apply immediately for all staff.
          </Text>
          {error ? <Text style={[text(13, theme.coral), { marginBottom: 8 }]}>{error}</Text> : null}
          {loading ? (
            <ActivityIndicator color={theme.primary} style={{ marginVertical: 24 }} />
          ) : (
            FEATURES.map((f) => (
              <FeatureRow
                key={f.key}
                icon={f.icon}
                title={f.title}
                description={f.description}
                checked={Boolean(features[f.key])}
                onChange={(v) => handleToggle(f.key, v)}
                saving={saving}
                saved={savedKey === f.key}
                disabled={!isOwner}
              />
            ))
          )}
        </Card>

        {isOwner ? (
          <Pressable
            onPress={() => router.push("/(app)/subscription")}
            style={{ alignItems: "center", paddingVertical: 8 }}
          >
            <Text style={text(13, theme.primary, fontFamily.semibold)}>View subscription and billing</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
