import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Boxes, Layers, Package } from "lucide-react-native";
import Button from "../../components/Button";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Chips, CustomFieldInput, Field, FormPage, Section, Select, VariantRowsEditor, errorText, newVariantRow, rowsOf } from "./ProductFormKit";

const kindOf = (bp) => (bp?.capabilities?.bundles ? "bundle" : bp?.capabilities?.variants ? "variant" : "simple");
const KIND = {
  simple: { label: "Simple products", icon: Package },
  variant: { label: "Variants", icon: Layers },
  bundle: { label: "Bundles", icon: Boxes },
};

export default function CreateProductScreen() {
  const { blueprint } = useLocalSearchParams();
  return blueprint ? <ProductForm blueprintId={String(blueprint)} /> : <TypePicker />;
}

/* ---------- Step 1: choose the product type ---------- */
function TypePicker() {
  const theme = useTheme(); const router = useRouter(); const { token } = useAuth(); const { can } = usePermissions();
  const [types, setTypes] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [picked, setPicked] = useState("");

  const go = (bp) => {
    if (kindOf(bp) === "bundle") router.replace({ pathname: "/(app)/products/bundles/create", params: { blueprint_id: String(bp.id) } });
    else router.replace({ pathname: "/(app)/products/create", params: { blueprint: String(bp.id) } });
  };

  useEffect(() => { (async () => {
    try {
      const rows = rowsOf(await apiService.getBlueprints(token), "blueprints")
        .filter((b) => b.status === "active" && (kindOf(b) !== "bundle" || can("products.bundles.create")))
        .sort((a, b) => Number(b.is_default) - Number(a.is_default));
      setTypes(rows); setPicked(String(rows[0]?.id || ""));
      if (rows.length === 1) go(rows[0]); // nothing to choose
    } catch (e) { setError(errorText(e)); } finally { setLoading(false); }
  })(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = types.find((t) => String(t.id) === picked);
  const Badge = ({ bp }) => { const { label, icon: Icon } = KIND[kindOf(bp)]; return <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 }}><Icon size={12} color={theme.primaryDark} /><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 11 }}>{label}</Text></View>; };

  return <FormPage>
    <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 22 }}>New product</Text>
    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3, marginBottom: 14 }}>Which product type will this use? It decides the fields, pricing and options on the next page.</Text>
    {error ? <Text style={{ color: theme.coral, marginBottom: 10 }}>{error}</Text> : null}
    {loading ? <ActivityIndicator color={theme.primary} /> : !types.length ? <Text style={{ color: theme.muted }}>No active product type is available. Create one in Product types first.</Text>
    : types.length > 4 ? <>
      <Select label="Product type" rows={types} value={picked} onChange={setPicked} />
      {selected ? <View style={{ padding: 13, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, marginBottom: 14 }}>
        <Text style={{ color: theme.text, fontFamily: fontFamily.bold }}>{selected.name}{selected.is_default ? " · Default" : ""}</Text>
        {selected.description ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>{selected.description}</Text> : null}
        <Badge bp={selected} />
      </View> : null}
      <Button title="Continue" disabled={!selected} onPress={() => go(selected)} />
    </> : types.map((bp) => (
      <Pressable key={bp.id} onPress={() => go(bp)} style={{ padding: 14, marginBottom: 10, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}>
        <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 15 }}>{bp.name}{bp.is_default ? " · Default" : ""}</Text>
        {bp.description ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>{bp.description}</Text> : null}
        <Badge bp={bp} />
      </Pressable>
    ))}
  </FormPage>;
}

/* ---------- Step 2: the form for that type ---------- */
function ProductForm({ blueprintId }) {
  const theme = useTheme(); const router = useRouter(); const { token, role } = useAuth(); const { can } = usePermissions();
  const [bp, setBp] = useState(null); const [ready, setReady] = useState(false); const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  const [units, setUnits] = useState([]); const [categories, setCategories] = useState([]); const [brands, setBrands] = useState([]); const [branches, setBranches] = useState([]);
  const [name, setName] = useState(""); const [sellingPrice, setSellingPrice] = useState(""); const [costPrice, setCostPrice] = useState(""); const [minStock, setMinStock] = useState(""); const [openingStock, setOpeningStock] = useState("");
  const [unitId, setUnitId] = useState(""); const [categoryId, setCategoryId] = useState(""); const [brandId, setBrandId] = useState(""); const [stockBranchId, setStockBranchId] = useState("");
  const [modes, setModes] = useState(["fixed"]); const [pricingMode, setPricingMode] = useState("fixed"); const [tiers, setTiers] = useState([]);
  const [schema, setSchema] = useState([]); const [sysFields, setSysFields] = useState({}); const [policy, setPolicy] = useState({}); const [customFields, setCustomFields] = useState({}); const [axes, setAxes] = useState([]); const [variants, setVariants] = useState([]);
  const [description, setDescription] = useState(""); const [notes, setNotes] = useState(""); const [minPrice, setMinPrice] = useState("");
  const isVariant = !!bp?.capabilities?.variants;

  useEffect(() => { (async () => {
    try {
      const safe = (p) => p.catch(() => []);
      const [form, u, c, br, bh] = await Promise.all([apiService.getBlueprintForm(token, blueprintId), apiService.getUnits(token), apiService.getCategories(token),
        can("products.brands.view") ? safe(apiService.getBrands(token)) : [], role === "shop_owner" && can("branches.view") ? safe(apiService.getBranches(token)) : []]);
      const variant = !!form.capabilities?.variants;
      const unitRows = rowsOf(u);
      const allowed = form.pricing_policy?.allowed_modes?.length ? form.pricing_policy.allowed_modes : ["fixed"];
      const usable = variant ? allowed.filter((m) => m !== "wholesale") : allowed;
      const list = usable.length ? usable : ["fixed"];
      const ax = form.axes || [];
      setBp({ id: form.blueprint?.id ?? blueprintId, name: form.blueprint?.name ?? "Product", capabilities: form.capabilities || {} });
      setSysFields(form.system_fields || {}); setPolicy(form.pricing_policy || {});
      setUnits(unitRows); setCategories(rowsOf(c, "categories")); setBrands(rowsOf(br, "brands")); setBranches(rowsOf(bh, "branches"));
      setUnitId(String(unitRows.find((x) => x.symbol?.toLowerCase() === "pc" || x.name?.toLowerCase() === "piece")?.id || unitRows[0]?.id || ""));
      setModes(list); setPricingMode(list.includes(form.pricing_policy?.default_mode) ? form.pricing_policy.default_mode : list[0]);
      setSchema((form.sections || []).flatMap((s) => s.fields || [])); setAxes(ax); setVariants(variant && ax.length ? [newVariantRow(ax)] : []);
    } catch (e) { setError(errorText(e)); } finally { setReady(true); }
  })(); }, [token, blueprintId]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasStock = isVariant ? variants.some((v) => Number(v.opening_stock) > 0) : Number(openingStock) > 0;
  const tiersBad = pricingMode === "wholesale" && (!tiers.length || tiers.some((t) => Number(t.min_quantity) <= 0 || t.price === ""));
  const missingRequired = schema.some((f) => f.required && (customFields[f.key] == null || customFields[f.key] === "" || (Array.isArray(customFields[f.key]) && !customFields[f.key].length)));
  const sysReq = (k) => !!sysFields[k]?.required && !sysFields[k]?.hidden;
  const sysMissing = (sysReq("description") && !description.trim()) || (sysReq("internal_notes") && !notes.trim())
    || (sysReq("category_id") && !categoryId) || (sysReq("brand_id") && !brandId) || (sysReq("min_stock") && minStock === "")
    || ((sysReq("cost_price") || policy.cost_required) && costPrice === "") || (sysFields.image?.required && !sysFields.image.hidden);
  const axesEmpty = isVariant && variants.some((v) => axes.some((a) => !v.attributes?.[a.key]));
  const invalid = !bp || !name.trim() || sellingPrice === "" || !unitId || tiersBad || missingRequired || sysMissing || axesEmpty || (isVariant && (!axes.length || !variants.length));

  const save = async () => {
    setSaving(true); setError("");
    try {
      await apiService.createProduct(token, {
        name: name.trim(), selling_price: sellingPrice, cost_price: costPrice === "" ? null : costPrice, min_stock: minStock === "" ? null : minStock,
        description: description || null, internal_notes: notes || null,
        brand_id: brandId ? Number(brandId) : null, category_id: categoryId ? Number(categoryId) : null,
        product_type: isVariant ? "variant" : "neutral", blueprint_id: Number(blueprintId), unit_id: Number(unitId), pricing_mode: pricingMode, custom_fields: customFields,
        ...(pricingMode === "price_range" && minPrice !== "" ? { min_price: minPrice } : {}),
        ...(hasStock && (stockBranchId || branches[0]?.id) ? { stock_branch_id: Number(stockBranchId || branches[0].id) } : {}),
        ...(pricingMode === "wholesale" ? { wholesale_tiers: tiers.map((t) => ({ min_quantity: t.min_quantity, max_quantity: t.max_quantity || null, price: t.price })) } : {}),
        ...(isVariant
          ? { variants: variants.map((v) => ({ attributes: v.attributes, sku: v.sku || null, selling_price: v.selling_price || null, purchase_price: v.purchase_price || null, opening_stock: v.opening_stock || null })) }
          : { opening_stock: openingStock === "" ? 0 : openingStock }),
      });
      router.replace("/(app)/products");
    } catch (e) { setError(errorText(e)); } finally { setSaving(false); }
  };

  if (!ready) return <FormPage><ActivityIndicator color={theme.primary} /></FormPage>;
  if (!bp) return <FormPage><Text style={{ color: theme.coral }}>{error || "Product type not found."}</Text></FormPage>;
  return <FormPage>
    <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 22 }}>New {bp.name} product</Text>
    <Pressable onPress={() => router.replace("/(app)/products/create")} style={{ marginTop: 4, marginBottom: 12 }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold, fontSize: 12 }}>Change product type</Text></Pressable>
    {error ? <Text accessibilityRole="alert" style={{ color: theme.coral, fontFamily: fontFamily.medium, marginBottom: 10 }}>{error}</Text> : null}
    {sysFields.image?.required && !sysFields.image.hidden ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 10 }}>This product type requires an image. Image upload is not supported on mobile yet — create it on the web app.</Text> : null}
    {isVariant && !axes.length ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 10 }}>This type has no variant options yet. Add options such as Color or Size to it first.</Text> : null}

    <Section title="Basics">
      <Field label="Product name" value={name} onChangeText={setName} placeholder="Product name" />
      {!sysFields.description?.hidden ? <Field label={`Description${sysReq("description") ? " *" : ""}`} value={description} onChangeText={setDescription} placeholder="Description" multiline /> : null}
      {!sysFields.internal_notes?.hidden ? <Field label={`Internal notes${sysReq("internal_notes") ? " *" : ""}`} value={notes} onChangeText={setNotes} placeholder="Internal notes" multiline /> : null}
      <Chips label="Category" rows={[{ id: "", name: "None" }, ...categories]} value={categoryId} onChange={setCategoryId} />
      {brands.length ? <Chips label="Brand" rows={[{ id: "", name: "None" }, ...brands]} value={brandId} onChange={setBrandId} /> : null}
    </Section>

    <Section title="Pricing" hint={isVariant ? "Base price. Each variant can override it below." : undefined}>
      <Chips label="Base unit" rows={units.map((u) => ({ id: u.id, name: `${u.name} (${u.symbol})` }))} value={unitId} onChange={setUnitId} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Field flex={1} label="Selling price (Ks)" value={sellingPrice} onChangeText={setSellingPrice} keyboardType="decimal-pad" placeholder="0" />
        <Field flex={1} label={`Cost price (Ks)${sysReq("cost_price") || policy.cost_required ? " *" : ""}`} value={costPrice} onChangeText={setCostPrice} keyboardType="decimal-pad" placeholder="0" />
      </View>
      {pricingMode === "price_range" ? <Field label="Minimum price (Ks)" value={minPrice} onChangeText={setMinPrice} keyboardType="decimal-pad" placeholder="Floor price" /> : null}
      {modes.length > 1 ? <Chips label="Pricing method" rows={modes.map((m) => ({ id: m, name: m.replaceAll("_", " ") }))} value={pricingMode} onChange={(m) => { setPricingMode(m); if (m === "wholesale" && !tiers.length) setTiers([{ min_quantity: "", max_quantity: "", price: "" }]); }} /> : null}
      {pricingMode === "wholesale" ? <View>
        {tiers.map((t, i) => <View key={i} style={{ flexDirection: "row", gap: 6 }}>
          {[["min_quantity", "Min qty"], ["max_quantity", "Max (optional)"], ["price", "Price"]].map(([k, ph]) => <Field key={k} flex={1} label={i === 0 ? ph : ""} placeholder={ph} keyboardType="decimal-pad" value={String(t[k])} onChangeText={(v) => setTiers((all) => all.map((x, idx) => idx === i ? { ...x, [k]: v } : x))} />)}
        </View>)}
        <Pressable onPress={() => setTiers((all) => [...all, { min_quantity: "", max_quantity: "", price: "" }])}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold }}>+ Add tier</Text></Pressable>
      </View> : null}
    </Section>

    {!isVariant ? <Section title="Stock">
      <Field label="Opening stock" value={openingStock} onChangeText={setOpeningStock} keyboardType="decimal-pad" placeholder="0" />
      <Field label="Low-stock alert at" value={minStock} onChangeText={setMinStock} keyboardType="decimal-pad" placeholder="Optional" />
      {hasStock && branches.length > 1 ? <Chips label="Add stock to branch" rows={branches} value={stockBranchId} onChange={setStockBranchId} /> : null}
    </Section> : <>
      <Section title="Stock alert"><Field label="Low-stock alert at" value={minStock} onChangeText={setMinStock} keyboardType="decimal-pad" placeholder="Optional" /></Section>
      <Section title="Variants" hint="Each combination has its own SKU, barcode and stock.">
        <VariantRowsEditor axes={axes} rows={variants} setRows={setVariants} />
        {hasStock && branches.length > 1 ? <View style={{ marginTop: 10 }}><Chips label="Add opening stock to branch" rows={branches} value={stockBranchId} onChange={setStockBranchId} /></View> : null}
      </Section>
    </>}

    {schema.length ? <Section title="Product details">
      {schema.map((f) => <CustomFieldInput key={f.key} field={f} value={customFields[f.key]}
        onChange={(v) => setCustomFields((p) => ({ ...p, [f.key]: v }))} />)}
    </Section> : null}

    <Button title="Create product" loading={saving} disabled={invalid} onPress={save} />
  </FormPage>;
}
