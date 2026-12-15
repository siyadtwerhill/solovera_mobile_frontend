import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Share, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import useDebounce from "../../hooks/useDebounce";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Forbidden, Sheet, errorText, handleActionError, isBranchHeadRole, isForbidden } from "./TeamUi";
import Segments from "../common/Segments";
import { Row, SearchPill } from "../common/Ui";

const hasBranchHead = (staff) => (staff?.user?.roles || []).some(isBranchHeadRole);

export function EmployeesScreen() {
  const theme = useTheme();
  const { token, user } = useAuth();
  const { can } = usePermissions();
  const isBranchHead = Boolean(user?.is_branch_head);

  const [employees, setEmployees] = useState([]);
  const [quota, setQuota] = useState(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const debounced = useDebounce(query, 300);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [sheet, setSheet] = useState({ open: false, staff: null });
  const [created, setCreated] = useState(null);

  const canView = can("employees.view");
  const canCreate = can("employees.create") && (!isBranchHead || can("employees.roles.view"));
  const canEdit = can("employees.edit");
  const canDelete = can("employees.delete");

  const load = useCallback(async (pull = false) => {
    if (!canView) { setLoading(false); return; }
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const data = await apiService.getEmployees(token, { per_page: 100, search: debounced.trim(), status });
      setEmployees(data.employees?.data || data.employees || []);
      setQuota(data.quota ?? null);
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to do this.");
      else setError(e.message || "Could not load employees.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, canView, debounced, status]);

  useEffect(() => { load(); }, [load]);

  const toggleStatus = (staff) => {
    const next = staff.status === "active" ? "inactive" : "active";
    Alert.alert(next === "inactive" ? "Deactivate employee?" : "Reactivate employee?", staff.user?.name, [
      { text: "Cancel", style: "cancel" },
      { text: next === "inactive" ? "Deactivate" : "Reactivate", onPress: async () => {
        try { await apiService.updateEmployee(token, staff.id, { status: next }); load(); }
        catch (e) { handleActionError(e, setError); }
      } },
    ]);
  };

  const remove = (staff) => Alert.alert("Remove employee?", `${staff.user?.name} will no longer be able to sign in. Their sales history is kept.`, [
    { text: "Cancel", style: "cancel" },
    { text: "Remove", style: "destructive", onPress: async () => {
      try { await apiService.deleteEmployee(token, staff.id); load(); }
      catch (e) { handleActionError(e, setError); }
    } },
  ]);

  if (!canView || forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Employees" back backHref="/(app)/(tabs)" />
    <Forbidden detail={canView ? forbidden : "Your role doesn't include employees.view."} onRetry={canView ? () => load() : undefined} />
  </SafeAreaView>;

  const subtitle = isBranchHead
    ? `Employees assigned to ${user?.branch?.name || "your branch"}`
    : `${quota?.used ?? employees.length} people have access${quota?.limit != null ? ` · limit ${quota.limit}` : ""}`;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      <Heading theme={theme} title="Employees" subtitle={subtitle} back backHref="/(app)/(tabs)" />
      {canCreate ? <View style={{ marginBottom: 12 }}><Button theme={theme} title="Add employee" icon={Plus} onPress={() => setSheet({ open: true, staff: null })} /></View> : null}
      <SearchPill value={query} onChangeText={setQuery} placeholder="Search name or email" />
      <Segments value={status} onChange={setStatus} options={[{ value: "", label: "All" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
      <ErrorBox theme={theme} text={error} retry={() => load()} />

      {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 24 }} /> : employees.length ? employees.map((staff) => {
        const own = Number(staff.user_id) === Number(user?.id);
        const role = staff.user?.roles?.[0]?.name;
        const showActions = !own || !isBranchHead;
        return <Row key={staff.id} initial={staff.user?.name} title={`${staff.user?.name || "—"}${own ? " (you)" : ""}`}
          sub={staff.user?.email} meta={`${role || "No role"} · ${staff.branch?.name || "All branches"}`}
          tag={staff.status === "active" ? "Active" : "Inactive"} tone={staff.status === "active" ? theme.primaryDark : theme.coral}>
          {showActions && canEdit ? <View style={{ flex: 1 }}><Button theme={theme} secondary title="Edit" onPress={() => setSheet({ open: true, staff })} /></View> : null}
          {canEdit && !own ? <View style={{ flex: 1 }}><Button theme={theme} secondary title={staff.status === "active" ? "Deactivate" : "Reactivate"} onPress={() => toggleStatus(staff)} /></View> : null}
          {canDelete && !own ? <View style={{ flex: 1 }}><Button theme={theme} danger title="Remove" onPress={() => remove(staff)} /></View> : null}
        </Row>;
      }) : <Empty theme={theme} title="No employees found" detail="Try another search or add an employee." />}
    </ScrollView>

    {sheet.open ? <EmployeeSheet staff={sheet.staff} branchHead={isBranchHead} assignedBranch={user?.branch} onClose={() => setSheet({ open: false, staff: null })}
      onSaved={(result) => { setSheet({ open: false, staff: null }); if (result) setCreated(result); load(); }} /> : null}

    <Sheet visible={Boolean(created)} title="Employee added" onClose={() => setCreated(null)}>
      {created ? <View>
        <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 12 }}>Share these login details. Ask the employee to change the default password after signing in.</Text>
        <Card theme={theme}>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>Email</Text>
          <Text selectable style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 14, marginBottom: 10 }}>{created.email}</Text>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>Default password</Text>
          <Text selectable style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 16 }}>{created.password}</Text>
        </Card>
        <View style={{ gap: 8 }}>
          <Button theme={theme} secondary title="Share login details" onPress={() => Share.share({ message: `Solvera Retail login\nEmail: ${created.email}\nPassword: ${created.password}` })} />
          <Button theme={theme} title="Done" onPress={() => setCreated(null)} />
        </View>
      </View> : null}
    </Sheet>
  </SafeAreaView>;
}

function EmployeeSheet({ staff, branchHead, assignedBranch, onClose, onSaved }) {
  const theme = useTheme();
  const { token } = useAuth();
  const isEdit = Boolean(staff);
  const staffIsBranchHead = hasBranchHead(staff);
  const branchManagedElsewhere = branchHead || staffIsBranchHead;

  const [name, setName] = useState(staff?.user?.name || "");
  const [email, setEmail] = useState(staff?.user?.email || "");
  const [phone, setPhone] = useState(staff?.phone || "");
  const currentRoleId = String(staff?.user?.roles?.[0]?.id || "");
  const [roles, setRoles] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [roleId, setRoleId] = useState(currentRoleId);
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(!branchManagedElsewhere);
  const [branchId, setBranchId] = useState(staff?.branch_id ? String(staff.branch_id) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const showRole = !staffIsBranchHead && (!branchHead || !isEdit);

  useEffect(() => {
    if (!showRole) { setRolesLoading(false); return undefined; }
    let active = true;
    apiService.getRoles(token).then((data) => {
      if (!active) return;
      const list = (data.roles || []).filter((r) => !isBranchHeadRole(r));
      setRoles(list);
      setRoleId((cur) => cur || String(list[0]?.id || ""));
    }).catch((e) => active && setError(errorText(e))).finally(() => active && setRolesLoading(false));
    return () => { active = false; };
  }, [token, showRole]);

  useEffect(() => {
    if (branchManagedElsewhere) return undefined;
    let active = true;
    apiService.getBranches(token).then((data) => active && setBranches(data.branches || []))
      .catch((e) => active && setError(errorText(e))).finally(() => active && setBranchesLoading(false));
    return () => { active = false; };
  }, [token, branchManagedElsewhere]);

  const submit = async () => {
    if (!name.trim()) { setError("Enter the employee's name."); return; }
    if (!isEdit && !email.trim()) { setError("Enter the employee's email."); return; }
    if (showRole && !isEdit && !roleId) { setError("Please select a role."); return; }
    setSaving(true); setError("");
    try {
      if (isEdit) {
        await apiService.updateEmployee(token, staff.id, {
          name: name.trim(), phone: phone.trim() || null,
          ...(showRole && roleId && roleId !== currentRoleId ? { role_id: Number(roleId) } : {}),
          ...(!branchManagedElsewhere ? { branch_id: branchId ? Number(branchId) : null } : {}),
        });
        onSaved(null);
      } else {
        const res = await apiService.addEmployee(token, {
          name: name.trim(), email: email.trim(), phone: phone.trim() || null, role_id: Number(roleId),
          ...(!branchManagedElsewhere ? { branch_id: branchId ? Number(branchId) : null } : {}),
        });
        onSaved({ email: email.trim(), password: res.default_password });
      }
    } catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  return <Sheet visible title={isEdit ? "Edit employee" : "Add employee"} onClose={onClose}>
    <ErrorBox theme={theme} text={error} />
    <Field label="Full name" value={name} onChangeText={setName} placeholder="Full name" />
    {!isEdit ? <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="name@example.com" /> : null}
    <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Optional" />
    {showRole ? <ChipRow label="Role" loading={rolesLoading} options={roles.map((r) => ({ value: String(r.id), label: r.name }))} value={roleId} onChange={setRoleId} /> : null}
    {!branchManagedElsewhere ? <ChipRow label="Branch" loading={branchesLoading} options={[{ value: "", label: "All branches" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} value={branchId} onChange={setBranchId} /> : null}
    {branchHead ? <Field label="Assigned branch" value={staff?.branch?.name || assignedBranch?.name || "Branch assignment unavailable"} onChangeText={() => {}} hint="You can only manage employees in your own branch." /> : null}
    {staffIsBranchHead && !branchHead ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 12 }}>Branch Head role and branch are managed from the Branches screen.</Text> : null}
    <Button theme={theme} title={isEdit ? "Save changes" : "Add employee"} busy={saving} onPress={submit} />
  </Sheet>;
}
