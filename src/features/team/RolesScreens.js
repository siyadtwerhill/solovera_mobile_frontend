import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronDown, ChevronRight, Save, ShieldCheck, UserCog } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { Field, Forbidden, Pill, Sheet, handleActionError, isBranchHeadRole, isForbidden } from "./TeamUi";
import { AddButton, Intro, Row, SearchPill } from "../common/Ui";
import { permissionDescription, permissionLabel } from "./permissionMeta";

const isSystemRole = (role) => role?.is_system === true || isBranchHeadRole(role);

export function RolesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token } = useAuth();
  const { can } = usePermissions();
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const canView = can("employees.roles.view");

  const load = useCallback(async (pull = false) => {
    if (!canView) { setLoading(false); return; }
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try { setRoles((await apiService.getRoles(token)).roles || []); }
    catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to do this.");
      else setError(e.message || "Could not load roles.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, canView]);

  useEffect(() => { load(); }, [load]);

  if (!canView || forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Roles" back backHref="/(app)/(tabs)" />
    <Forbidden detail={canView ? forbidden : "Your role doesn't include employees.roles.view."} onRetry={canView ? () => load() : undefined} />
  </SafeAreaView>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      <Heading theme={theme} title="Roles & Permissions" />
      <Intro hint="Control what each role can see and do" action={can("employees.roles.create") ? <AddButton accessibilityLabel="New role" onPress={() => setCreateOpen(true)} /> : null} />
      <ErrorBox theme={theme} text={error} retry={() => load()} />
      {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 24 }} /> : roles.length ? roles.map((role) => (
        <Row key={role.id}
          icon={isSystemRole(role) ? ShieldCheck : UserCog}
          title={role.name}
          sub={role.description}
          meta={`${role.employee_count} employee${role.employee_count === 1 ? "" : "s"}`}
          tag={isSystemRole(role) ? "System" : null}
          tone={theme.warning}
          onPress={() => router.push({ pathname: "/(app)/roles/[roleId]", params: { roleId: role.id } })} />
      )) : <Empty theme={theme} title="No roles yet" />}
    </ScrollView>
    {createOpen ? <RoleSheet onClose={() => setCreateOpen(false)} onCreated={(role) => { setCreateOpen(false); router.push({ pathname: "/(app)/roles/[roleId]", params: { roleId: role.id } }); }} /> : null}
  </SafeAreaView>;
}

function RoleSheet({ onClose, onCreated }) {
  const theme = useTheme();
  const { token } = useAuth();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim()) { setError("Enter a role name."); return; }
    setSaving(true); setError("");
    try {
      const { role } = await apiService.createRole(token, { name: name.trim(), description: description.trim() || null });
      onCreated(role);
    } catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  return <Sheet visible title="Create new role" onClose={onClose}>
    <ErrorBox theme={theme} text={error} />
    <Field label="Role name" value={name} onChangeText={setName} placeholder="e.g. Supervisor" hint="Choose a descriptive name (Supervisor, Cashier, Manager)." />
    <Field label="Description" value={description} onChangeText={setDescription} multiline placeholder="e.g. Can manage daily sales and schedules" />
    <Button theme={theme} title="Create role" busy={saving} onPress={submit} />
  </Sheet>;
}

export function RoleDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { roleId } = useLocalSearchParams();
  const { token } = useAuth();
  const { can } = usePermissions();

  const [matrix, setMatrix] = useState(null);
  const [granted, setGranted] = useState(new Set());
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);

  const canEdit = can("employees.roles.edit");
  const q = search.trim().toLowerCase();

  const load = useCallback(async () => {
    setLoading(true); setError(""); setForbidden(null);
    try {
      const data = await apiService.getRoleMatrix(token, roleId);
      setMatrix(data);
      setGranted(new Set(data.granted_permission_ids));
      setDirty(false);
      setOpen(new Set(data.available_modules.slice(0, 1).map((m) => m.id)));
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to do this.");
      else setError(e.message || "Could not load this role.");
    } finally { setLoading(false); }
  }, [token, roleId]);

  useEffect(() => { load(); }, [load]);

  const modules = useMemo(() => {
    if (!matrix) return [];
    return matrix.available_modules.map((m) => {
      const mMatch = !q || m.name.toLowerCase().includes(q);
      const features = m.features.map((f) => {
        const matched = mMatch || f.name.toLowerCase().includes(q);
        const permissions = matched ? f.permissions : f.permissions.filter((p) =>
          [p.name, permissionLabel(p), permissionDescription(p, f.name)].some((v) => v.toLowerCase().includes(q)));
        return { ...f, permissions, allIds: f.permissions.map((p) => p.id), matched };
      }).filter((f) => f.permissions.length > 0 || (f.allIds.length === 0 && f.matched));
      return { ...m, features };
    }).filter((m) => m.features.length > 0);
  }, [matrix, q]);

  const lockedModules = useMemo(() => (matrix?.locked_modules || []).filter((m) => !q || m.name.toLowerCase().includes(q)), [matrix, q]);

  const togglePermission = (id) => { setGranted((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; }); setDirty(true); };
  const toggleFeature = (ids) => {
    const all = ids.length > 0 && ids.every((id) => granted.has(id));
    setGranted((prev) => { const next = new Set(prev); ids.forEach((id) => (all ? next.delete(id) : next.add(id))); return next; });
    setDirty(true);
  };
  const toggleModule = (id) => setOpen((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });

  const save = async () => {
    setSaving(true); setError("");
    try {
      await apiService.updateRolePermissions(token, roleId, Array.from(granted));
      setDirty(false);
      Alert.alert("Saved", "Permissions updated.");
    } catch (e) { handleActionError(e, setError); }
    finally { setSaving(false); }
  };

  const deleteRole = () => Alert.alert("Delete role?", `${matrix.role.name} will be deleted.`, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => {
      try { await apiService.deleteRole(token, roleId); router.replace("/(app)/roles"); }
      catch (e) { handleActionError(e, setError); }
    } },
  ]);

  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, justifyContent: "center" }}><ActivityIndicator color={theme.primary} /></SafeAreaView>;
  if (forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Role" back backHref="/(app)/roles" />
    <Forbidden detail={forbidden} onRetry={load} />
  </SafeAreaView>;
  if (!matrix) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}><Heading theme={theme} title="Role" back backHref="/(app)/roles" /><ErrorBox theme={theme} text={error || "Role not found."} retry={load} /></SafeAreaView>;

  const system = isSystemRole(matrix.role);

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: dirty ? 100 : 30 }}>
      <Heading theme={theme} title={matrix.role.name} subtitle={matrix.role.description || "No description"} back backHref="/(app)/roles" />
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{system ? <Pill text="System role · permissions editable" tone="violet" /> : null}</View>
      <ErrorBox theme={theme} text={error} />
      <SearchPill value={search} onChangeText={setSearch} placeholder="Search permissions or features" />

      {modules.map((module) => {
        const expanded = Boolean(q) || open.has(module.id);
        const all = module.features.flatMap((f) => f.allIds);
        const count = all.filter((id) => granted.has(id)).length;
        return <Card key={module.id} theme={theme} style={{ padding: 0, overflow: "hidden" }}>
          <Pressable onPress={() => toggleModule(module.id)} style={{ flexDirection: "row", alignItems: "center", padding: 13, gap: 8 }}>
            <Text style={{ flex: 1, color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{module.name}</Text>
            <Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 11 }}>{count}/{all.length}</Text>
            {expanded ? <ChevronDown size={16} color={theme.muted} /> : <ChevronRight size={16} color={theme.muted} />}
          </Pressable>
          {expanded ? module.features.map((feature) => {
            const grantedCount = feature.allIds.filter((id) => granted.has(id)).length;
            const allOn = feature.allIds.length > 0 && grantedCount === feature.allIds.length;
            return <View key={feature.id} style={{ borderTopWidth: 1, borderTopColor: theme.border, padding: 13 }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{feature.name}</Text>
                  <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>{grantedCount}/{feature.allIds.length} allowed</Text>
                </View>
                {canEdit && feature.allIds.length && (!q || feature.matched) ? <Pressable onPress={() => toggleFeature(feature.allIds)} style={{ paddingHorizontal: 11, paddingVertical: 6, borderRadius: 99, borderWidth: 1, borderColor: theme.border }}>
                  <Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 11 }}>{allOn ? "Clear all" : "Allow all"}</Text>
                </Pressable> : null}
              </View>
              {feature.allIds.length === 0 ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>No permissions are registered for this feature.</Text> : feature.permissions.map((p) => (
                <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: `${theme.border}88` }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>{permissionLabel(p)}</Text>
                    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 1 }}>{permissionDescription(p, feature.name)}</Text>
                  </View>
                  <Switch value={granted.has(p.id)} disabled={!canEdit} onValueChange={() => togglePermission(p.id)} trackColor={{ true: theme.primary, false: theme.border }} />
                </View>
              ))}
            </View>;
          }) : null}
        </Card>;
      })}

      {lockedModules.map((m) => <Card key={m.id} theme={theme} style={{ opacity: 0.6, flexDirection: "row", alignItems: "center" }}>
        <Text style={{ flex: 1, color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 13 }}>{m.name}</Text>
        <Pill text="Not on your plan" />
      </Card>)}

      {!modules.length && !lockedModules.length ? <Empty theme={theme} title="No matches" detail={`Nothing matches “${search}”.`} /> : null}

      {can("employees.roles.delete") && !system ? <View style={{ marginTop: 8 }}><Button theme={theme} danger title="Delete role" onPress={deleteRole} /></View> : null}
    </ScrollView>

    {dirty && canEdit ? <View style={{ position: "absolute", left: 14, right: 14, bottom: 14, padding: 10, borderRadius: 17, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}>
      <Button theme={theme} title="Save changes" icon={Save} busy={saving} onPress={save} />
    </View> : null}
  </SafeAreaView>;
}
