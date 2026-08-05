import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { detection, notifications, type LightState, type Notification } from '../lib/api';
import { colors, radius, spacing } from '../lib/theme';

// ======================================================================
// คนที่ 4 — Notification & Camera Status
// แสดงการแจ้งเตือน + สถานะกล้อง + เตือนเมื่อ "ไม่พบใบหน้านานผิดปกติ"
// ======================================================================
const NO_FACE_WARN_SECONDS = 120; // ไม่พบใบหน้านานเกินนี้ = ผิดปกติ

const TYPE_STYLE: Record<Notification['type'], { icon: string; color: string }> = {
  face: { icon: '🙂', color: colors.good },
  info: { icon: 'ℹ️', color: colors.primary },
  warning: { icon: '⚠️', color: colors.warn },
  error: { icon: '⛔', color: colors.danger },
};

export default function NotificationsScreen() {
  const [items, setItems] = useState<Notification[]>([]);
  const [state, setState] = useState<LightState | null>(null);
  const [cameraOk, setCameraOk] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const warnedRef = useRef(false); // กันสร้างแจ้งเตือน "ไม่พบหน้านาน" ซ้ำ

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [n, s] = await Promise.all([notifications.getAll(50), detection.getState()]);
      setItems(n);
      setState(s);
    } catch {
      /* ปล่อยผ่าน */
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, [load]);

  // คำนวณว่าไม่พบใบหน้ามานานเท่าไร
  const noFaceSeconds =
    state && !state.faceDetected && state.lastDetectedAt
      ? Math.floor((Date.now() - state.lastDetectedAt) / 1000)
      : 0;
  const abnormal = noFaceSeconds >= NO_FACE_WARN_SECONDS;

  // เมื่อผิดปกติครั้งแรก → ยิงแจ้งเตือนขึ้นระบบ 1 ครั้ง
  useEffect(() => {
    if (abnormal && !warnedRef.current) {
      warnedRef.current = true;
      notifications
        .create(`ไม่พบใบหน้านานผิดปกติ (${noFaceSeconds}s)`, 'warning')
        .then(load)
        .catch(() => {});
    }
    if (!abnormal) warnedRef.current = false;
  }, [abnormal, noFaceSeconds, load]);

  const toggleCamera = async () => {
    const next = !cameraOk;
    setCameraOk(next);
    if (!next) {
      await notifications.create('กล้องมีปัญหา (จำลอง) — ตรวจสอบการเชื่อมต่อ', 'error').catch(() => {});
      load();
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.text} />}
    >
      {/* สถานะกล้อง (จำลอง) */}
      <View style={[styles.camCard, { borderColor: cameraOk ? colors.good : colors.danger }]}>
        <View>
          <Text style={styles.camTitle}>สถานะกล้อง</Text>
          <Text style={[styles.camState, { color: cameraOk ? colors.good : colors.danger }]}>
            {cameraOk ? '● พร้อมใช้งาน · ~30 FPS' : '● ขัดข้อง (Error)'}
          </Text>
        </View>
        <Pressable style={styles.camBtn} onPress={toggleCamera}>
          <Text style={styles.camBtnText}>{cameraOk ? 'จำลอง Error' : 'รีเซ็ต'}</Text>
        </Pressable>
      </View>

      {/* แบนเนอร์เตือนไม่พบใบหน้านาน */}
      {abnormal ? (
        <View style={styles.warnBanner}>
          <Text style={styles.warnText}>⚠️ ไม่พบใบหน้ามานาน {noFaceSeconds} วินาที</Text>
        </View>
      ) : null}

      {/* ปุ่มทดสอบ */}
      <Pressable
        style={styles.testBtn}
        onPress={() => notifications.create('ทดสอบการแจ้งเตือน', 'info').then(load).catch(() => {})}
      >
        <Text style={styles.testText}>+ สร้างแจ้งเตือนทดสอบ</Text>
      </Pressable>

      {/* รายการแจ้งเตือน */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>การแจ้งเตือนล่าสุด</Text>
        {items.length === 0 ? (
          <Text style={styles.empty}>ยังไม่มีการแจ้งเตือน</Text>
        ) : (
          items.map((n) => {
            const st = TYPE_STYLE[n.type] ?? TYPE_STYLE.info;
            return (
              <View key={n.id} style={styles.notiRow}>
                <Text style={styles.notiIcon}>{st.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.notiMsg}>{n.message}</Text>
                  <Text style={styles.notiTime}>{n.timestamp.slice(5)}</Text>
                </View>
                <View style={[styles.tag, { backgroundColor: st.color }]} />
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.md },
  camCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  camTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  camState: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  camBtn: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  camBtnText: { color: colors.text, fontWeight: '700', fontSize: 13 },
  warnBanner: { backgroundColor: colors.warn, borderRadius: radius.sm, padding: spacing.md },
  warnText: { color: '#3a2f00', fontWeight: '800' },
  testBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    padding: spacing.md,
    alignItems: 'center',
  },
  testText: { color: '#0a0d18', fontWeight: '800' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  empty: { color: colors.textDim, fontSize: 13 },
  notiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  notiIcon: { fontSize: 20 },
  notiMsg: { color: colors.text, fontSize: 14, fontWeight: '600' },
  notiTime: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  tag: { width: 6, height: 34, borderRadius: 3 },
});
