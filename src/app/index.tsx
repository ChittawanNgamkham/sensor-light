import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { detection, type LightState, API_BASE } from '../lib/api';
import { colors, radius, spacing } from '../lib/theme';

// หน้า index = ศูนย์รวม navigation (งานกลาง ไม่นับเป็นของใคร)
// โชว์สถานะไฟสด ๆ + ปุ่มเข้าแต่ละหน้าของทั้ง 4 คน
const MEMBERS = [
  { href: '/detection', no: '1', title: 'ตรวจจับ & ควบคุมไฟ', desc: 'กล้อง + สถานะไฟ + override', color: colors.primary },
  { href: '/history', no: '2', title: 'ประวัติ & สถิติ', desc: 'log การใช้งาน + กราฟสรุป', color: colors.good },
  { href: '/settings', no: '3', title: 'ตั้งค่า', desc: 'delay ปิดไฟ + ความมั่นใจ', color: colors.warn },
  { href: '/notifications', no: '4', title: 'แจ้งเตือน & กล้อง', desc: 'แจ้งเตือน + สถานะกล้อง', color: colors.danger },
] as const;

export default function Home() {
  const [state, setState] = useState<LightState | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const s = await detection.getState();
        if (alive) {
          setState(s);
          setErr(null);
        }
      } catch (e) {
        if (alive) setErr((e as Error).message);
      }
    };
    tick();
    const id = setInterval(tick, 1500);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const lightOn = state?.lightOn ?? false;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* หลอดไฟจำลอง แสดงสถานะรวมของระบบ */}
      <View style={[styles.bulb, { backgroundColor: lightOn ? colors.on : colors.off }]}>
        <Text style={styles.bulbEmoji}>{lightOn ? '💡' : '🌑'}</Text>
        <Text style={[styles.bulbText, { color: lightOn ? '#3a2f00' : colors.textDim }]}>
          {lightOn ? 'ไฟติด' : 'ไฟดับ'}
        </Text>
      </View>

      <Text style={styles.subtle}>
        {state
          ? `ใบหน้า: ${state.faceDetected ? 'พบ' : 'ไม่พบ'} · โหมด: ${state.overrideMode}`
          : err
            ? '⚠️ เชื่อมต่อ backend ไม่ได้'
            : 'กำลังเชื่อมต่อ…'}
      </Text>
      {err ? <Text style={styles.errHint}>เช็คว่า backend รันอยู่ที่ {API_BASE}</Text> : null}

      <View style={styles.grid}>
        {MEMBERS.map((m) => (
          <Link key={m.href} href={m.href} asChild>
            <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
              <View style={[styles.badge, { backgroundColor: m.color }]}>
                <Text style={styles.badgeText}>{m.no}</Text>
              </View>
              <Text style={styles.cardTitle}>{m.title}</Text>
              <Text style={styles.cardDesc}>{m.desc}</Text>
            </Pressable>
          </Link>
        ))}
      </View>

      <Text style={styles.footer}>โปรเจกต์ Smart Device · ระบบไฟอัตโนมัติจากการตรวจจับใบหน้า</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, alignItems: 'center' },
  bulb: {
    width: 150,
    height: 150,
    borderRadius: 75,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  bulbEmoji: { fontSize: 52 },
  bulbText: { fontSize: 18, fontWeight: '800', marginTop: spacing.xs },
  subtle: { color: colors.textDim, fontSize: 14 },
  errHint: { color: colors.danger, fontSize: 12 },
  grid: { width: '100%', gap: spacing.md, marginTop: spacing.sm },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  cardPressed: { backgroundColor: colors.cardAlt },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#0a0d18', fontWeight: '900', fontSize: 15 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  cardDesc: { color: colors.textDim, fontSize: 13 },
  footer: { color: colors.textDim, fontSize: 12, textAlign: 'center', marginTop: spacing.md },
});
