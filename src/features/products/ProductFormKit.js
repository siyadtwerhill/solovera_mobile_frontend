import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Check, ChevronDown } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fontFamily, useTheme } from "../../theme";

export const rowsOf = (value, key) => { const list = key ? value?.[key] ?? value : value; return Array.isArray(list) ? list : Array.isArray(list?.data) ? list.data : []; };
export const errorText = (e) => Object.values(e?.errors || {}).flat()[0] || e?.message || "Something went wrong.";
export const newVariantRow = (axes) => ({ attributes: Object.fromEntries((axes || []).map((a) => [a.key, a.options?.[0] || ""])) });

export function FormPage({ children }) {
  const theme = useTheme();
  return <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>{children}</ScrollView>
  </SafeAreaView>;
}

export function Section({ title, hint, children }) {
  const theme = useTheme();
  return <View style={{ borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, padding: 14, marginBottom: 12 }}>
    <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{title}</Text>
    {hint ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 3 }}>{hint}</Text> : null}
    <View style={{ marginTop: 11 }}>{children}</View>
  </View>;
}

export function Field({ label, value, onChangeText, placeholder, keyboardType = "default", multiline = false, flex }) {
  const theme = useTheme();
  return <View style={{ marginBottom: 10, flex }}>
    <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 5 }}>{label}</Text>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={theme.muted} keyboardType={keyboardType} multiline={multiline}
      style={{ minHeight: multiline ? 76 : 50, textAlignVertical: multiline ? "top" : "center", borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, paddingHorizontal: 11, paddingVertical: 9, color: theme.text, fontFamily: fontFamily.regular }} />
  </View>;
}

/** Dropdown. rows: [{ id, name }] */
export function Select({ label, rows, value, onChange, placeholder = "Select" }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = rows.find((r) => String(r.id) === String(value));
  const shown = q.trim() ? rows.filter((r) => String(r.name).toLowerCase().includes(q.trim().toLowerCase())) : rows;
  const close = () => { setOpen(false); setQ(""); };
  return <View style={{ marginBottom: 10 }}>
    {label ? <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 6 }}>{label}</Text> : null}
    <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={label || placeholder}
      style={{ minHeight: 43, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 11, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, paddingHorizontal: 11 }}>
      <Text numberOfLines={1} style={{ flex: 1, color: current ? theme.text : theme.muted, fontFamily: fontFamily.regular }}>{current ? current.name : placeholder}</Text>
      <ChevronDown size={17} color={theme.muted} />
    </Pressable>
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.62)" }}>
        <View style={{ maxHeight: "75%", borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 16, marginBottom: 10 }}>{label || placeholder}</Text>
          {rows.length > 8 ? <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={theme.muted}
            style={{ minHeight: 42, borderRadius: 11, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, paddingHorizontal: 11, color: theme.text, marginBottom: 8 }} /> : null}
          <ScrollView keyboardShouldPersistTaps="handled">
            {shown.map((r) => { const active = String(value ?? "") === String(r.id); return <Pressable key={String(r.id)} onPress={() => { onChange(String(r.id)); close(); }}
              style={{ minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: theme.border }}>
              <Text style={{ color: theme.text, fontFamily: active ? fontFamily.bold : fontFamily.medium, flex: 1 }}>{r.name}</Text>
              {active ? <Check size={17} color={theme.primaryDark} /> : null}
            </Pressable>; })}
            {!shown.length ? <Text style={{ color: theme.muted, paddingVertical: 14 }}>No matches.</Text> : null}
          </ScrollView>
          <Pressable onPress={close} style={{ alignSelf: "center", padding: 12 }}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold }}>Close</Text></Pressable>
        </View>
      </View>
    </Modal>
  </View>;
}

/** 4 or fewer options show as chips, more than 4 become a dropdown. */
export function Chips({ label, rows, value, onChange }) {
  const theme = useTheme();
  if (rows.length > 4) return <Select label={label} rows={rows} value={value} onChange={onChange} />;
  return <View style={{ marginBottom: 10 }}>
    {label ? <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 6 }}>{label}</Text> : null}
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {rows.map((r) => { const active = String(value ?? "") === String(r.id); return <Pressable key={String(r.id)} onPress={() => onChange(String(r.id))}
        style={{ paddingHorizontal: 15, paddingVertical: 10, marginRight: 8, borderRadius: 12, backgroundColor: active ? theme.primary : theme.soft }}>
        <Text style={{ color: active ? theme.onPrimary : theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>{r.name}</Text></Pressable>; })}
    </ScrollView>
  </View>;
}

export function AxisPicker({ axes, attributes, onChange }) {
  const theme = useTheme();
  return axes.map((axis) => <View key={axis.key}>
    {axis.options?.length
      ? <Chips label={axis.label} rows={axis.options.map((o) => ({ id: o, name: o }))} value={attributes?.[axis.key]} onChange={(v) => onChange({ ...attributes, [axis.key]: v })} />
      : <Field label={axis.label} value={attributes?.[axis.key] || ""} onChangeText={(v) => onChange({ ...attributes, [axis.key]: v })} placeholder={axis.label} />}
  </View>);
}

export function VariantRowsEditor({ axes, rows, setRows, showStock = true }) {
  const theme = useTheme();
  if (!axes?.length) return <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12 }}>This product type has no variant options. Add options such as Color or Size to the product type first.</Text>;
  const patch = (i, p) => setRows((all) => all.map((r, idx) => idx === i ? { ...r, ...p } : r));
  return <View>
    {rows.map((row, i) => <View key={i} style={{ padding: 11, marginBottom: 9, borderRadius: 13, backgroundColor: theme.field, borderWidth: 1, borderColor: theme.border }}>
      <AxisPicker axes={axes} attributes={row.attributes} onChange={(attributes) => patch(i, { attributes })} />
      <Field label="SKU (optional)" value={row.sku || ""} onChangeText={(sku) => patch(i, { sku })} placeholder="Auto-generated if empty" />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Field flex={1} label="Price (Ks)" value={row.selling_price || ""} onChangeText={(selling_price) => patch(i, { selling_price })} keyboardType="decimal-pad" placeholder="Optional" />
        <Field flex={1} label="Cost (Ks)" value={row.purchase_price || ""} onChangeText={(purchase_price) => patch(i, { purchase_price })} keyboardType="decimal-pad" placeholder="Optional" />
      </View>
      {showStock ? <Field label="Opening stock" value={row.opening_stock || ""} onChangeText={(opening_stock) => patch(i, { opening_stock })} keyboardType="decimal-pad" placeholder="0" /> : null}
      {rows.length > 1 ? <Pressable onPress={() => setRows((all) => all.filter((_, idx) => idx !== i))} style={{ alignSelf: "flex-end" }}><Text style={{ color: theme.coral, fontFamily: fontFamily.bold, fontSize: 12 }}>Remove variant</Text></Pressable> : null}
    </View>)}
    <Pressable onPress={() => setRows((all) => [...all, newVariantRow(axes)])}><Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold }}>+ Add another variant</Text></Pressable>
  </View>;
}

/** Renders one blueprint custom field with the right input for its type. */
export function CustomFieldInput({ field, value, onChange }) {
  const theme = useTheme();
  const type = field.type || "text";
  const label = `${field.label ?? field.key}${field.required ? " *" : ""}`;
  const opts = (field.options || []).map((o) => ({ id: o.value ?? o, name: o.label ?? o }));

  if (["select", "multi_select"].includes(type) && opts.length) {
    const multi = type === "multi_select";
    const selected = multi ? (Array.isArray(value) ? value : value ? [value] : []) : value;
    return <View style={{ marginBottom: 10 }}>
      <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 6 }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {opts.map((o) => { const on = multi ? selected.map(String).includes(String(o.id)) : String(selected ?? "") === String(o.id);
          return <Pressable key={String(o.id)} onPress={() => multi
              ? onChange(on ? selected.filter((x) => String(x) !== String(o.id)) : [...selected, o.id])
              : onChange(o.id)}
            style={{ paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: on ? theme.primary : theme.border, backgroundColor: on ? theme.soft : theme.field }}>
            <Text style={{ color: theme.text, fontFamily: fontFamily.medium, fontSize: 11 }}>{o.name}</Text></Pressable>; })}
      </View>
    </View>;
  }
  if (["boolean", "checkbox"].includes(type)) {
    return <View style={{ marginBottom: 10 }}>
      <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 6 }}>{label}</Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {[[true, "Yes"], [false, "No"]].map(([v, name]) => { const on = value === v; return <Pressable key={name} onPress={() => onChange(v)}
          style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: on ? theme.primary : theme.border, backgroundColor: on ? theme.soft : theme.field }}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.medium, fontSize: 11 }}>{name}</Text></Pressable>; })}
      </View>
    </View>;
  }
  if (type === "date") {
    return <Field label={label} value={value ?? ""} onChangeText={onChange} placeholder="YYYY-MM-DD" />;
  }
  if (type === "textarea") {
    return <Field label={label} value={value ?? ""} onChangeText={onChange} placeholder={field.label} multiline />;
  }
  return <Field label={label} value={value == null ? "" : String(value)} placeholder={field.label}
    keyboardType={["number", "decimal", "number_unit"].includes(type) ? "decimal-pad" : "default"}
    onChangeText={(v) => onChange(["number", "decimal", "number_unit"].includes(type) ? (v === "" ? "" : Number(v)) : v)} />;
}
