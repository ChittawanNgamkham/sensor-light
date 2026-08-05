import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../lib/theme';

// _layout.tsx = โค้ดเริ่มต้นแอป (แทน App.tsx เดิม) — ตั้งค่า navigator กลาง
// หมายเหตุ: หน้านี้ + index เป็น "งานกลาง" ไม่นับเป็นผลงานของใครคนใดคนหนึ่ง
export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Smart Light' }} />
        <Stack.Screen name="detection" options={{ title: '1 · ตรวจจับ & ควบคุมไฟ' }} />
        <Stack.Screen name="history" options={{ title: '2 · ประวัติ & สถิติ' }} />
        <Stack.Screen name="settings" options={{ title: '3 · ตั้งค่า' }} />
        <Stack.Screen name="notifications" options={{ title: '4 · แจ้งเตือน & กล้อง' }} />
      </Stack>
    </>
  );
}
