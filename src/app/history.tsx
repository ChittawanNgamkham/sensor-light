import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { history, type HistorySummary, type LogRow } from '../lib/api';
import { colors, radius, spacing } from '../lib/theme';

// ======================================================================
// คนที่ 2 — History & Analytics
// ดึง log ทุก event ON/OFF + สรุปสถิติ (ใช้ SQL query/filter/aggregate ที่ backend)
//
// เส้นทางของข้อมูลทั้งหมด:
//   ตาราง logs (MySQL)
//     → getLogs.php / getSummary.php  (รัน SQL อยู่ที่ XAMPP)
//       → src/lib/api.ts              (ตัวกลางเรียก fetch)
//         → หน้านี้                    (เอามาแสดงผล)
//
// กราฟแท่งใช้ library "react-native-gifted-charts"
// เหตุผลที่ใช้ library แทนการวาดเอง:
//   - ไม่ต้องคำนวณความสูงแท่งเป็นพิกเซลเอง
//   - ได้แกน Y + เส้น grid ที่อ่านค่าได้จริง (ของที่วาดเองไม่มีแกน)
//   - แท่งเริ่มจาก 0 เสมอ สัดส่วนความสูงจึงตรงกับค่าจริง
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

  // ────────────────────────────────────────────────────────────────────
  // เตรียมข้อมูลป้อนให้กราฟแท่ง
  //
  // ข้อมูลต้นทาง: getSummary.php รัน SQL นี้แล้วส่งกลับมาเป็น summary.perDay
  //     SELECT DATE(timestamp) AS day, COUNT(*) AS onCount
  //     FROM logs
  //     WHERE event = 'ON'
  //       AND timestamp >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
  //     GROUP BY DATE(timestamp)
  //     ORDER BY day ASC
  //
  // หน้าตาข้อมูลที่ได้: [{ day: "2026-08-13", onCount: 4 }, ...]
  //
  // *** ข้อสังเกตสำคัญ ***
  // GROUP BY จะคืนเฉพาะ "วันที่มีการเปิดไฟ" เท่านั้น
  // วันไหนไม่มีใครเปิดไฟเลย จะไม่มีแท่งของวันนั้น (ไม่ใช่แท่งสูง 0)
  // กราฟจึงอาจมีน้อยกว่า 7 แท่งได้
  //
  // งานของเราเหลือแค่เปลี่ยนชื่อ key ให้ตรงกับที่ BarChart ต้องการ:
  //     value      → ค่าของแท่ง (library เอาไปคำนวณความสูง + แกน Y ให้เอง)
  //     label      → ข้อความใต้แท่ง
  //     frontColor → สีแท่ง
  //
  // ?? คือ nullish coalescing — ถ้า summary ยังเป็น null (ยังโหลดไม่เสร็จ)
  // ให้ใช้ array ว่างแทน จะได้ไม่ error ตอน .map()
  // ────────────────────────────────────────────────────────────────────
  const barData = (summary?.perDay ?? []).map((d) => ({
    value: d.onCount,
    label: d.day.slice(5), // "2026-08-13" → "08-13" (ตัดปีออก ให้ป้ายใต้แท่งสั้นลง)
    frontColor: colors.primary,
  }));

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
        {barData.length > 0 ? (
          <BarChart
            data={barData}
            /* ---------- ขนาดและระยะห่าง (หน่วยเป็น px) ---------- */
            barWidth={22} /* ความกว้างของแต่ละแท่ง */
            spacing={14} /* ช่องว่างระหว่างแท่ง */
            initialSpacing={10} /* ระยะจากแกน Y ถึงแท่งแรก */
            roundedTop /* ทำหัวแท่งให้มน */
            /* ---------- แกน Y (library คำนวณให้เองทั้งหมด) ----------
             * noOfSections = จำนวนขั้นบนแกน Y
             * library จะหาค่าสูงสุดในข้อมูล แล้วปัดขึ้นเป็นเลขกลม ๆ
             * จากนั้นแบ่งเป็น 4 ขั้นเท่า ๆ กัน พร้อมวาดเส้น grid ให้
             * → เราไม่ต้องเขียนสูตรแปลงค่าเป็นความสูงพิกเซลเองเลย       */
            noOfSections={4}
            /* ---------- ตัวเลขบนหัวแท่ง ---------- */
            showValuesAsTopLabel /* โชว์ค่าตัวเลขลอยอยู่เหนือแท่ง */
            topLabelTextStyle={{ color: colors.textDim, fontSize: 11 }}
            /* ---------- ปรับสีให้เข้ากับธีมมืดของแอป ----------
             * ถ้าไม่ตั้งค่าพวกนี้ ตัวหนังสือจะเป็นสีดำ มองไม่เห็นบนพื้นเข้ม */
            isAnimated /* แท่งค่อย ๆ ยืดขึ้นตอนเปิดหน้า */
            yAxisTextStyle={{ color: colors.textDim, fontSize: 11 }} /* ตัวเลขแกน Y */
            xAxisLabelTextStyle={{ color: colors.textDim, fontSize: 10 }} /* ป้ายวันที่ใต้แท่ง */
            yAxisColor={colors.border} /* เส้นแกนตั้ง */
            xAxisColor={colors.border} /* เส้นแกนนอน */
            rulesColor={colors.border} /* เส้น grid แนวนอน */
          />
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
  /* หมายเหตุ: ไม่มี style ของกราฟแล้ว เพราะ BarChart จัดการหน้าตาให้เองทั้งหมด
   * (เวอร์ชันเดิมที่วาดแท่งเองต้องมี chart / bar / barFill / barVal / barDay) */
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
