import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { history, type HistorySummary, type LogRow } from '../lib/api';
import { colors, radius, spacing } from '../lib/theme';

// ======================================================================
// คนที่ 2 — History & Analytics
// ดึง log ทุก event ON/OFF + สรุปสถิติ (ใช้ SQL query/filter/aggregate ที่ backend)
// ======================================================================
function fmtDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h) return `${h} ชม. ${m} นาที`;
  if (m) return `${m} นาที ${s} วิ`;
  return `${s} วิ`;
}

export default function HistoryScreen() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [summary, setSummary] = useState<HistorySummary | null>(null);
  const [todayOnly, setTodayOnly] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const date = todayOnly ? new Date().toISOString().slice(0, 10) : undefined;
      const [l, s] = await Promise.all([history.getLogs({ date, limit: 100 }), history.getSummary()]);
      setLogs(l);
      setSummary(s);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, [todayOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const maxCount = Math.max(1, ...(summary?.perDay.map((d) => d.onCount) ?? [1]));

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.text} />}
    >
      {/* การ์ดสรุปวันนี้ */}
      <View style={styles.statRow}>
        <View style={styles.stat}>
          <Text style={styles.statNum}>{summary?.today.onCount ?? '–'}</Text>
          <Text style={styles.statLabel}>ครั้งที่เปิดไฟวันนี้</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statNum}>{summary ? fmtDuration(summary.today.totalOnSeconds) : '–'}</Text>
          <Text style={styles.statLabel}>รวมเวลาไฟติดวันนี้</Text>
        </View>
      </View>

      {/* กราฟแท่งย้อนหลัง 7 วัน */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>จำนวนครั้งที่เปิดไฟ (7 วันล่าสุด)</Text>
        {summary && summary.perDay.length > 0 ? (
          <View style={styles.chart}>
            {summary.perDay.map((d) => (
              <View key={d.day} style={styles.bar}>
                <Text style={styles.barVal}>{d.onCount}</Text>
                <View style={[styles.barFill, { height: 20 + (d.onCount / maxCount) * 110 }]} />
                <Text style={styles.barDay}>{d.day.slice(5)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.empty}>ยังไม่มีข้อมูล — ลองเปิด/ปิดไฟจากหน้า “ตรวจจับ”</Text>
        )}
      </View>

      {/* ตัวกรอง + รายการ log */}
      <View style={styles.filterRow}>
        <Text style={styles.cardTitle}>ประวัติเหตุการณ์</Text>
        <Pressable onPress={() => setTodayOnly((v) => !v)} style={styles.filterBtn}>
          <Text style={styles.filterText}>{todayOnly ? 'วันนี้' : 'ทั้งหมด'}</Text>
        </Pressable>
      </View>

      {err ? <Text style={styles.err}>⚠️ {err}</Text> : null}

      <View style={styles.card}>
        {logs.length === 0 ? (
          <Text style={styles.empty}>ยังไม่มีเหตุการณ์</Text>
        ) : (
          logs.map((row) => (
            <View key={row.id} style={styles.logRow}>
              <View style={[styles.dot, { backgroundColor: row.event === 'ON' ? colors.on : colors.off }]} />
              <Text style={styles.logEvent}>{row.event === 'ON' ? 'เปิดไฟ' : 'ปิดไฟ'}</Text>
              <Text style={styles.logBy}>({row.triggered_by})</Text>
              <Text style={styles.logTime}>{row.timestamp.slice(5)}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.md },
  statRow: { flexDirection: 'row', gap: spacing.md },
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: spacing.xs,
  },
  statNum: { color: colors.primary, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  statLabel: { color: colors.textDim, fontSize: 12, textAlign: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', height: 170, gap: spacing.xs },
  bar: { alignItems: 'center', gap: 4, flex: 1 },
  barVal: { color: colors.textDim, fontSize: 11 },
  barFill: { width: 22, backgroundColor: colors.primary, borderRadius: 5 },
  barDay: { color: colors.textDim, fontSize: 10 },
  empty: { color: colors.textDim, fontSize: 13, paddingVertical: spacing.sm },
  filterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  filterBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterText: { color: colors.text, fontWeight: '700', fontSize: 13 },
  err: { color: colors.danger, fontSize: 12 },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  logEvent: { color: colors.text, fontWeight: '700', width: 56 },
  logBy: { color: colors.textDim, fontSize: 12, flex: 1 },
  logTime: { color: colors.textDim, fontSize: 12 },
});
