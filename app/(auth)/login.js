import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { Mail, Lock } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AuthField from "../../src/components/AuthField";
import Button from "../../src/components/Button";
import BrandMark from "../../src/components/BrandMark";
import { useAuth } from "../../src/contexts/AuthContext";
import { fontFamily, useTheme } from "../../src/theme";

export default function LoginScreen() {
  const theme = useTheme();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!email.trim() || !password) { setError("Enter your email and password."); return; }
    setError(""); setSubmitting(true);
    try {
      const result = await login(email.trim(), password);
      if (!result.success) setError(result.error || "Couldn't log in. Check your details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.page }]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={{ padding: 18, borderRadius: 16, backgroundColor: theme.soft, alignItems: "flex-start" }}><BrandMark /></View>
          <Text style={[styles.title, { color: theme.text, marginTop: 30, fontSize: 26 }]}>Welcome Back</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>Sign in to continue</Text>
          {!!error && <View style={[styles.errorBox, { backgroundColor: `${theme.coral}18`, borderColor: `${theme.coral}55` }]}><Text style={{ color: theme.coral, fontFamily: fontFamily.regular }}>{error}</Text></View>}
          <View style={{ gap: 14, marginTop: 24 }}>
            <AuthField icon={Mail} placeholder="Email" accessibilityLabel="Email" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" value={email} onChangeText={setEmail} returnKeyType="next" />
            <AuthField icon={Lock} placeholder="Password" accessibilityLabel="Password" secure autoComplete="current-password" textContentType="password" value={password} onChangeText={setPassword} onSubmitEditing={submit} returnKeyType="go" />
            <Button title="Sign In" onPress={submit} loading={submitting} />
          </View>
          <Text style={[styles.footer, { color: theme.muted }]}>Don't have an account? <Link href="/(auth)/register" style={{ color: theme.primaryDark, fontFamily: fontFamily.bold }}>Sign Up</Link></Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 32 },
  title: { fontFamily: fontFamily.extraBold, fontSize: 30, letterSpacing: -0.6, marginTop: 42 },
  subtitle: { fontFamily: fontFamily.regular, fontSize: 15, marginTop: 7 },
  errorBox: { marginTop: 20, padding: 13, borderRadius: 12, borderWidth: 1 },
  footer: { textAlign: "center", marginTop: 28, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 22 },
});
