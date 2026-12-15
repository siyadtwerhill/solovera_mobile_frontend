import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams } from "expo-router";
import QRCode from "react-native-qrcode-svg";
import { Plus, Trash2 } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { ymd, addDays, isYmd, isHm, timeText, dateTimeText, minutesText, listOf, uuid } from "../common/helpers";
import Segments from "../common/Segments";
import { Button, Card, Empty, ErrorBox, Heading } from "../sales/SalesScreens";
import { ChipRow, Field, Forbidden, MultiChips, Pill, SearchBox, Sheet, ToggleRow, handleActionError, isForbidden } from "../team/TeamUi";

const WEEKDAYS = [
  { value: "1", label: "Mon" }, { value: "2", label: "Tue" }, { value: "3", label: "Wed" },
  { value: "4", label: "Thu" }, { value: "5", label: "Fri" }, { value: "6", label: "Sat" }, { value: "7", label: "Sun" },
];
const FLAG_LABELS = { on_leave: "On leave", absent: "Absent", late: "Late", early_leave: "Early leave" };
const nowHM = () => { const d = new Date(); const p = (n) => String(n).padStart(2, "0"); return `${p(d.getHours())}:${p(d.getMinutes())}`; };
const staffName = (row) => row?.name || row?.staff?.user?.name || "Staff";

function DateNav({ theme, date, onChange }) {
  const btn = { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field };
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 }}>
    <Pressable onPress={() => onChange(addDays(date, -1))} style={btn}><Text style={{ color: theme.text, fontFamily: fontFamily.bold }}>‹</Text></Pressable>
    <Pressable onPress={() => onChange(ymd(new Date()))} style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{isYmd(date) ? date : date}</Text>
      <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 10 }}>Today</Text>
    </Pressable>
    <Pressable onPress={() => onChange(addDays(date, 1))} style={btn}><Text style={{ color: theme.text, fontFamily: fontFamily.bold }}>›</Text></Pressable>
  </View>;
}

function DailyPanel({ token, canManual, canCorrect, branches }) {
  const theme = useTheme();
  const [date, setDate] = useState(ymd(new Date()));
  const [branchId, setBranchId] = useState("");
  const [search, setSearch] = useState("");
  const [dash, setDash] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [manual, setManual] = useState(false);

  const load = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    const params = { date, ...(branchId ? { branch_id: branchId } : {}) };
    try {
      const [d, r] = await Promise.all([
        apiService.getAttendanceDashboard(token, params),
        apiService.getAttendanceDaily(token, { ...params, search: search.trim() }),
      ]);
      setDash(d); setRows(r?.data || []);
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to view attendance.");
      else setError(e.message || "Could not load attendance.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, date, branchId, search]);

  useEffect(() => { load(); }, [load]);

  if (loading && !dash) return <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />;
  if (forbidden) return <Forbidden detail={forbidden} onRetry={load} />;

  return <>
    <DateNav theme={theme} date={date} onChange={setDate} />
    {branches.length > 1 ? <ChipRow label="Branch" options={[{ value: "", label: "All branches" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} value={branchId} onChange={setBranchId} /> : null}
    <SearchBox value={search} onChangeText={setSearch} placeholder="Search staff" />
    {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}

    {dash ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
      {[["Present", dash.present], ["Not in", dash.not_clocked_in], ["On leave", dash.on_leave], ["Open", dash.open_sessions], ["Needs attention", dash.needs_attention]].map(([label, v]) =>
        <View key={label} style={{ minWidth: "30%", flexGrow: 1, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.field, padding: 9 }}>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.semibold, fontSize: 10, textTransform: "uppercase" }}>{label}</Text>
          <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: 17 }}>{v ?? 0}</Text>
        </View>)}
    </View> : null}

    <View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: 8 }}>
      {canManual ? <Pressable onPress={() => setManual(true)} style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: theme.primary }}>
        <Plus size={14} color={theme.onPrimary} /><Text style={{ color: theme.onPrimary, fontFamily: fontFamily.semibold, fontSize: 12 }}>Manual entry</Text>
      </Pressable> : null}
    </View>

    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />}>
      {rows.length ? rows.map((row) => <Card key={row.staff_id} theme={theme} style={{ marginBottom: 8, padding: 11 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{row.name}</Text>
            <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 1 }}>
              {row.scheduled ? "Scheduled" : "No shift"}{row.total_work_minutes ? ` · ${minutesText(row.total_work_minutes)}` : ""}
            </Text>
          </View>
          {(row.flags || []).map((f) => <Pill key={f} text={FLAG_LABELS[f] || f} tone={f === "on_leave" ? "violet" : f === "absent" || f === "late" || f === "early_leave" ? "danger" : "muted"} />)}
        </View>
        {(row.sessions || []).length ? <View style={{ marginTop: 8 }}>
          {row.sessions.map((s) => <Pressable key={s.id} onPress={() => setSessionId(s.id)} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderTopWidth: 1, borderTopColor: theme.border }}>
            <Text style={{ color: theme.text, fontFamily: fontFamily.medium, fontSize: 13 }}>{timeText(s.check_in_at)} → {s.check_out_at ? timeText(s.check_out_at) : "open"}</Text>
            <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11 }}>{s.status}</Text>
          </Pressable>)}
        </View> : <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 8 }}>No sessions</Text>}
        {(row.shifts || []).length ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 4 }}>
          Shift: {row.shifts.map((s) => `${s.name} ${timeText(s.start_at)}–${timeText(s.end_at)}`).join(", ")}
        </Text> : null}
      </Card>) : <Empty theme={theme} title="No staff found" detail="Try a different date, branch, or search." />}
    </ScrollView>

    <SessionSheet token={token} sessionId={sessionId} canCorrect={canCorrect} onClose={() => setSessionId(null)} onChanged={load} theme={theme} />
    <ManualSheet token={token} visible={manual} rows={rows} defaultDate={date} onClose={() => setManual(false)} onSaved={() => { setManual(false); load(); }} theme={theme} />
  </>;
}

function SessionSheet({ token, sessionId, canCorrect, onClose, onChanged, theme }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [correcting, setCorrecting] = useState(null); // event
  const [corrTime, setCorrTime] = useState("");
  const [corrReason, setCorrReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!sessionId) { setData(null); return; }
    setError("");
    try { setData(await apiService.getAttendanceSession(token, sessionId)); }
    catch (e) { setError(e.message || "Could not load session."); }
  }, [token, sessionId]);
  useEffect(() => { load(); }, [load]);

  const openCorrect = (event) => {
    const d = new Date(event.occurred_at);
    const p = (n) => String(n).padStart(2, "0");
    setCorrTime(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`);
    setCorrReason(""); setCorrecting(event);
  };

  const saveCorrect = async () => {
    if (!correcting) return;
    setBusy(true); setError("");
    try {
      await apiService.correctAttendanceEvent(token, correcting.id, { occurred_at: corrTime, reason: corrReason.trim() });
      setCorrecting(null); await load(); onChanged?.();
    } catch (e) { handleActionError(e, setError); } finally { setBusy(false); }
  };

  return <>
    <Sheet visible={!!sessionId} title="Session detail" onClose={onClose}>
      {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
      {!data ? <ActivityIndicator color={theme.primary} /> : <>
        <Card theme={theme} style={{ marginBottom: 10 }}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 14 }}>{data.business_date}</Text>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>
            {timeText(data.check_in_at)} → {data.check_out_at ? timeText(data.check_out_at) : "open"} · {minutesText(data.minutes)} · {data.status}
          </Text>
        </Card>
        {(data.events || []).map((ev) => <Card key={ev.id} theme={theme} style={{ marginBottom: 8, padding: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{ev.event_type?.replace(/_/g, " ")}</Text>
              <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>{dateTimeText(ev.occurred_at)}{ev.recorder?.name ? ` · ${ev.recorder.name}` : ""}</Text>
            </View>
            {canCorrect ? <Pressable onPress={() => openCorrect(ev)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: theme.border }}>
              <Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 11 }}>Correct</Text>
            </Pressable> : null}
          </View>
        </Card>)}
      </>}
    </Sheet>
    <Sheet visible={!!correcting} title="Correct event time" onClose={() => setCorrecting(null)}>
      <Field label="Date and time (YYYY-MM-DD HH:mm, shop time)" value={corrTime} onChangeText={setCorrTime} placeholder="2026-01-31 09:00" />
      <Field label="Reason" value={corrReason} onChangeText={setCorrReason} placeholder="Why is this being corrected?" multiline />
      <Button theme={theme} title="Save correction" busy={busy} disabled={!corrTime || corrReason.trim().length < 3} onPress={saveCorrect} />
    </Sheet>
  </>;
}

function ManualSheet({ token, visible, rows, defaultDate, onClose, onSaved, theme }) {
  const [staffId, setStaffId] = useState("");
  const [action, setAction] = useState("clock_in");
  const [when, setWhen] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { if (visible) { setStaffId(""); setAction("clock_in"); setWhen(`${defaultDate} ${nowHM()}`); setReason(""); setError(""); } }, [visible, defaultDate]);

  const save = async () => {
    setBusy(true); setError("");
    try {
      await apiService.createManualAttendance(token, { staff_id: Number(staffId), action, occurred_at: when, reason: reason.trim(), idempotency_key: uuid() });
      onSaved();
    } catch (e) { handleActionError(e, setError); } finally { setBusy(false); }
  };

  const staffOptions = rows.map((r) => ({ value: String(r.staff_id), label: r.name }));
  return <Sheet visible={visible} title="Manual attendance entry" onClose={onClose}>
    {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
    <ChipRow label="Staff" options={staffOptions} value={staffId} onChange={setStaffId} />
    <ChipRow label="Action" options={[{ value: "clock_in", label: "Clock in" }, { value: "clock_out", label: "Clock out" }]} value={action} onChange={setAction} />
    <Field label="Date and time (YYYY-MM-DD HH:mm, shop time)" value={when} onChangeText={setWhen} placeholder="2026-01-31 09:00" />
    <Field label="Reason" value={reason} onChangeText={setReason} placeholder="Why is this being entered manually?" multiline />
    <Button theme={theme} title="Save entry" busy={busy} disabled={!staffId || !when || reason.trim().length < 3} onPress={save} />
  </Sheet>;
}

function QrPanel({ token, canManage, canDisplay, canRevoke }) {
  const theme = useTheme();
  const [settings, setSettings] = useState(null);
  const [branches, setBranches] = useState([]);
  const [display, setDisplay] = useState(null); // {branch, data}
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(""); setForbidden(null);
    try {
      const jobs = [apiService.getQrBranches(token).catch(() => [])];
      if (canManage) jobs.push(apiService.getQrSettings(token).catch((e) => { if (isForbidden(e)) throw e; return null; }), apiService.getQrActivity(token).then((r) => r?.data || []).catch(() => []));
      const [br, ...rest] = await Promise.all(jobs);
      setBranches(Array.isArray(br) ? br : listOf(br));
      if (canManage) { setSettings(rest[0]); setActivity(rest[1] || []); }
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to manage QR attendance.");
      else setError(e.message || "Could not load QR settings.");
    }
  }, [token, canManage]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (key, value) => {
    setBusy(true); setError("");
    try { setSettings(await apiService.updateQrSettings(token, { [key]: value })); }
    catch (e) { handleActionError(e, setError); } finally { setBusy(false); }
  };

  const showQr = async (branch) => {
    setError("");
    try { setDisplay({ branch, data: await apiService.getQrDisplay(token, branch.id) }); }
    catch (e) { handleActionError(e, setError); }
  };

  const revoke = (branch) => Alert.alert("Revoke QR?", `The current QR for ${branch.name} stops working immediately.`, [
    { text: "Cancel", style: "cancel" },
    { text: "Revoke", style: "destructive", onPress: async () => {
      try { const data = await apiService.revokeQr(token, branch.id); setDisplay((d) => d?.branch?.id === branch.id ? { ...d, data } : d); load(); }
      catch (e) { handleActionError(e, setError); }
    } },
  ]);

  if (forbidden) return <Forbidden detail={forbidden} onRetry={load} />;

  return <ScrollView>
    {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}
    {canManage && settings ? <Card theme={theme} style={{ marginBottom: 12 }}>
      <Text style={{ color: theme.textSoft, fontFamily: fontFamily.bold, fontSize: 13, marginBottom: 4 }}>QR attendance</Text>
      <ToggleRow label="QR attendance enabled" hint="Staff clock in by scanning the branch QR code." value={!!settings.enabled} onValueChange={(v) => toggle("enabled", v)} />
      <ToggleRow label="Branch head QR" hint="Allow branch heads to use QR clock in/out." value={!!settings.branch_head_qr_enabled} onValueChange={(v) => toggle("branch_head_qr_enabled", v)} />
    </Card> : null}

    <Text style={{ color: theme.textSoft, fontFamily: fontFamily.bold, fontSize: 13, marginBottom: 8 }}>Branches</Text>
    {branches.length ? branches.map((b) => <Card key={b.id} theme={theme} style={{ marginBottom: 8, padding: 11 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ flex: 1, color: theme.text, fontFamily: fontFamily.semibold, fontSize: 14 }}>{b.name}</Text>
        {canDisplay ? <Pressable onPress={() => showQr(b)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, backgroundColor: theme.primary }}>
          <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.semibold, fontSize: 12 }}>Show QR</Text>
        </Pressable> : null}
      </View>
    </Card>) : <Empty theme={theme} title="No branches" detail="Create a branch first." />}

    {canManage && activity.length ? <>
      <Text style={{ color: theme.textSoft, fontFamily: fontFamily.bold, fontSize: 13, marginTop: 14, marginBottom: 8 }}>Recent QR activity</Text>
      {activity.slice(0, 15).map((c) => <Card key={c.id} theme={theme} style={{ marginBottom: 8, padding: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ flex: 1, color: theme.text, fontFamily: fontFamily.medium, fontSize: 13 }}>{c.branch?.name || `Branch #${c.branch_id}`}</Text>
          <Pill text={c.revoked_at ? "Revoked" : "Active"} tone={c.revoked_at ? "danger" : "primary"} />
        </View>
        <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 3 }}>
          {c.business_date} · rev {c.revision} · until {timeText(c.valid_until)}
        </Text>
      </Card>)}
    </> : null}

    <Sheet visible={!!display} title={display?.branch?.name || "QR code"} onClose={() => setDisplay(null)}>
      {display?.data ? <View style={{ alignItems: "center" }}>
        <View style={{ padding: 14, backgroundColor: "#fff", borderRadius: 16 }}>
          <QRCode value={display.data.url} size={220} />
        </View>
        <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 10, textAlign: "center" }}>
          {display.data.branch?.name} · {display.data.date} · valid until {dateTimeText(display.data.valid_until)}
        </Text>
        <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 10, marginTop: 4, textAlign: "center" }}>Staff scan this with the Solvera app or a camera app.</Text>
        {canRevoke ? <View style={{ marginTop: 14, alignSelf: "stretch" }}>
          <Button theme={theme} title="Revoke this QR" danger busy={busy} onPress={() => revoke(display.branch)} />
        </View> : null}
      </View> : <ActivityIndicator color={theme.primary} />}
    </Sheet>
  </ScrollView>;
}

function ShiftTemplateSheet({ token, template, branches, onClose, onSaved, theme }) {
  const editing = !!template;
  const [name, setName] = useState(template?.name || "");
  const [start, setStart] = useState(String(template?.start_time || "").slice(0, 5));
  const [end, setEnd] = useState(String(template?.end_time || "").slice(0, 5));
  const [grace, setGrace] = useState(String(template?.grace_minutes ?? 10));
  const [branchId, setBranchId] = useState(template?.branch_id ? String(template.branch_id) : "");
  const [active, setActive] = useState(template ? !!template.is_active : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true); setError("");
    const body = { name: name.trim(), start_time: start, end_time: end, grace_minutes: Number(grace) || 0, ...(branchId ? { branch_id: Number(branchId) } : {}) };
    try {
      if (editing) await apiService.updateShiftTemplate(token, template.id, { ...body, is_active: active });
      else await apiService.createShiftTemplate(token, body);
      onSaved();
    } catch (e) { handleActionError(e, setError); } finally { setBusy(false); }
  };

  const valid = name.trim() && isHm(start) && isHm(end) && start !== end;
  return <Sheet visible onClose={onClose} title={editing ? "Edit shift template" : "New shift template"}>
    {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
    <Field label="Name" value={name} onChangeText={setName} placeholder="Morning shift" />
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ flex: 1 }}><Field label="Start (HH:MM)" value={start} onChangeText={setStart} placeholder="09:00" /></View>
      <View style={{ flex: 1 }}><Field label="End (HH:MM)" value={end} onChangeText={setEnd} placeholder="17:00" /></View>
    </View>
    <Field label="Grace minutes" value={grace} onChangeText={setGrace} placeholder="10" keyboardType="number-pad" />
    {!editing && branches.length ? <ChipRow label="Branch (optional)" options={[{ value: "", label: "All branches" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} value={branchId} onChange={setBranchId} /> : null}
    {editing ? <ToggleRow label="Active" value={active} onValueChange={setActive} /> : null}
    <Button theme={theme} title={editing ? "Save changes" : "Create template"} busy={busy} disabled={!valid} onPress={save} />
  </Sheet>;
}

function AssignSheet({ token, visible, templates, staffOptions, onClose, onSaved, theme }) {
  const [templateId, setTemplateId] = useState("");
  const [staffIds, setStaffIds] = useState([]);
  const [from, setFrom] = useState(ymd(new Date()));
  const [to, setTo] = useState(ymd(new Date()));
  const [weekdays, setWeekdays] = useState(WEEKDAYS.map((w) => w.value));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => { if (visible) { setTemplateId(""); setStaffIds([]); setFrom(ymd(new Date())); setTo(ymd(new Date())); setWeekdays(WEEKDAYS.map((w) => w.value)); setError(""); setResult(null); } }, [visible]);

  const toggleStaff = (v) => setStaffIds((cur) => cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
  const toggleDay = (v) => setWeekdays((cur) => cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);

  const save = async () => {
    setBusy(true); setError(""); setResult(null);
    try {
      const res = await apiService.assignShifts(token, {
        template_id: Number(templateId), staff_ids: staffIds.map(Number), from, to,
        weekdays: weekdays.map(Number),
      });
      setResult(res);
    } catch (e) { handleActionError(e, setError); } finally { setBusy(false); }
  };

  return <Sheet visible={visible} title="Assign shifts" onClose={onClose}>
    {error ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 8 }}>{error}</Text> : null}
    {result ? <Card theme={theme} style={{ marginBottom: 10 }}>
      <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{result.created} shift day(s) created</Text>
      {(result.skipped || []).length ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 4 }}>{result.skipped.length} skipped (leave, past, or overlap)</Text> : null}
    </Card> : null}
    <ChipRow label="Template" options={templates.filter((t) => t.is_active !== false).map((t) => ({ value: String(t.id), label: `${t.name} ${String(t.start_time).slice(0, 5)}–${String(t.end_time).slice(0, 5)}` }))} value={templateId} onChange={setTemplateId} />
    <Field label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} placeholder="2026-01-01" />
    <Field label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} placeholder="2026-01-31" />
    <MultiChips label="Days of week" options={WEEKDAYS} selected={weekdays} onToggle={toggleDay} />
    <Text style={{ color: theme.textSoft, fontFamily: fontFamily.semibold, fontSize: 12, marginBottom: 6 }}>Staff ({staffIds.length} selected)</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 12 }}>
      {staffOptions.map((o) => {
        const on = staffIds.includes(o.value);
        return <Pressable key={o.value} onPress={() => toggleStaff(o.value)} style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: on ? theme.primary : theme.border, backgroundColor: on ? theme.soft : theme.field, marginRight: 6, marginBottom: 6 }}>
          <Text style={{ color: on ? theme.primaryDark : theme.text, fontFamily: fontFamily.medium, fontSize: 12 }}>{o.label}</Text>
        </Pressable>;
      })}
    </View>
    <Button theme={theme} title={result ? "Assign more" : "Assign"} busy={busy} disabled={!templateId || !staffIds.length || !isYmd(from) || !isYmd(to)} onPress={save} />
  </Sheet>;
}

function ShiftsPanel({ token, canManage, staffOptions, branches }) {
  const theme = useTheme();
  const [templates, setTemplates] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [from, setFrom] = useState(ymd(new Date()));
  const [to, setTo] = useState(addDays(ymd(new Date()), 14));
  const [branchId, setBranchId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    if (!isYmd(from) || !isYmd(to)) return;
    setLoading(true); setError(""); setForbidden(null);
    try {
      const params = { from, to, ...(branchId ? { branch_id: branchId } : {}) };
      const [t, a] = await Promise.all([
        apiService.getShiftTemplates(token).catch(() => []),
        apiService.getShiftAssignments(token, params).catch((e) => { if (isForbidden(e)) throw e; return []; }),
      ]);
      setTemplates(Array.isArray(t) ? t : listOf(t));
      setAssignments(Array.isArray(a) ? a : listOf(a));
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "You do not have permission to view shifts.");
      else setError(e.message || "Could not load shifts.");
    } finally { loaded.current = true; setLoading(false); }
  }, [token, from, to, branchId]);
  useEffect(() => { load(); }, [load]);

  const remove = (a) => Alert.alert("Remove shift?", `${staffName(a)} · ${a.shift_date} ${a.name}`, [
    { text: "Cancel", style: "cancel" },
    { text: "Remove", style: "destructive", onPress: async () => {
      try { await apiService.deleteShiftAssignment(token, a.id); load(); }
      catch (e) { handleActionError(e, setError); }
    } },
  ]);

  if (loading && !loaded.current) return <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />;
  if (forbidden) return <Forbidden detail={forbidden} onRetry={load} />;

  return <ScrollView>
    {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}
    <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginBottom: 10 }}>
      {canManage ? <>
        <Pressable onPress={() => setAssigning(true)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: theme.border }}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>Assign</Text>
        </Pressable>
        <Pressable onPress={() => setCreating(true)} style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.primary }}>
          <Plus size={14} color={theme.onPrimary} /><Text style={{ color: theme.onPrimary, fontFamily: fontFamily.semibold, fontSize: 12 }}>Template</Text>
        </Pressable>
      </> : null}
    </View>

    <Text style={{ color: theme.textSoft, fontFamily: fontFamily.bold, fontSize: 13, marginBottom: 8 }}>Templates</Text>
    {templates.length ? templates.map((t) => <Card key={t.id} theme={theme} style={{ marginBottom: 8, padding: 11 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 14 }}>{t.name}</Text>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>{timeText(t.start_time)} – {timeText(t.end_time)} · grace {t.grace_minutes}m{t.branch_id ? " · branch" : ""}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pill text={t.is_active === false ? "Inactive" : "Active"} tone={t.is_active === false ? "muted" : "primary"} />
          {canManage ? <Pressable onPress={() => setEditing(t)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: theme.border }}>
            <Text style={{ color: theme.primaryDark, fontFamily: fontFamily.semibold, fontSize: 11 }}>Edit</Text>
          </Pressable> : null}
        </View>
      </View>
    </Card>) : <Empty theme={theme} title="No shift templates" detail={canManage ? "Create a template, then assign it to staff." : "Your manager has not created shift templates yet."} />}

    <Text style={{ color: theme.textSoft, fontFamily: fontFamily.bold, fontSize: 13, marginTop: 16, marginBottom: 8 }}>Assignments</Text>
    <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
      <View style={{ flex: 1 }}><Field label="From" value={from} onChangeText={setFrom} placeholder="YYYY-MM-DD" /></View>
      <View style={{ flex: 1 }}><Field label="To" value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" /></View>
    </View>
    {branches.length > 1 ? <ChipRow options={[{ value: "", label: "All branches" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} value={branchId} onChange={setBranchId} /> : null}
    {assignments.length ? assignments.map((a) => <Card key={a.id} theme={theme} style={{ marginBottom: 8, padding: 11 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 14 }}>{staffName(a)}</Text>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>{a.shift_date} · {a.name} · {timeText(a.start_at)} – {timeText(a.end_at)}</Text>
        </View>
        {canManage ? <Pressable onPress={() => remove(a)} accessibilityLabel="Remove shift" style={{ padding: 8 }}><Trash2 size={16} color={theme.coral} /></Pressable> : null}
      </View>
    </Card>) : <Empty theme={theme} title="No assignments" detail="Assign a template to staff for a date range." />}

    {creating || editing ? <ShiftTemplateSheet token={token} template={editing} branches={branches} theme={theme}
      onClose={() => { setCreating(false); setEditing(null); }} onSaved={() => { setCreating(false); setEditing(null); load(); }} /> : null}
    <AssignSheet token={token} visible={assigning} templates={templates} staffOptions={staffOptions} theme={theme}
      onClose={() => setAssigning(false)} onSaved={() => { setAssigning(false); load(); }} />
  </ScrollView>;
}

const AUDIT_TYPES = [
  { value: "", label: "All" }, { value: "attendance", label: "Attendance" }, { value: "leave", label: "Leave" },
  { value: "leave_type", label: "Leave types" }, { value: "qr", label: "QR" },
];

function AuditPanel({ token }) {
  const theme = useTheme();
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await apiService.getAttendanceAudit(token, { type, q: search.trim(), per_page: 50 });
      setRows(res?.data || []);
    } catch (e) { setError(e.message || "Could not load audit log."); } finally { setLoading(false); }
  }, [token, type, search]);
  useEffect(() => { load(); }, [load]);

  return <ScrollView>
    <ChipRow options={AUDIT_TYPES} value={type} onChange={setType} />
    <SearchBox value={search} onChangeText={setSearch} placeholder="Search summaries, people, reasons" />
    {error ? <ErrorBox theme={theme} text={error} retry={load} /> : null}
    {loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 20 }} /> : rows.length ? rows.map((r) => <Card key={r.id} theme={theme} style={{ marginBottom: 8, padding: 11 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ flex: 1, color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>{r.summary}</Text>
        <Pill text={String(r.action || "").replace(/[._]/g, " ")} tone="muted" />
      </View>
      <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 4 }}>
        {dateTimeText(r.created_at)}{r.actor_name ? ` · ${r.actor_name}` : ""}{r.staff_name ? ` · ${r.staff_name}` : ""}
      </Text>
      {r.reason ? <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, marginTop: 2 }}>Reason: {r.reason}</Text> : null}
    </Card>) : <Empty theme={theme} title="No audit entries" detail="Attendance, leave, and QR changes will appear here." />}
  </ScrollView>;
}

export function AttendanceManagerScreen() {
  const theme = useTheme();
  const { token } = useAuth();
  const { can } = usePermissions();
  const params = useLocalSearchParams();

  const canTeam = can("attendance.team.view") || can("attendance.view");
  const canManual = can("attendance.manual.create");
  const canCorrect = can("attendance.correct");
  const canQrManage = can("attendance.qr.manage");
  const canQrDisplay = can("attendance.qr.display");
  const canQrRevoke = can("attendance.qr.revoke");
  const canShiftView = can("attendance.shift.view");
  const canShiftManage = can("attendance.shift.manage");
  const canAudit = can("attendance.audit.view");

  const tabs = [
    { value: "daily", label: "Daily", show: canTeam || canManual || canCorrect },
    { value: "qr", label: "QR codes", show: canQrManage || canQrDisplay || canQrRevoke },
    { value: "shifts", label: "Shifts", show: canShiftView || canShiftManage },
    { value: "audit", label: "Audit log", show: canAudit },
  ].filter((t) => t.show);

  const [tab, setTab] = useState(() => tabs.some((t) => t.value === params.tab) ? params.tab : (tabs[0]?.value || ""));
  const [branches, setBranches] = useState([]);
  const [staffOptions, setStaffOptions] = useState([]);

  useEffect(() => {
    if (!tabs.some((t) => t.value === tab) && tabs[0]) setTab(tabs[0].value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs.length]);

  useEffect(() => {
    apiService.getBranches(token)
      .then((res) => setBranches(res?.data || res?.branches?.data || res?.branches || listOf(res)))
      .catch(() => {});
    const fromDaily = apiService.getAttendanceDaily(token, {})
      .then((res) => (res?.data || []).map((r) => ({ value: String(r.staff_id), label: r.name })))
      .catch(() => null);
    fromDaily.then((opts) => {
      if (opts) { setStaffOptions(opts); return; }
      return apiService.getEmployees(token, { per_page: 100 })
        .then((res) => setStaffOptions(((res?.employees?.data || res?.employees || [])).map((e) => ({ value: String(e.id), label: e.user?.name || `Staff #${e.id}` }))))
        .catch(() => {});
    });
  }, [token]);

  if (!tabs.length) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, padding: 16 }}>
    <Heading theme={theme} title="Team attendance" /><Forbidden detail="You do not have any attendance permissions." />
  </SafeAreaView>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["top"]}>
    <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
      <Stack.Screen options={{ title: "Team Attendance" }} />
      <Segments options={tabs} value={tab} onChange={setTab} />
    </View>
    <View style={{ flex: 1, paddingHorizontal: 16 }}>
      {tab === "daily" ? <DailyPanel token={token} canManual={canManual} canCorrect={canCorrect} branches={branches} /> : null}
      {tab === "qr" ? <QrPanel token={token} canManage={canQrManage} canDisplay={canQrDisplay} canRevoke={canQrRevoke} /> : null}
      {tab === "shifts" ? <ShiftsPanel token={token} canManage={canShiftManage} staffOptions={staffOptions} branches={branches} /> : null}
      {tab === "audit" ? <AuditPanel token={token} /> : null}
    </View>
  </SafeAreaView>;
}
