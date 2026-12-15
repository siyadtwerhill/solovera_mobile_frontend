import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Download } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import apiService from '../../services/api';
import { formatValue, labelFor, presetRange, rangeError, titleKeyFor } from './reportFormat';

const C = { navy: '#10243B', emerald: '#15966B', deep: '#08734F', slate: '#64748B', bg: '#F5F7F8', white: '#FFFFFF', line: '#E2E8F0', error: '#B93C30' };
const PRESETS = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['lastMonth', 'Last month']];

function Chips({ items, selected, onSelect }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      {items.map(([value, label]) => {
        const active = value === selected;
        return (
          <Pressable key={String(value)} onPress={() => onSelect(value)} accessibilityRole="button" accessibilityState={{ selected: active }} style={[s.chip, active && s.chipOn]}>
            <Text style={[s.chipText, active && s.chipTextOn]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function ReportRow({ row, family }) {
  const titleKey = titleKeyFor(row);
  const keys = Object.keys(row).filter((k) => k !== titleKey && k !== 'id' && !k.endsWith('_id'));
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>{formatValue(row[titleKey], titleKey, family)}</Text>
      {keys.map((key) => (
        <View key={key} style={s.line}>
          <Text style={s.lineLabel}>{labelFor(key)}</Text>
          <Text style={s.lineValue}>{formatValue(row[key], key, family)}</Text>
        </View>
      ))}
    </View>
  );
}

export default function ReportsScreen({ token }) {
  const { family: familyParam } = useLocalSearchParams();
  const [catalog, setCatalog] = useState([]);
  const [branches, setBranches] = useState([]);
  const [familyKey, setFamilyKey] = useState('');
  const [slug, setSlug] = useState('');
  const [branchId, setBranchId] = useState('');
  const [preset, setPreset] = useState('month');
  const [range, setRange] = useState(() => presetRange('month'));
  const [draft, setDraft] = useState(range);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const family = catalog.find((f) => f.key === familyKey);
  const report = family?.reports.find((r) => r.slug === slug);
  const params = { ...range, ...(branchId ? { branch_id: branchId } : {}) };

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiService.getReportCatalog(token);
      const families = (res.families ?? []).filter((f) => f.reports?.length);
      setCatalog(families);
      setBranches(res.branches ?? []);
      setFamilyKey(families[0]?.key ?? '');
      setSlug(families[0]?.reports[0].slug ?? '');
      if (!families.length) setLoading(false);
    } catch (e) {
      setError(e.message || 'Could not load report access.');
      setLoading(false);
    }
  }, [token]);

  const loadReport = useCallback(async () => {
    if (!slug) return;
    const id = ++requestId.current; // ignore slower, older responses
    setLoading(true);
    setError('');
    try {
      const res = await apiService.getReport(token, slug, { ...range, ...(branchId ? { branch_id: branchId } : {}) });
      if (id === requestId.current) setData(res);
    } catch (e) {
      if (id === requestId.current) {
        setData(null);
        setError(e.message || 'Could not load this report.');
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [token, slug, range, branchId]);

  useEffect(() => { loadCatalog(); }, [loadCatalog]);
  useEffect(() => { loadReport(); }, [loadReport]);

  // Deep links like /(app)/reports?family=sales preselect that family.
  useEffect(() => {
    if (!familyParam || !catalog.length) return;
    const target = catalog.find((f) => f.key === familyParam);
    if (target) {
      setFamilyKey(target.key);
      setSlug(target.reports[0]?.slug ?? '');
    }
  }, [familyParam, catalog]);

  function selectFamily(key) {
    setFamilyKey(key);
    setSlug(catalog.find((f) => f.key === key)?.reports[0]?.slug ?? '');
  }

  function selectPreset(key) {
    const next = presetRange(key);
    setPreset(key);
    setDraft(next);
    setRange(next);
  }

  function applyDates() {
    const problem = rangeError(draft.from, draft.to);
    if (problem) return setError(problem);
    setPreset('');
    setRange({ ...draft });
  }

  async function exportCsv() {
    setExporting(true);
    setError('');
    try {
      const uri = `${FileSystem.cacheDirectory}${slug}-${range.from}-to-${range.to}.csv`;
      const res = await FileSystem.downloadAsync(apiService.getReportExportUrl(slug, params), uri, {
        headers: { Accept: 'text/csv', Authorization: `Bearer ${token}` },
      });
      if (res.status !== 200) throw new Error('Could not export this report.');
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
      await Sharing.shareAsync(res.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
    } catch (e) {
      setError(e.message || 'Could not export this report.');
    } finally {
      setExporting(false);
    }
  }

  // Hide rows that belong to a previously selected report.
  const current = data?.report?.slug === slug ? data : null;
  const rows = current?.rows ?? [];

  const header = (
    <View style={s.header}>
      <Chips items={catalog.map((f) => [f.key, f.label])} selected={familyKey} onSelect={selectFamily} />
      <Chips items={(family?.reports ?? []).map((r) => [r.slug, r.label])} selected={slug} onSelect={setSlug} />
      <Chips items={PRESETS} selected={preset} onSelect={selectPreset} />
      <View style={s.dates}>
        {['from', 'to'].map((field) => (
          <TextInput key={field} style={s.input} value={draft[field]} placeholder="YYYY-MM-DD" maxLength={10} keyboardType="numbers-and-punctuation" accessibilityLabel={`${field} date`} onChangeText={(text) => setDraft((d) => ({ ...d, [field]: text }))} />
        ))}
        <Pressable onPress={applyDates} style={s.apply} accessibilityRole="button"><Text style={s.applyText}>Apply</Text></Pressable>
      </View>
      {branches.length > 1 && <Chips items={[['', 'All branches'], ...branches.map((b) => [b.id, b.name])]} selected={branchId} onSelect={setBranchId} />}

      {!!error && (
        <Pressable onPress={catalog.length ? loadReport : loadCatalog}>
          <Text style={s.error}>{error} Tap to retry.</Text>
        </Pressable>
      )}
      {!!current?.note && <Text style={s.note}>{current.note}</Text>}

      <View style={s.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{report?.label ?? 'Reports'}</Text>
          <Text style={s.meta}>{range.from} to {range.to}, {rows.length} rows</Text>
        </View>
        <Pressable onPress={exportCsv} disabled={!rows.length || exporting} style={[s.export, (!rows.length || exporting) && { opacity: 0.45 }]} accessibilityRole="button" accessibilityLabel="Export CSV">
          {exporting ? <ActivityIndicator size="small" color={C.white} /> : <Download size={16} color={C.white} />}
          <Text style={s.applyText}>CSV</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.content}
      data={rows}
      keyExtractor={(row, index) => String(row.id ?? `${slug}-${index}`)}
      renderItem={({ item }) => <ReportRow row={item} family={familyKey} />}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={false} onRefresh={catalog.length ? loadReport : loadCatalog} />}
      ListEmptyComponent={loading ? <ActivityIndicator color={C.emerald} style={s.empty} /> : error ? null : (
        <Text style={[s.meta, s.empty]}>{catalog.length ? 'No results. Try a wider date range or another report.' : 'No reports are available for your account.'}</Text>
      )}
    />
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, paddingBottom: 40 },
  header: { gap: 10, marginBottom: 12 },
  chips: { gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: C.white, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.navy, borderColor: C.navy },
  chipText: { color: C.navy, fontSize: 13 },
  chipTextOn: { color: C.white, fontWeight: '600' },
  dates: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9, color: C.navy },
  apply: { backgroundColor: C.emerald, borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center' },
  applyText: { color: C.white, fontWeight: '600' },
  error: { color: C.error, backgroundColor: '#FDF0EE', padding: 12, borderRadius: 10 },
  note: { color: C.navy, backgroundColor: '#FFF6DC', padding: 12, borderRadius: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  title: { color: C.navy, fontSize: 20, fontWeight: '700' },
  meta: { color: C.slate, fontSize: 12 },
  export: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.deep, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  card: { backgroundColor: C.white, borderRadius: 12, padding: 14, marginBottom: 10, gap: 6 },
  cardTitle: { color: C.navy, fontSize: 15, fontWeight: '700', marginBottom: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  lineLabel: { flex: 1, color: C.slate, fontSize: 12 },
  lineValue: { flex: 1, color: C.navy, fontSize: 13, textAlign: 'right' },
  empty: { textAlign: 'center', marginTop: 32 },
});
