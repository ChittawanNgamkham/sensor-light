import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { settings, type SettingRow } from '../lib/api';
import { colors, radius, spacing } from '../lib/theme';

// ======================================================================
// คนที่ 3 — Settings
// ตาราง key-value: delay ก่อนไฟดับ + confidence threshold ของการตรวจจับ
// core logic (คนที่ 1) ดึงค่านี้ไปใช้แทนการ hardcode
// ======================================================================
export default function SettingsScreen() {
  const [map, setMap] = useState<Record<string, string>>({});
  const [delay, setDelay] = useState('60');
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const rows = await settings.getAll();
    const m: Record<string, string> = {};
    rows.forEach((r: SettingRow) => (m[r.key] = r.value));
    setMap(m);
    setDelay(m.offDelaySeconds ?? '60');
  };

  useEffect(() => {
    load().catch((e) => setMsg((e as Error).message));
  }, []);

  const save = async (key: string, value: string) => {
    try {
      await settings.update(key, value);
      setMsg(`บันทึก ${key} = ${value} แล้ว`);
      await load();
    } catch (e) {
      setMsg('❌ ' + (e as Error).message);
    }
  };

  const confidence = Number(map.confidenceThreshold ?? '0.5');

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* delay ก่อนไฟดับ */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>เวลาหน่วงก่อนปิดไฟ</Text>
        <Text style={styles.desc}>
          เมื่อไม่พบใบหน้าต่อเนื่องครบเวลานี้ ไฟจะดับ (วินาที) — ค่าเริ่มต้น 60
        </Text>
        <View style={styles.inputRow}>
          <TextInput
            value={delay}
            onChangeText={setDelay}
            keyboardType="number-pad"
            style={styles.input}
            placeholder="60"
            placeholderTextColor={colors.textDim}
          />
          <Pressable style={styles.saveBtn} onPress={() => save('offDelaySeconds', String(Number(delay) || 0))}>
            <Text style={styles.saveText}>บันทึก</Text>
          </Pressable>
        </View>
        <View style={styles.chips}>
          {[10, 30, 60, 120, 300].map((v) => (
            <Pressable key={v} style={styles.chip} onPress={() => { setDelay(String(v)); save('offDelaySeconds', String(v)); }}>
              <Text style={styles.chipText}>{v}s</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* confidence threshold */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>ความมั่นใจขั้นต่ำในการตรวจจับ</Text>
        <Text style={styles.desc}>
          ยิ่งสูง ยิ่งต้องมั่นใจว่าเป็นใบหน้าจริงถึงจะนับ (0–1) — ปัจจุบัน {confidence.toFixed(2)}
        </Text>
        <View style={styles.chips}>
          {[0.3, 0.5, 0.7, 0.9].map((v) => (
            <Pressable
              key={v}
              style={[styles.chip, Math.abs(confidence - v) < 0.001 && styles.chipActive]}
              onPress={() => save('confidenceThreshold', String(v))}
            >
              <Text style={[styles.chipText, Math.abs(confidence - v) < 0.001 && styles.chipTextActive]}>
                {v.toFixed(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {msg ? <Text style={styles.msg}>{msg}</Text> : null}

      <Text style={styles.raw}>ค่าปัจจุบันในฐานข้อมูล: {JSON.stringify(map)}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.md },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  desc: { color: colors.textDim, fontSize: 13 },
  inputRow: { flexDirection: 'row', gap: spacing.sm },
  input: {
    flex: 1,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  saveText: { color: '#0a0d18', fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '700' },
  chipTextActive: { color: '#0a0d18' },
  msg: { color: colors.good, fontSize: 13 },
  raw: { color: colors.textDim, fontSize: 11 },
});
