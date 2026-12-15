import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Text, View, Pressable } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Button from "../../components/Button";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { AxisPicker, Chips, Field, FormPage, Section, VariantRowsEditor, errorText, newVariantRow, rowsOf } from "./ProductFormKit";

const qty = (v) => Number(v ?? 0).toLocaleString("en-US", { maximumFractionDigits: 3 });

export default function EditProductScreen() {
  const { id } = useLocalSearchParams();
  const theme = useTheme(); const router = useRouter(); const { token } = useAuth(); const { can } = usePermissions();
  const [product, setProduct] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]); const [brands, setBrands] = useState([]);
  const [name, setName] = useState(""); const [sellingPrice, setSellingPrice] = useState(""); const [costPrice, setCostPrice] = useState(""); const [minStock, setMinStock] = useState(""); const [categoryId, setCategoryId] = useState(""); const [brandId, setBrandId] = useState("");

  const isBundle = product && (product.product_type === "bundle" || product.stock_mode === "from_components");
  const isVariant = product?.stock_mode === "from_variants";

  useEffect(() => { (async () => {
    try {
      const res = await apiService.getProduct(token, id); const p = res?.product ?? res;
      const [c, b] = await Promise.all([apiService.getCategories(token).catch(() => []), can("products.brands.view") ? apiService.getBrands(token).catch(() => []) : []]);
      setCategories(rowsOf(c, "categories")); setBrands(rowsOf(b, "brands"));
      setProduct(p); setName(p.name || ""); setSellingPrice(String(p.base_unit?.selling_price ?? "")); setCostPrice(String(p.cost_price ?? p.base_unit?.purchase_price ?? ""));
      setMinStock(String(p.min_stock ?? "")); setCategoryId(String(p.category_id || "")); setBrandId(String(p.brand_id || ""));
    } catch (e) { setError(errorText(e)); } finally { setLoading(false); }
  })(); }, [id, token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (isBundle) router.replace({ pathname: "/(app)/products/bundles/create", params: { product_id: String(product.id) } }); }, [isBundle]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setSaving(true); setError("");
    try {
      await apiService.updateProduct(token, product.id, {
        name: name.trim(), ...(sellingPrice !== "" ? { selling_price: sellingPrice } : {}),
        cost_price: costPrice === "" ? null : costPrice, min_stock: minStock === "" ? null : minStock,
        brand_id: brandId ? Number(brandId) : null, category_id: categoryId ? Number(categoryId) : null,
      });
      router.back();
    } catch (e) { setError(errorText(e)); } finally { setSaving(false); }
  };

  if (loading || isBundle) return <FormPage><ActivityIndicator color={theme.primary} /></FormPage>;
  if (!product) return <FormPage><Text style={{ color: theme.coral }}>{error || "Product not found."}</Text></FormPage>;
  const unit = product.base_unit?.unit?.symbol || product.base_unit?.unit?.name || "";

  return <FormPage>
    <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 22 }}>Edit product</Text>
    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3, marginBottom: 12 }}>{product.sku || "No SKU"} · {isVariant ? "Product with variants" : "Simple product"}</Text>
    {error ? <Text accessibilityRole="alert" style={{ color: theme.coral, fontFamily: fontFamily.medium, marginBottom: 10 }}>{error}</Text> : null}

    <Section title="Basics">
      <Field label="Product name" value={name} onChangeText={setName} />
      <Chips label="Category" rows={[{ id: "", name: "None" }, ...categories]} value={categoryId} onChange={setCategoryId} />
      {brands.length ? <Chips label="Brand" rows={[{ id: "", name: "None" }, ...brands]} value={brandId} onChange={setBrandId} /> : null}
    </Section>
    <Section title="Pricing" hint={isVariant ? "Base price. Variants can override it." : undefined}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Field flex={1} label="Selling price (Ks)" value={sellingPrice} onChangeText={setSellingPrice} keyboardType="decimal-pad" />
        <Field flex={1} label="Cost price (Ks)" value={costPrice} onChangeText={setCostPrice} keyboardType="decimal-pad" />
      </View>
    </Section>
    <Section title="Stock">
      <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 18 }}>{qty(product.available_stock ?? product.current_stock)} {unit} <Text style={{ color: theme.muted, fontSize: 11, fontFamily: fontFamily.regular }}>on hand</Text></Text>
      <Field label="Low-stock alert at" value={minStock} onChangeText={setMinStock} keyboardType="decimal-pad" placeholder="Optional" />
      <Pressable onPress={() => router.push("/(app)/(tabs)/stock")}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold, fontSize: 12 }}>Change quantity in Stock overview →</Text></Pressable>
    </Section>

    {isVariant ? <VariantManager product={product} /> : null}

    <View style={{ marginTop: 6 }}><Button title="Save product" loading={saving} disabled={!name.trim()} onPress={save} /></View>
  </FormPage>;
}

function VariantManager({ product }) {
  const theme = useTheme(); const { token } = useAuth(); const { can } = usePermissions();
  const [info, setInfo] = useState({ axes: [], price_per_variant: false }); const [rows, setRows] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [editId, setEditId] = useState(null); const [draft, setDraft] = useState(null); const [newRows, setNewRows] = useState([]); const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [axes, list] = await Promise.all([apiService.authed(token, `/products/${product.id}/variant-axes`), apiService.getVariants(token, product.id)]);
      setInfo(axes); setRows(rowsOf(list)); setError("");
    } catch (e) { setError(errorText(e)); } finally { setLoading(false); }
  }, [token, product.id]);
  useEffect(() => { load(); }, [load]);

  const startEdit = (v) => { setEditId(v.id); setDraft({ attributes: { ...(v.attributes || {}) }, selling_price: v.selling_price == null ? "" : String(v.selling_price), purchase_price: v.purchase_price == null ? "" : String(v.purchase_price), status: v.status }); };
  const run = async (fn) => { setBusy(true); setError(""); try { await fn(); await load(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } };
  const saveEdit = () => run(async () => { await apiService.updateVariant(token, product.id, editId, { attributes: draft.attributes, selling_price: draft.selling_price === "" ? null : draft.selling_price, purchase_price: draft.purchase_price === "" ? null : draft.purchase_price, status: draft.status }); setEditId(null); });
  const remove = (v) => Alert.alert("Remove variant?", `${v.display_label}. Its stock must be zero first.`, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => run(() => apiService.deleteVariant(token, product.id, v.id)) }]);
  const addNew = () => run(async () => { await apiService.createVariants(token, product.id, newRows.map((v) => ({ attributes: v.attributes, sku: v.sku || null, selling_price: v.selling_price || null, purchase_price: v.purchase_price || null }))); setNewRows([]); });

  if (loading) return <ActivityIndicator color={theme.primary} />;
  return <>
    <Section title={`Variants (${rows.length})`} hint="Stock per variant is changed in Stock overview.">
      {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, marginBottom: 8 }}>{error}</Text> : null}
      {rows.map((v) => <View key={v.id} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.border }}>
        {editId === v.id ? <View>
          <AxisPicker axes={info.axes} attributes={draft.attributes} onChange={(attributes) => setDraft((d) => ({ ...d, attributes }))} />
          {info.price_per_variant ? <Field label="Price (Ks)" value={draft.selling_price} onChangeText={(selling_price) => setDraft((d) => ({ ...d, selling_price }))} keyboardType="decimal-pad" /> : null}
          <Field label="Cost (Ks)" value={draft.purchase_price} onChangeText={(purchase_price) => setDraft((d) => ({ ...d, purchase_price }))} keyboardType="decimal-pad" />
          <Chips label="Status" rows={[{ id: "active", name: "Active" }, { id: "inactive", name: "Inactive" }]} value={draft.status} onChange={(status) => setDraft((d) => ({ ...d, status }))} />
          <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Button title="Cancel" variant="secondary" onPress={() => setEditId(null)} /></View><View style={{ flex: 1 }}><Button title="Save" loading={busy} onPress={saveEdit} /></View></View>
        </View> : <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{v.display_label}{v.status !== "active" ? " · inactive" : ""}</Text>
            <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>{v.sku} · {qty(v.current_stock)} in stock</Text>
          </View>
          {can("products.variants.edit") ? <Pressable onPress={() => startEdit(v)}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold, fontSize: 12 }}>Edit</Text></Pressable> : null}
          {can("products.variants.delete") ? <Pressable onPress={() => remove(v)}><Text style={{ color: theme.coral, fontFamily: fontFamily.bold, fontSize: 12 }}>Remove</Text></Pressable> : null}
        </View>}
      </View>)}
    </Section>
    {can("products.variants.create") ? <Section title="Add variants">
      {newRows.length ? <>
        <VariantRowsEditor axes={info.axes} rows={newRows} setRows={setNewRows} showStock={false} />
        <View style={{ marginTop: 10 }}><Button title={`Add ${newRows.length} variant${newRows.length > 1 ? "s" : ""}`} loading={busy} onPress={addNew} /></View>
      </> : <Pressable onPress={() => setNewRows([newVariantRow(info.axes)])}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold }}>+ New variant</Text></Pressable>}
    </Section> : null}
  </>;
}
