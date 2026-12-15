import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { User, Store, Mail, Lock } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AuthField from "../../src/components/AuthField";
import Button from "../../src/components/Button";
import BrandMark from "../../src/components/BrandMark";
import { useAuth } from "../../src/contexts/AuthContext";
import { fontFamily, useTheme } from "../../src/theme";

export default function RegisterScreen() {
  const theme = useTheme();
  const { register } = useAuth();
  const [ownerName, setOwnerName] = useState("");
  const [shopName, setShopName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const first = (field) => fieldErrors?.[field]?.[0];

  async function submit() {
    setError(""); setFieldErrors({});
    if (!ownerName.trim() || !shopName.trim() || !email.trim() || password.length < 8) {
      setError("Complete every field. Password must be at least 8 characters."); return;
    }
    setSubmitting(true);
    const result = await register({ owner_name: ownerName.trim(), shop_name: shopName.trim(), email: email.trim(), password });
    setSubmitting(false);
    if (!result.success) { setFieldErrors(result.errors ?? {}); setError(result.error || "Couldn't create your account."); }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.page }]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={{ padding: 18, borderRadius: 16, backgroundColor: theme.soft, alignItems: "flex-start" }}><BrandMark /></View>
          <Text style={[styles.title, { color: theme.text, marginTop: 30 }]}>Create your shop account</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>Start with a Solvera Retail owner account.</Text>
          {!!error && <View style={[styles.errorBox, { backgroundColor: `${theme.coral}18`, borderColor: `${theme.coral}55` }]}><Text style={{ color: theme.coral, fontFamily: fontFamily.regular }}>{error}</Text></View>}
          <View style={{ gap: 14, marginTop: 24 }}>
            <AuthField icon={User} placeholder="Owner name" autoCapitalize="words" value={ownerName} onChangeText={setOwnerName} error={first("owner_name")} />
            <AuthField icon={Store} placeholder="Shop name" autoCapitalize="words" value={shopName} onChangeText={setShopName} error={first("shop_name")} />
            <AuthField icon={Mail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" autoComplete="email" value={email} onChangeText={setEmail} error={first("email")} />
            <AuthField icon={Lock} placeholder="Password (min 8 characters)" secure autoComplete="new-password" value={password} onChangeText={setPassword} error={first("password")} />
            <Button title="Create account" onPress={submit} loading={submitting} />
          </View>
          <Text style={[styles.footer, { color: theme.muted }]}>Already have an account? <Link href="/(auth)/login" style={{ color: theme.primaryDark, fontFamily: fontFamily.bold }}>Log in</Link></Text>
          <Text style={[styles.note, { color: theme.muted }]}>{"Registration creates a shop owner account on the Free plan. Staff accounts are created by the shop owner."}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, justifyContent: "center", padding: 24 },
  title: { fontFamily: fontFamily.extraBold, fontSize: 27, letterSpacing: -0.5, marginTop: 32 },
  subtitle: { fontFamily: fontFamily.regular, fontSize: 15, marginTop: 7 },
  errorBox: { marginTop: 20, padding: 13, borderRadius: 12, borderWidth: 1 },
  footer: { textAlign: "center", marginTop: 24, fontFamily: fontFamily.regular, fontSize: 14 },
  note: { textAlign: "center", marginTop: 17, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
});
