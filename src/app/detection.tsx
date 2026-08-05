import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { detection, type LightState } from '../lib/api';
import { colors, radius, spacing } from '../lib/theme';

// ======================================================================
// คนที่ 1 — Core Detection & Control
// เปิด/แสดงสถานะกล้อง + ตรวจจับใบหน้า + คุมไฟ + ปุ่ม override
//
// ตอนนี้ใช้ "จำลอง" การพบใบหน้า (ทำงานใน Expo Go ได้เลย ตามที่อาจารย์อนุญาต)
// เมื่อจะต่อกล้องจริง: ติดตั้ง react-native-vision-camera + vision-camera-face-detector
// (ต้องทำ development build ใช้ Expo Go ไม่ได้) แล้วแทนที่ส่วน "SIMULATION" ด้านล่าง
// ด้วยการเรียก detection.sendFace(isFaceDetected, confidence) จาก frame processor
// ======================================================================
export default function DetectionScreen() {
  const [state, setState] = useState<LightState | null>(null);
  const [autoSim, setAutoSim] = useState(false);
  const autoSimRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      setState(await detection.getState());
    } catch {
      /* เงียบไว้ เดี๋ยว poll รอบหน้าลองใหม่ */
    }
  }, []);

  // poll สถานะไฟทุก 1 วิ ให้เห็นการเปลี่ยนแบบเรียลไทม์
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, [refresh]);

  // โหมดสุ่มอัตโนมัติ (สำหรับเดโม): สุ่มพบ/ไม่พบใบหน้าทุก 3 วิ
  useEffect(() => {
    autoSimRef.current = autoSim;
    if (!autoSim) return;
    const id = setInterval(() => {
      if (!autoSimRef.current) return;
      const detected = Math.random() > 0.4;
      detection.sendFace(detected, detected ? 0.8 + Math.random() * 0.2 : 0).then(setState).catch(() => {});
    }, 3000);
    return () => clearInterval(id);
  }, [autoSim]);

  const sendFace = (detected: boolean) =>
    detection.sendFace(detected, detected ? 0.95 : 0).then(setState).catch(() => {});

  const setOverride = (mode: 'auto' | 'on' | 'off') =>
    detection.setOverride(mode).then(setState).catch(() => {});

  const lightOn = state?.lightOn ?? false;
  const mode = state?.overrideMode ?? 'auto';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* ===== SIMULATION: กรอบพรีวิวกล้อง (จำลอง) ===== */}
      <View style={styles.preview}>
        <View style={[styles.faceBox, { borderColor: state?.faceDetected ? colors.good : colors.border }]}>
          <Text style={styles.previewEmoji}>{state?.faceDetected ? '🙂' : '👤'}</Text>
        </View>
        <Text style={styles.previewLabel}>
          {state?.faceDetected ? 'พบใบหน้าในเฟรม' : 'ไม่พบใบหน้า'}
          {state ? `  ·  ความมั่นใจ ${(state.confidence * 100).toFixed(0)}%` : ''}
        </Text>
        <Text style={styles.previewHint}>(พรีวิวจำลอง — ต่อกล้องจริงด้วย vision-camera ภายหลัง)</Text>
      </View>

      {/* ===== สถานะไฟ ===== */}
      <View style={[styles.lightCard, { backgroundColor: lightOn ? colors.on : colors.cardAlt }]}>
        <Text style={styles.lightEmoji}>{lightOn ? '💡' : '🌑'}</Text>
        <Text style={[styles.lightText, { color: lightOn ? '#3a2f00' : colors.textDim }]}>
          {lightOn ? 'ไฟติด' : 'ไฟดับ'}
        </Text>
        <Text style={[styles.lightSub, { color: lightOn ? '#5a4a00' : colors.textDim }]}>
          โหมด: {mode === 'auto' ? 'อัตโนมัติ' : mode === 'on' ? 'บังคับเปิด' : 'บังคับปิด'}
          {state ? `  ·  หน่วงปิด ${state.offDelaySeconds}s` : ''}
        </Text>
      </View>

      {/* ===== ตัวควบคุมจำลองการตรวจจับ ===== */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>จำลองการตรวจจับใบหน้า</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>พบใบหน้าตอนนี้</Text>
          <Switch
            value={state?.faceDetected ?? false}
            onValueChange={sendFace}
            disabled={autoSim}
            trackColor={{ true: colors.good, false: colors.off }}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>สุ่มอัตโนมัติ (เดโม)</Text>
          <Switch
            value={autoSim}
            onValueChange={setAutoSim}
            trackColor={{ true: colors.primary, false: colors.off }}
          />
        </View>
      </View>

      {/* ===== ปุ่ม override ===== */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Override (สั่งงานด้วยมือ)</Text>
        <View style={styles.segment}>
          {(['auto', 'on', 'off'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setOverride(m)}
              style={[styles.segBtn, mode === m && styles.segBtnActive]}
            >
              <Text style={[styles.segText, mode === m && styles.segTextActive]}>
                {m === 'auto' ? 'อัตโนมัติ' : m === 'on' ? 'บังคับเปิด' : 'บังคับปิด'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.note}>
          “อัตโนมัติ” = ไฟตามการพบใบหน้า · “บังคับเปิด/ปิด” = ล็อกไฟไว้ ไม่สนใจกล้อง
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.md },
  preview: {
    backgroundColor: '#000',
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  faceBox: {
    width: 120,
    height: 120,
    borderRadius: radius.md,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewEmoji: { fontSize: 64 },
  previewLabel: { color: colors.text, fontWeight: '700' },
  previewHint: { color: colors.textDim, fontSize: 11 },
  lightCard: { borderRadius: radius.md, padding: spacing.lg, alignItems: 'center', gap: 2 },
  lightEmoji: { fontSize: 44 },
  lightText: { fontSize: 22, fontWeight: '900' },
  lightSub: { fontSize: 13 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowLabel: { color: colors.textDim, fontSize: 15 },
  segment: { flexDirection: 'row', gap: spacing.sm },
  segBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  segBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segText: { color: colors.textDim, fontWeight: '700' },
  segTextActive: { color: '#0a0d18' },
  note: { color: colors.textDim, fontSize: 12 },
});
