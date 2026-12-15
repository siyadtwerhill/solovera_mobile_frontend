import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Building2 } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Button, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Forbidden, Sheet, errorText, handleActionError, isForbidden } from "./TeamUi";
import { Row } from "../common/Ui";

export function BranchesScreen() {
  const theme = useTheme();
  const { token } = useAuth();
  const { can } = usePermissions();

  const [branches, setBranches] = useState([]);
  const [quota, setQuota] = useState(null);
  const [modeEnabled, setModeEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [sheet, setSheet] = useState({ open: false, branch: null });

  const canView = can("branches.view");

  const load = useCallback(async (pull = false) => {
    if (!canView) { setLoading(false); return; }
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const data = await apiService.getBranches(token);
      setBranches(data.branches || []);
      setQuota(data.quota ?? null);
      setModeEnabled(Boolean(data.branch_mode_enabled));
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to do this.");
      else setError(e.message || "Could not load branches.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, canView]);

  useEffect(() => { load(); }, [load]);

  const remove = (branch) => Alert.alert("Delete branch?", `${branch.name} will be deleted.`, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => {
      try { await apiService.deleteBranch(token, branch.id); load(); }
      catch (e) { handleActionError(e, setError); }
    } },
  ]);

  if (!canView || forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Branches" back backHref="/(app)/(tabs)" />
    <Forbidden detail={canView ? forbidden : "Your role doesn't include branches.view."} onRetry={canView ? () => load() : undefined} />
  </SafeAreaView>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      <Heading theme={theme} title="Branches" subtitle={`${branches.length} branch${branches.length === 1 ? "" : "es"}${quota?.limit != null ? ` · plan limit ${quota.used}/${quota.limit}` : ""}`} back backHref="/(app)/(tabs)" />
      {modeEnabled && can("branches.create") ? <View style={{ marginBottom: 12 }}><Button theme={theme} title="Add branch" icon={Plus} onPress={() => setSheet({ open: true, branch: null })} /></View> : null}
      {!modeEnabled ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 12 }}>Multiple branch operations require a plan with the Branches module and a limit of at least two branches.</Text> : null}
      <ErrorBox theme={theme} text={error} retry={() => load()} />

      {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 24 }} /> : branches.length ? branches.map((branch) => <Row key={branch.id} icon={Building2} title={branch.name}
        sub={[branch.address, branch.phone].filter(Boolean).join(" · ")}
        meta={`${branch.head?.user?.name ? `Head: ${branch.head.user.name}` : "No branch head"} · ${branch.staff_count ?? 0} staff`}
        tag={branch.is_active ? "Active" : "Inactive"} tone={branch.is_active ? theme.primaryDark : theme.coral}>
        {can("branches.edit") ? <View style={{ flex: 1 }}><Button theme={theme} secondary title="Edit" onPress={() => setSheet({ open: true, branch })} /></View> : null}
        {can("branches.delete") ? <View style={{ flex: 1 }}><Button theme={theme} danger title="Delete" onPress={() => remove(branch)} /></View> : null}
      </Row>) : <Empty theme={theme} title="No branches yet" />}
    </ScrollView>

    {sheet.open ? <BranchSheet branch={sheet.branch} onClose={() => setSheet({ open: false, branch: null })} onSaved={() => { setSheet({ open: false, branch: null }); load(); }} /> : null}
  </SafeAreaView>;
}

function BranchSheet({ branch, onClose, onSaved }) {
  const theme = useTheme();
  const { token } = useAuth();
  const isEdit = Boolean(branch);

  const [name, setName] = useState(branch?.name || "");
  const [address, setAddress] = useState(branch?.address || "");
  const [phone, setPhone] = useState(branch?.phone || "");
  const [isActive, setIsActive] = useState(branch?.is_active ?? true);
  const [headStaffId, setHeadStaffId] = useState(branch?.head_staff_id ? String(branch.head_staff_id) : "");
  const [staff, setStaff] = useState([]);
  const [staffLoading, setStaffLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;
    apiService.getEmployees(token, { branch_id: branch.id, per_page: 100 }).then((data) => {
      if (!active) return;
      const raw = data.employees?.data || data.employees || [];
      setStaff((Array.isArray(raw) ? raw : []).filter((s) => s.status === "active"));
    }).catch((e) => active && setError(errorText(e))).finally(() => active && setStaffLoading(false));
    return () => { active = false; };
  }, [token, isEdit, branch?.id]);

  const submit = async () => {
    if (!name.trim()) { setError("Enter a branch name."); return; }
    setSaving(true); setError("");
    try {
      const payload = { name: name.trim(), address: address.trim() || null, phone: phone.trim() || null };
      if (isEdit) await apiService.updateBranch(token, branch.id, { ...payload, is_active: isActive, head_staff_id: headStaffId ? Number(headStaffId) : null });
      else await apiService.addBranch(token, payload);
      onSaved();
    } catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  return <Sheet visible title={isEdit ? "Edit branch" : "Add branch"} onClose={onClose}>
    <ErrorBox theme={theme} text={error} />
    <Field label="Branch name" value={name} onChangeText={setName} placeholder="Branch name" />
    <Field label="Address" value={address} onChangeText={setAddress} placeholder="Optional" />
    <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Optional" />
    {isEdit ? <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
      <Text style={{ flex: 1, color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>Branch is active</Text>
      <Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: theme.primary, false: theme.border }} />
    </View> : null}
    {isEdit ? <>
      <ChipRow label="Branch Head" loading={staffLoading} options={[{ value: "", label: "Not assigned" }, ...staff.map((s) => ({ value: String(s.id), label: s.user?.name || `Staff ${s.id}` }))]} value={headStaffId} onChange={setHeadStaffId} />
      <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginBottom: 14 }}>Only active employees already assigned to this branch can be selected. Assignment grants Branch Head permissions.</Text>
    </> : <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 14 }}>Create the branch and assign employees to it first. You can then choose its Branch Head by editing the branch.</Text>}
    <Button theme={theme} title={isEdit ? "Save changes" : "Add branch"} busy={saving} onPress={submit} />
  </Sheet>;
}
