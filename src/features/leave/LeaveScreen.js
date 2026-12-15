import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams } from "expo-router";
import { Plus } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { isYmd, listOf } from "../common/helpers";
import Segments from "../common/Segments";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Forbidden, Pill, Sheet, ToggleRow, errorText, handleActionError, isForbidden } from "../team/TeamUi";

const isStaffRole = (role, user) => role === "staff" || role === "branch_head" || Boolean(user?.is_branch_head);
const STATUS_TONES = { pending: "warning", approved: "primary", rejected: "danger", cancelled: "muted" };

function BalanceCard({ theme, b }) {
  return <Card theme={theme} style={{ flex: 1, minWidth: "45%", padding: 11, marginBottom: 8 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: b.color || theme.primary }} />
      <Text style={{ flex: 1, color: theme.text, fontFamily: fontFamily.bold, fontSize: 13 }} numberOfLines={1}>{b.name}</Text>
    </View>
    <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 17, marginTop: 8 }}>
      {b.remaining == null ? "Unlimited" : `${b.remaining} left`}
    </Text>
    <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>
      {b.allowance != null ? `of ${b.allowance}` : "no annual cap"} · used {b.used ?? 0}{b.pending ? ` · pending ${b.pending}` : ""}
    </Text>
  </Card>;
}

function MyLeavePanel({ token }) {
  const theme = useTheme();
  const [data, setData] = useState(null);
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [sheet, setSheet] = useState(false);

  const load = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const [mine, typeList] = await Promise.all([
        apiService.getMyLeave(token),
        apiService.getLeaveTypes(token).catch(() => []),
      ]);
      setData(mine); setTypes(Array.isArray(typeList) ? typeList : listOf(typeList));
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "Only staff accounts have leave.");
      else setError(e.message || "Could not load leave.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const cancel = (req) => Alert.alert("Cancel leave?", `${req.type_name} · ${req.start_date} → ${req.end_date}`, [
    { text: "Keep", style: "cancel" },
    { text: "Cancel leave", style: "destructive", onPress: async () => {
      try { await apiService.cancelLeaveRequest(token, req.id); load(true); }
      catch (e) { handleActionError(e, setError); }
    } },
  ]);

  if (loading) return <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />;
  if (forbidden) return <Forbidden detail={forbidden} onRetry={load} />;

  const requests = data?.requests || [];
  return <>
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />}>
      {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <Text style={{ color: theme.textSoft, fontFamily: fontFamily.bold, fontSize: 14 }}>Balances</Text>
        <Pressable onPress={() => setSheet(true)} style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.primary }}>
          <Plus size={14} color={theme.onPrimary} /><Text style={{ color: theme.onPrimary, fontFamily: fontFamily.semibold, fontSize: 12 }}>Request leave</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {(data?.balances || []).map((b) => <BalanceCard key={b.leave_type_id} theme={theme} b={b} />)}
      </View>
      {!data?.balances?.length ? <Empty theme={theme} title="No leave types" detail="Your manager has not set up leave types yet." /> : null}

      <Text style={{ color: theme.textSoft, fontFamily: fontFamily.bold, fontSize: 14, marginTop: 14, marginBottom: 8 }}>My requests</Text>
      {requests.length ? requests.map((r) => <Card key={r.id} theme={theme} style={{ marginBottom: 8, padding: 11 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: r.color || theme.primary }} />
              <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{r.type_name}</Text>
            </View>
            <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 3 }}>
              {r.start_date} → {r.end_date} · {r.days} day(s){r.half_day ? ` (${r.half_day})` : ""}
            </Text>
            {r.decision_note ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>Note: {r.decision_note}</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end", gap: 6 }}>
            <Pill text={r.status} tone={STATUS_TONES[r.status] || "muted"} />
            {r.status === "pending" ? <Pressable onPress={() => cancel(r)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: theme.coral }}>
              <Text style={{ color: theme.coral, fontFamily: fontFamily.semibold, fontSize: 11 }}>Cancel</Text>
            </Pressable> : null}
          </View>
        </View>
      </Card>) : <Empty theme={theme} title="No requests" detail="Request leave using the button above." />}
    </ScrollView>
    <RequestSheet token={token} visible={sheet} types={types} forStaff={null} onClose={() => setSheet(false)} onSaved={() => { setSheet(false); load(true); }} theme={theme} />
  </>;
}

function RequestSheet({ token, visible, types, staffOptions, forStaff, onClose, onSaved, theme }) {
  const [staffId, setStaffId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [half, setHalf] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (visible) { setStaffId(""); setTypeId(""); setStart(""); setEnd(""); setHalf(""); setReason(""); setError(""); }
  }, [visible]);

  const type = types.find((t) => String(t.id) === String(typeId));
  const halfAllowed = type?.allow_half_day;

  const save = async () => {
    setBusy(true); setError("");
    const body = {
      leave_type_id: Number(typeId), start_date: start, end_date: end,
      ...(half && halfAllowed ? { half_day: half } : {}),
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    };
    try {
      if (forStaff) await apiService.createLeaveForStaff(token, { ...body, staff_id: Number(staffId) });
      else await apiService.createLeaveRequest(token, body);
      onSaved();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  const valid = typeId && isYmd(start) && isYmd(end) && (!forStaff || staffId);
  return <Sheet visible={visible} title={forStaff ? "Request leave for staff" : "Request leave"} onClose={onClose}>
    {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
    {forStaff && staffOptions?.length ? <ChipRow label="Staff" options={staffOptions} value={staffId} onChange={setStaffId} /> : null}
    <ChipRow label="Leave type" options={types.filter((t) => t.is_active !== false).map((t) => ({ value: String(t.id), label: t.name }))} value={typeId} onChange={(v) => { setTypeId(v); setHalf(""); }} />
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ flex: 1 }}><Field label="Start (YYYY-MM-DD)" value={start} onChangeText={setStart} placeholder="2026-02-01" /></View>
      <View style={{ flex: 1 }}><Field label="End (YYYY-MM-DD)" value={end} onChangeText={setEnd} placeholder="2026-02-03" /></View>
    </View>
    {halfAllowed ? <ChipRow label="Half day" options={[{ value: "", label: "Full day" }, { value: "am", label: "Morning" }, { value: "pm", label: "Afternoon" }]} value={half} onChange={setHalf} /> : null}
    <Field label="Reason (optional)" value={reason} onChangeText={setReason} placeholder="Why do you need leave?" multiline />
    <Button theme={theme} title="Submit request" busy={busy} disabled={!valid} onPress={save} />
  </Sheet>;
}

function DecisionSheet({ token, request, mode, onClose, onSaved, theme }) {
  // mode: "decision" (approve/reject) or "revoke"
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (request) { setNote(""); setError(""); } }, [request]);

  const action = mode === "revoke" ? null : mode;
  const save = async () => {
    if (!request) return;
    setBusy(true); setError("");
    try {
      if (mode === "revoke") await apiService.revokeLeaveRequest(token, request.id, { note: note.trim() });
      else await apiService.decideLeaveRequest(token, request.id, { action, note: note.trim() || undefined });
      onSaved();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  const title = mode === "revoke" ? "Revoke approved leave" : action === "approve" ? "Approve leave" : "Reject leave";
  const needsNote = mode === "revoke" || action === "reject";
  return <Sheet visible={!!request} title={title} onClose={onClose}>
    {request ? <>
      {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
      <Card theme={theme} style={{ marginBottom: 12 }}>
        <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 14 }}>{request.name} · {request.type_name}</Text>
        <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>{request.start_date} → {request.end_date} · {request.days} day(s){request.half_day ? ` (${request.half_day})` : ""}</Text>
        {request.reason ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 4 }}>Reason: {request.reason}</Text> : null}
      </Card>
      <Field label={needsNote ? "Note (required)" : "Note (optional)"} value={note} onChangeText={setNote} placeholder={mode === "revoke" ? "Why is this leave being revoked?" : "Message to the staff member"} multiline />
      <Button theme={theme} title={mode === "revoke" ? "Revoke" : action === "approve" ? "Approve" : "Reject"}
        danger={mode !== "approve" && action !== "approve"} busy={busy} disabled={needsNote && note.trim().length < 3} onPress={save} />
    </> : null}
  </Sheet>;
}

function RequestsPanel({ token, canApprove, staffOptions }) {
  const theme = useTheme();
  const [status, setStatus] = useState("pending");
  const [rows, setRows] = useState([]);
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [decision, setDecision] = useState(null); // {req, mode}
  const [forStaff, setForStaff] = useState(false);

  const load = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const [page, typeList] = await Promise.all([
        apiService.getLeaveRequests(token, { status: status || undefined, per_page: 50 }),
        apiService.getLeaveTypes(token).catch(() => []),
      ]);
      setRows(page?.data || listOf(page));
      setTypes(Array.isArray(typeList) ? typeList : listOf(typeList));
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to view leave requests.");
      else setError(e.message || "Could not load leave requests.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, status]);
  useEffect(() => { load(); }, [load]);

  if (loading) return <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />;
  if (forbidden) return <Forbidden detail={forbidden} onRetry={load} />;

  return <>
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <ChipRow options={[{ value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }, { value: "cancelled", label: "Cancelled" }, { value: "", label: "All" }]} value={status} onChange={setStatus} />
        </View>
        {canApprove ? <Pressable onPress={() => setForStaff(true)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.primary }}>
          <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.semibold, fontSize: 12 }}>For staff</Text>
        </Pressable> : null}
      </View>
      {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}
      {rows.length ? rows.map((r) => <Card key={r.id} theme={theme} style={{ marginBottom: 8, padding: 11 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: r.color || theme.primary }} />
              <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{r.name || `Staff #${r.staff_id}`}</Text>
            </View>
            <Text style={{ color: theme.textSoft, fontFamily: fontFamily.medium, fontSize: 12, marginTop: 2 }}>{r.type_name}</Text>
            <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>
              {r.start_date} → {r.end_date} · {r.days} day(s){r.half_day ? ` (${r.half_day})` : ""}
            </Text>
            {r.reason ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>Reason: {r.reason}</Text> : null}
            {r.decision_note ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>Note: {r.decision_note}</Text> : null}
          </View>
          <Pill text={r.status} tone={STATUS_TONES[r.status] || "muted"} />
        </View>
        {canApprove && r.status === "pending" ? <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
          <Pressable onPress={() => setDecision({ req: r, mode: "approve" })} style={{ flex: 1, paddingVertical: 8, borderRadius: 9, backgroundColor: theme.primary, alignItems: "center" }}>
            <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.semibold, fontSize: 12 }}>Approve</Text>
          </Pressable>
          <Pressable onPress={() => setDecision({ req: r, mode: "reject" })} style={{ flex: 1, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: theme.coral, alignItems: "center" }}>
            <Text style={{ color: theme.coral, fontFamily: fontFamily.semibold, fontSize: 12 }}>Reject</Text>
          </Pressable>
        </View> : null}
        {canApprove && r.status === "approved" ? <View style={{ marginTop: 10 }}>
          <Pressable onPress={() => setDecision({ req: r, mode: "revoke" })} style={{ alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, borderWidth: 1, borderColor: theme.border }}>
            <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12 }}>Revoke</Text>
          </Pressable>
        </View> : null}
      </Card>) : <Empty theme={theme} title="No requests" detail="Leave requests will appear here." />}
    </ScrollView>
    <DecisionSheet token={token} request={decision?.req} mode={decision?.mode} theme={theme}
      onClose={() => setDecision(null)} onSaved={() => { setDecision(null); load(true); }} />
    <RequestSheet token={token} visible={forStaff} types={types} staffOptions={staffOptions} forStaff onClose={() => setForStaff(false)}
      onSaved={() => { setForStaff(false); load(true); }} theme={theme} />
  </>;
}

function TypeSheet({ token, type, onClose, onSaved, theme }) {
  const editing = !!type;
  const [name, setName] = useState(type?.name || "");
  const [code, setCode] = useState(type?.code || "");
  const [color, setColor] = useState(type?.color || "#15966B");
  const [paid, setPaid] = useState(type ? !!type.is_paid : true);
  const [half, setHalf] = useState(type ? !!type.allow_half_day : false);
  const [allowance, setAllowance] = useState(type?.annual_allowance != null ? String(type.annual_allowance) : "");
  const [active, setActive] = useState(type ? !!type.is_active : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true); setError("");
    const body = {
      name: name.trim(), code: code.trim().toUpperCase(), color: color.trim(),
      is_paid: paid, allow_half_day: half,
      annual_allowance: allowance.trim() === "" ? null : Number(allowance),
      ...(editing ? { is_active: active } : {}),
    };
    try {
      if (editing) await apiService.updateLeaveType(token, type.id, body);
      else await apiService.createLeaveType(token, body);
      onSaved();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  const valid = name.trim() && /^[A-Z0-9]{1,3}$/i.test(code.trim()) && /^#[0-9A-Fa-f]{6}$/.test(color.trim());
  return <Sheet visible onClose={onClose} title={editing ? "Edit leave type" : "New leave type"}>
    {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
    <Field label="Name" value={name} onChangeText={setName} placeholder="Casual leave" />
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ flex: 1 }}><Field label="Code (1-3 chars)" value={code} onChangeText={setCode} placeholder="CL" autoCapitalize="characters" /></View>
      <View style={{ flex: 1 }}><Field label="Color (#RRGGBB)" value={color} onChangeText={setColor} placeholder="#15966B" autoCapitalize="none" /></View>
    </View>
    <Field label="Annual allowance (days, blank = unlimited)" value={allowance} onChangeText={setAllowance} placeholder="12" keyboardType="number-pad" />
    <ToggleRow label="Paid leave" value={paid} onValueChange={setPaid} />
    <ToggleRow label="Allow half days" value={half} onValueChange={setHalf} />
    {editing ? <ToggleRow label="Active" value={active} onValueChange={setActive} /> : null}
    <Button theme={theme} title={editing ? "Save changes" : "Create type"} busy={busy} disabled={!valid} onPress={save} />
  </Sheet>;
}

function TypesPanel({ token, canManage }) {
  const theme = useTheme();
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const res = await apiService.getLeaveTypes(token); setTypes(Array.isArray(res) ? res : listOf(res)); }
    catch (e) { setError(e.message || "Could not load leave types."); } finally { setLoading(false); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  return <>
    <ScrollView>
      {canManage ? <View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: 10 }}>
        <Pressable onPress={() => setCreating(true)} style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.primary }}>
          <Plus size={14} color={theme.onPrimary} /><Text style={{ color: theme.onPrimary, fontFamily: fontFamily.semibold, fontSize: 12 }}>New type</Text>
        </Pressable>
      </View> : null}
      {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}
      {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 20 }} /> : types.length ? types.map((t) => <Card key={t.id} theme={theme} style={{ marginBottom: 8, padding: 11, opacity: t.is_active === false ? 0.55 : 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: t.color || theme.primary }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{t.name}</Text>
              <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>
                {t.code} · {t.is_paid ? "Paid" : "Unpaid"}{t.allow_half_day ? " · half day" : ""} · {t.annual_allowance != null ? `${t.annual_allowance} days/yr` : "Unlimited"}
              </Text>
            </View>
          </View>
          {canManage ? <Pressable onPress={() => setEditing(t)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: theme.border }}>
            <Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 11 }}>Edit</Text>
          </Pressable> : null}
        </View>
      </Card>) : <Empty theme={theme} title="No leave types" detail={canManage ? "Create a leave type to start accepting requests." : "Your manager has not set up leave types yet."} />}
    </ScrollView>
    {creating || editing ? <TypeSheet token={token} type={editing} theme={theme}
      onClose={() => { setCreating(false); setEditing(null); }} onSaved={() => { setCreating(false); setEditing(null); load(); }} /> : null}
  </>;
}

export function LeaveScreen() {
  const theme = useTheme();
  const { token, user, role } = useAuth();
  const { can } = usePermissions();
  const params = useLocalSearchParams();

  const staff = isStaffRole(role, user);
  const canViewRequests = can("attendance.leave.view");
  const canApprove = can("attendance.leave.approve");
  const canTypes = can("attendance.leave.types") || canViewRequests || canApprove;

  const tabs = [
    { value: "mine", label: "My leave", show: staff },
    { value: "requests", label: "Requests", show: canViewRequests || canApprove },
    { value: "types", label: "Leave types", show: canTypes },
  ].filter((t) => t.show);

  const [tab, setTab] = useState(() => tabs.some((t) => t.value === params.tab) ? params.tab : (tabs[0]?.value || ""));
  const [staffOptions, setStaffOptions] = useState([]);

  useEffect(() => {
    if (!tabs.some((t) => t.value === tab) && tabs[0]) setTab(tabs[0].value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs.length]);

  useEffect(() => {
    if (canApprove) {
      apiService.getEmployees(token, { per_page: 100 }).then((res) =>
        setStaffOptions(((res?.employees?.data || res?.employees || [])).map((e) => ({ value: String(e.id), label: e.user?.name || `Staff #${e.id}` }))))
        .catch(() => {});
    }
  }, [token, canApprove]);

  if (!tabs.length) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Leave" /><Forbidden detail="You do not have any leave permissions." />
  </SafeAreaView>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["top"]}>
    <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
      <Stack.Screen options={{ title: "Leave" }} />
      <Segments options={tabs} value={tab} onChange={setTab} />
    </View>
    <View style={{ flex: 1, paddingHorizontal: 16 }}>
      {tab === "mine" ? <MyLeavePanel token={token} /> : null}
      {tab === "requests" ? <RequestsPanel token={token} canApprove={canApprove} staffOptions={staffOptions} /> : null}
      {tab === "types" ? <TypesPanel token={token} canManage={can("attendance.leave.types")} /> : null}
    </View>
  </SafeAreaView>;
}
