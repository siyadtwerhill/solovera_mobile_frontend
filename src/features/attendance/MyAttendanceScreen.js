import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useSegments } from "expo-router";
import { Check, QrCode } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import apiService from "../../services/api";
import { fontFamily, useTheme } from "../../theme";
import { dateTimeText, timeText, minutesText, uuid } from "../common/helpers";
import { Button, Card, ErrorBox, Heading } from "../sales/SalesScreens";
import { Forbidden, Sheet, isForbidden } from "../team/TeamUi";

const qrTokenFrom = (data) => {
  const s = String(data || "").trim();
  if (!s) return "";
  try {
    const url = new URL(s);
    const seg = url.pathname.split("/").filter(Boolean).pop();
    if (seg) return seg;
  } catch { /* raw token */ }
  return s.split("/").filter(Boolean).pop() || s;
};

export function MyAttendanceScreen() {
  const theme = useTheme();
  const segments = useSegments();
  const { token } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();

  const [me, setMe] = useState(null);
  const [shifts, setShifts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(null);

  const [scanner, setScanner] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanError, setScanError] = useState("");
  const [confirm, setConfirm] = useState(null); // { token, info }
  const idemKey = useRef(uuid());
  const scannedRef = useRef(false);

  const load = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setLoading(true);
    setError(""); setForbidden(null);
    try {
      const [meRes, shiftRes, histRes] = await Promise.all([
        apiService.getAttendanceMe(token),
        apiService.getMyShifts(token).catch(() => []),
        apiService.getAttendanceHistory(token, { per_page: 15 }).catch(() => null),
      ]);
      setMe(meRes);
      setShifts(Array.isArray(shiftRes) ? shiftRes : []);
      setHistory(histRes?.data || []);
    } catch (e) {
      if (isForbidden(e)) setForbidden(e.message || "Only staff accounts have attendance.");
      else setError(e.message || "Could not load attendance.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const openScanner = async () => {
    setScanError(""); scannedRef.current = false; idemKey.current = uuid();
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) { setScanError("Camera permission is needed to scan the QR code."); return; }
    }
    setScanner(true);
  };

  const onScanned = async ({ data }) => {
    if (scannedRef.current || scanBusy) return;
    scannedRef.current = true;
    const qrToken = qrTokenFrom(data);
    if (!qrToken) { scannedRef.current = false; return; }
    setScanBusy(true); setScanError("");
    try {
      const info = await apiService.validateAttendanceQr(token, qrToken);
      setScanner(false);
      setConfirm({ qrToken, info });
    } catch (e) {
      scannedRef.current = false;
      setScanError(e.message || "This QR code is not valid.");
    } finally { setScanBusy(false); }
  };

  const record = async () => {
    if (!confirm) return;
    setScanBusy(true); setScanError("");
    try {
      await apiService.recordAttendanceQr(token, {
        token: confirm.qrToken,
        idempotency_key: idemKey.current,
        expected_action: confirm.info.proposed_action || undefined,
      });
      setConfirm(null);
      await load(true);
    } catch (e) {
      setScanError(e.message || "Could not record attendance.");
    } finally { setScanBusy(false); }
  };

  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={theme.primary} size="large" /></SafeAreaView>;
  if (forbidden) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}><View style={{ padding: 16 }}><Heading theme={theme} title="My attendance" /><Forbidden detail={forbidden} onRetry={load} /></View></SafeAreaView>;

  const summary = me?.summary || {};
  const working = me?.status === "working";
  const today = me?.today || [];
  const open = me?.open_session;
  const sessions = open && !today.some((s) => s.id === open.id) ? [open, ...today] : today;
  const records = sessions.flatMap((s) => [
    { key: `in-${s.id}`, label: "Clock In", time: timeText(s.check_in_at) },
    ...(s.check_out_at ? [{ key: `out-${s.id}`, label: "Clock Out", time: timeText(s.check_out_at) }] : []),
  ]);
  const card = { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 16 };
  const text = (size, family = fontFamily.medium, color = theme.text) => ({ fontSize: size, fontFamily: family, color });

  const list = (title, items) => items.length > 0 && <View style={{ gap: 8 }}>
    <Text style={text(15, fontFamily.bold)}>{title}</Text>
    {items.map((i) => <View key={i.key} style={[card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 13 }]}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: theme.primary, alignItems: "center", justifyContent: "center" }}><Check size={17} color={theme.onPrimary} /></View>
      <View style={{ flex: 1 }}>
        <Text style={text(13, fontFamily.semibold)}>{i.label}</Text>
        <Text style={text(12, fontFamily.regular, theme.muted)}>{i.time}</Text>
      </View>
      {!!i.end && <Text style={text(12, fontFamily.semibold, theme.textSoft)}>{i.end}</Text>}
    </View>)}
  </View>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }} edges={["top"]}>
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.primary} />} contentContainerStyle={{ padding: 20, gap: 16 }}>
      {segments.includes("(tabs)") && <Text style={[text(18, fontFamily.extraBold), { textAlign: "center" }]}>Attendance</Text>}
      {error ? <ErrorBox theme={theme} text={error} retry={() => load()} /> : null}
      {me?.needs_review && <Text style={text(13, fontFamily.semibold, theme.coral)}>Your previous shift is still open. A manager needs to review it before you can clock in again.</Text>}

      <View style={[card, { alignItems: "center", padding: 20, gap: 16 }]}>
        <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 99, backgroundColor: theme.soft }}>
          <Text style={text(12, fontFamily.semibold, theme.primaryDark)}>Today • {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</Text>
        </View>
        <QrCode size={130} color={theme.text} strokeWidth={1.3} />
        <Text style={text(12)}>Scan the branch QR to clock {working ? "out" : "in"}</Text>
        {!!scanError && !scanner && <Text style={text(12, fontFamily.medium, theme.coral)}>{scanError}</Text>}
        <View style={{ alignSelf: "stretch" }}>
          <Button theme={theme} title={working ? "Clock Out" : "Clock In"} icon={QrCode} busy={scanBusy} disabled={!!me?.needs_review} onPress={openScanner} />
        </View>
        <Text style={text(12, fontFamily.regular, theme.muted)}>Worked today: {minutesText(summary.total_work_minutes)}</Text>
      </View>

      {list("Today's Record", records)}
      {list("Upcoming Shifts", shifts.slice(0, 8).map((s) => ({ key: s.id, label: s.name, time: s.shift_date, end: `${timeText(s.start_at)} – ${timeText(s.end_at)}` })))}
      {list("History", history.map((s) => ({ key: s.id, label: s.business_date, time: `${timeText(s.check_in_at)} → ${s.check_out_at ? timeText(s.check_out_at) : "not clocked out"}`, end: minutesText(s.minutes) })))}
    </ScrollView>

    {/* QR scanner */}
    <Modal visible={scanner} animationType="slide" onRequestClose={() => setScanner(false)}>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={onScanned} />
        <View style={{ position: "absolute", top: 50, left: 0, right: 0, alignItems: "center" }}>
          <Text style={{ color: "#fff", fontFamily: fontFamily.bold, fontSize: 16 }}>Scan the branch QR code</Text>
          {scanError ? <Text style={{ color: "#ff8a80", fontFamily: fontFamily.medium, fontSize: 12, marginTop: 6, textAlign: "center", paddingHorizontal: 30 }}>{scanError}</Text> : null}
        </View>
        <View style={{ position: "absolute", bottom: 40, left: 0, right: 0, alignItems: "center", gap: 10 }}>
          {scanBusy ? <ActivityIndicator color="#fff" /> : null}
          <Pressable onPress={() => setScanner(false)} style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: "rgba(255,255,255,.18)" }}>
            <Text style={{ color: "#fff", fontFamily: fontFamily.semibold, fontSize: 13 }}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>

    {/* Confirm clock action */}
    <Sheet visible={!!confirm} title={confirm?.info?.proposed_action === "clock_out" ? "Clock out?" : "Clock in?"} onClose={() => setConfirm(null)}>
      {confirm ? <>
        <Card theme={theme} style={{ marginBottom: 12 }}>
          <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 16 }}>{confirm.info.branch?.name}</Text>
          <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 12, marginTop: 3 }}>Server time {dateTimeText(confirm.info.server_time)}</Text>
        </Card>
        {confirm.info.blocked_reason ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 13, marginBottom: 10 }}>{confirm.info.blocked_reason}</Text> : null}
        {scanError ? <Text style={{ color: theme.coral, fontFamily: fontFamily.medium, fontSize: 12, marginBottom: 10 }}>{scanError}</Text> : null}
        <Button theme={theme} title={confirm.info.proposed_action === "clock_out" ? "Clock out" : "Clock in"} busy={scanBusy}
          disabled={!confirm.info.proposed_action || !!confirm.info.blocked_reason} onPress={record} />
      </> : null}
    </Sheet>
  </SafeAreaView>;
}
