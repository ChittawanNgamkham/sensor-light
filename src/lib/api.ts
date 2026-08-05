// ตัวช่วยเรียก backend PHP (XAMPP) — ทุกหน้าเรียกผ่านไฟล์นี้ไฟล์เดียว
//
// backend เป็นไฟล์ .php แยกตามฟังก์ชัน เรียกตรงด้วย URL (REST-like ไม่มี router กลาง)
// เช่น  http://192.168.1.42/API/getStatus.php
//
// สำคัญ: มือถือจริงเรียก "localhost" ไม่ถึงเครื่องที่รัน XAMPP
// เราจึงดึง IP ของเครื่อง dev มาจาก Expo (hostUri = "192.168.x.x:8081")
// แล้วต่อ path "/API" (Apache พอร์ต 80) ให้อัตโนมัติ
import Constants from 'expo-constants';

// ถ้า XAMPP อยู่คนละเครื่องกับที่รัน Expo ให้ใส่ IP ของเครื่อง XAMPP ตรงนี้เอง
// ตัวอย่าง: const MANUAL_HOST = '192.168.1.42';
const MANUAL_HOST: string | null = null;

// โฟลเดอร์ที่วางไฟล์ php ใน htdocs (ค่าเริ่มต้น C:\xampp\htdocs\API)
const API_DIR = 'API';

function resolveBaseUrl(): string {
  const host = MANUAL_HOST ?? (Constants.expoConfig?.hostUri ?? '').split(':')[0] ?? '';
  // Apache ใช้พอร์ต 80 (ไม่ต้องใส่พอร์ตใน URL)
  if (host) return `http://${host}/${API_DIR}`;
  // fallback สำหรับรันบนเว็บ/emulator ที่เครื่องเดียวกับ XAMPP
  return `http://localhost/${API_DIR}`;
}

export const API_BASE = resolveBaseUrl();

// เรียกไฟล์ .php ตรง ๆ (เช่น get<'getStatus.php'>)
async function get<T>(file: string, query?: Record<string, string | number | undefined>): Promise<T> {
  const q = new URLSearchParams();
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== '') q.set(k, String(v));
    }
  }
  const qs = q.toString();
  return parse<T>(await fetch(`${API_BASE}/${file}${qs ? `?${qs}` : ''}`), file);
}

async function post<T>(file: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/${file}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parse<T>(res, file);
}

async function parse<T>(res: Response, file: string): Promise<T> {
  const text = await res.text();
  if (!res.ok) throw new Error(`API ${res.status} ${file}: ${text}`);
  const data = text ? JSON.parse(text) : null;
  // PHP ตอบ error เป็น { error: "..." } พร้อม status ไม่ใช่ 2xx อยู่แล้ว แต่กันไว้อีกชั้น
  if (data && typeof data === 'object' && 'error' in data) throw new Error(String((data as any).error));
  return data as T;
}

// ---- ชนิดข้อมูลที่ backend ส่งกลับ (ให้ทุกคนอ้างอิงร่วมกันได้) ----
export type LightState = {
  faceDetected: boolean;
  lightOn: boolean;
  lastDetectedAt: number | null; // epoch ms
  overrideMode: 'auto' | 'on' | 'off';
  confidence: number;
  offDelaySeconds: number;
};

export type LogRow = {
  id: number;
  event: 'ON' | 'OFF';
  triggered_by: string;
  method: string;
  timestamp: string; // "YYYY-MM-DD HH:MM:SS"
};

export type HistorySummary = {
  today: { onCount: number; totalOnSeconds: number };
  perDay: { day: string; onCount: number }[];
};

export type SettingRow = { key: string; value: string };

export type Notification = {
  id: number;
  message: string;
  type: 'face' | 'info' | 'warning' | 'error';
  timestamp: string; // "YYYY-MM-DD HH:MM:SS"
};

// ---- คนที่ 1: Core Detection & Control ----
export const detection = {
  getState: () => get<LightState>('getStatus.php'),
  // ส่งผลตรวจจับใบหน้า (จากกล้องจริง หรือจากปุ่มจำลอง)
  sendFace: (detected: boolean, confidence = 1) =>
    post<LightState>('updateStatus.php', { faceDetected: detected, confidence }),
  // ปุ่ม override: บังคับเปิด/ปิด หรือกลับไปโหมดอัตโนมัติ
  setOverride: (mode: 'auto' | 'on' | 'off') =>
    post<LightState>('updateStatus.php', { overrideMode: mode }),
};

// ---- คนที่ 2: History & Analytics ----
export const history = {
  getLogs: (params?: { date?: string; limit?: number }) =>
    get<LogRow[]>('getLogs.php', { date: params?.date, limit: params?.limit }),
  getSummary: () => get<HistorySummary>('getSummary.php'),
};

// ---- คนที่ 3: Settings ----
export const settings = {
  getAll: () => get<SettingRow[]>('getSettings.php'),
  update: (key: string, value: string) =>
    post<SettingRow>('updateSettings.php', { key, value }),
};

// ---- คนที่ 4: Notification & Camera Status ----
export const notifications = {
  getAll: (limit = 50) => get<Notification[]>('getNotifications.php', { limit }),
  create: (message: string, type: Notification['type'] = 'info') =>
    post<Notification>('ins_notification.php', { message, type }),
};
