import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "../../contexts/AuthContext";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Card } from "../common/Ui";

const SECTION_FIELDS = {
  personal: ["name", "email", "phone", "profile_photo"],
  shop: ["shop_name", "location", "address", "shop_phone"],
  business: ["business_type", "tax_id", "description", "website"],
};

const FIELDS = {
  personal: [
    { key: "name", label: "Full name", required: true },
    { key: "email", label: "Email", keyboard: "email-address", required: true },
    { key: "phone", label: "Phone", keyboard: "phone-pad" },
  ],
  shop: [
    { key: "shop_name", label: "Shop name" },
    { key: "location", label: "Location" },
    { key: "address", label: "Address", multiline: true },
    { key: "shop_phone", label: "Shop phone", keyboard: "phone-pad" },
  ],
  business: [
    { key: "business_type", label: "Business type" },
    { key: "tax_id", label: "Tax ID" },
    { key: "description", label: "Description", multiline: true },
    { key: "website", label: "Website", keyboard: "url", autoCapitalize: "none" },
  ],
};

const LABELS = { personal: "Personal information", shop: "Shop information", business: "Business details" };

function buildProfile(userData) {
  const shop = userData?.shop_owner ?? userData?.staff?.shop_owner ?? {};
  return {
    name: userData?.name ?? "",
    email: userData?.email ?? "",
    phone: userData?.phone ?? "",
    profile_photo: userData?.profile_photo ?? null,
    shop_name: shop.shop_name ?? "",
    location: shop.location ?? "",
    address: shop.address ?? "",
    shop_phone: shop.phone ?? "",
    business_type: shop.business_type ?? "",
    tax_id: shop.tax_id ?? "",
    description: shop.description ?? "",
    website: shop.website ?? "",
    plan_name: shop.plan?.name ?? "",
  };
}

export default function ShopProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token, role } = useAuth();
  const isOwner = role === "shop_owner";

  const [profile, setProfile] = useState(null);
  const [original, setOriginal] = useState(null);
  const [editing, setEditing] = useState({});
  const [saving, setSaving] = useState({});
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: "", text: "" });

  const text = (size = 13, color = theme.text, family = fontFamily.medium) => ({ color, fontSize: size, fontFamily: family });

  const load = useCallback(async () => {
    setLoading(true);
    setMessage({ type: "", text: "" });
    try {
      const data = await apiService.getUser(token);
      const next = buildProfile(data);
      setProfile(next);
      setOriginal(next);
      setPhotoPreview(next.profile_photo || null);
    } catch (e) {
      setMessage({ type: "error", text: e.message || "Could not load your profile." });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const startEdit = (section) => { setMessage({ type: "", text: "" }); setEditing((p) => ({ ...p, [section]: true })); };

  const cancelEdit = (section) => {
    if (!original) return;
    setProfile((p) => {
      const next = { ...p };
      SECTION_FIELDS[section].forEach((f) => { if (f !== "profile_photo") next[f] = original[f]; });
      return next;
    });
    if (section === "personal") { setPhotoFile(null); setPhotoPreview(original.profile_photo || null); }
    setEditing((p) => ({ ...p, [section]: false }));
    setMessage({ type: "", text: "" });
  };

  const pickPhoto = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (picked.canceled) return;
    const asset = picked.assets[0];
    if (asset.fileSize > 2 * 1024 * 1024) {
      setMessage({ type: "error", text: "Profile photo must be smaller than 2MB." });
      return;
    }
    setPhotoFile({ uri: asset.uri, name: asset.fileName || "photo.jpg", type: asset.mimeType || "image/jpeg" });
    setPhotoPreview(asset.uri);
    setMessage({ type: "", text: "" });
  };

  const saveSection = async (section) => {
    if (!SECTION_FIELDS[section] || !profile) return;
    // name and email are required by the backend on every save.
    if (!profile.name?.trim()) return setMessage({ type: "error", text: "Name is required." });
    if (!/^\S+@\S+\.\S+$/.test(profile.email ?? "")) return setMessage({ type: "error", text: "Enter a valid email." });
    setMessage({ type: "", text: "" });
    setSaving((p) => ({ ...p, [section]: true }));
    try {
      const body = new FormData();
      // Always send identity fields so required validation passes for shop/business saves.
      body.append("name", profile.name.trim());
      body.append("email", profile.email.trim());
      body.append("phone", profile.phone ?? "");
      SECTION_FIELDS[section].forEach((field) => {
        if (field === "profile_photo") {
          if (photoFile) body.append("profile_photo", photoFile);
          return;
        }
        if (field === "name" || field === "email" || field === "phone") return;
        body.append(field, profile[field] ?? "");
      });
      await apiService.updateProfile(token, body);
      const data = await apiService.getUser(token);
      const next = buildProfile(data);
      setProfile(next);
      setOriginal(next);
      setPhotoFile(null);
      setPhotoPreview(next.profile_photo || null);
      setEditing((p) => ({ ...p, [section]: false }));
      setMessage({ type: "success", text: `${LABELS[section]} updated.` });
    } catch (e) {
      const first = e.errors ? Object.values(e.errors).flat()[0] : null;
      setMessage({ type: "error", text: first || e.message || "Could not save. Try again." });
    } finally {
      setSaving((p) => ({ ...p, [section]: false }));
    }
  };

  const viewValue = (key) => {
    const v = profile?.[key];
    return v == null || v === "" ? "—" : String(v);
  };

  const inputStyle = { borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 9, color: theme.text, fontFamily: fontFamily.regular, fontSize: 14, minHeight: 44 };

  const renderSection = (section) => {
    const isEditing = editing[section] === true;
    const isSaving = saving[section] === true;
    return (
      <Card key={section} style={{ padding: 14, marginBottom: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <Text style={text(15, theme.text, fontFamily.bold)}>{LABELS[section]}</Text>
          {!isEditing
            ? <Pressable onPress={() => startEdit(section)} accessibilityRole="button" style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: theme.primary }}>
                <Text style={text(12, theme.primaryDark, fontFamily.semibold)}>Edit</Text>
              </Pressable>
            : <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable onPress={() => cancelEdit(section)} disabled={isSaving} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: theme.border }}>
                  <Text style={text(12, theme.muted, fontFamily.semibold)}>Cancel</Text>
                </Pressable>
                <Pressable onPress={() => saveSection(section)} disabled={isSaving} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: theme.primary, opacity: isSaving ? 0.6 : 1 }}>
                  {isSaving ? <ActivityIndicator size="small" color={theme.onPrimary} /> : <Text style={text(12, theme.onPrimary, fontFamily.semibold)}>Save</Text>}
                </Pressable>
              </View>}
        </View>

        {section === "personal" && isEditing ? (
          <Pressable onPress={pickPhoto} style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 }}>
            {photoPreview ? <Image source={{ uri: photoPreview }} style={{ width: 56, height: 56, borderRadius: 28 }} /> : <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}><Text style={text(20, theme.primaryDark, fontFamily.bold)}>{(profile?.name ?? "?")[0].toUpperCase()}</Text></View>}
            <Text style={text(12, theme.primaryDark, fontFamily.semibold)}>Change photo</Text>
          </Pressable>
        ) : null}

        {FIELDS[section].map((field) => isEditing ? (
          <View key={field.key} style={{ marginBottom: 10 }}>
            <Text style={[text(11, theme.muted, fontFamily.semibold), { marginBottom: 4 }]}>{field.label}{field.required ? " *" : ""}</Text>
            <TextInput
              value={profile?.[field.key] ?? ""}
              onChangeText={(v) => setProfile((p) => ({ ...p, [field.key]: v }))}
              placeholder={field.label}
              placeholderTextColor={theme.muted}
              keyboardType={field.keyboard}
              autoCapitalize={field.autoCapitalize ?? "sentences"}
              multiline={field.multiline}
              style={[inputStyle, field.multiline && { minHeight: 80, textAlignVertical: "top" }]}
            />
          </View>
        ) : (
          <View key={field.key} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 5 }}>
            <Text style={text(12, theme.muted, fontFamily.medium)}>{field.label}</Text>
            <Text style={[text(13, theme.text, fontFamily.medium), { flex: 1, textAlign: "right" }]}>{viewValue(field.key)}</Text>
          </View>
        ))}
      </Card>
    );
  };

  const sections = isOwner ? ["personal", "shop", "business"] : ["personal"];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={{ paddingVertical: 8 }}><Text style={text(13, theme.primaryDark)}>Back</Text></Pressable>
        <Text style={text(22, theme.text, fontFamily.extraBold)}>Profile</Text>
        <Text style={[text(12, theme.muted, fontFamily.regular), { marginTop: 2, marginBottom: 14 }]}>Manage your account settings and shop information</Text>

        {!!message.text ? (
          <Text style={[text(12, message.type === "success" ? theme.primaryDark : theme.coral, fontFamily.medium), { marginBottom: 12 }]}>{message.text}</Text>
        ) : null}

        {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} /> : profile ? (
          <>
            {sections.map(renderSection)}
            {profile.plan_name ? (
              <Card style={{ padding: 14 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={text(13, theme.muted, fontFamily.medium)}>Current plan</Text>
                  <Text style={text(13, theme.text, fontFamily.semibold)}>{profile.plan_name}</Text>
                </View>
                <Text style={[text(11, theme.muted, fontFamily.regular), { marginTop: 6 }]}>Plans are managed under Subscription and billing.</Text>
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
