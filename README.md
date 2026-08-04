# Sensor Light — ระบบไฟอัตโนมัติจากการตรวจจับใบหน้า

โปรเจกต์กลุ่มวิชา Smart Device: ไฟติดเมื่อกล้องพบใบหน้าคน และดับเมื่อไม่พบต่อเนื่องครบเวลาที่ตั้งไว้
แบ่งงาน 4 คน แต่ละคนมีทั้ง **frontend (หน้าจอ)** + **backend (ไฟล์ PHP)** + **ตาราง MySQL** ของตัวเอง

```
sensor-light/
├─ src/
│  ├─ app/                 ← หน้าจอ (Expo Router)
│  │  ├─ _layout.tsx       · navigator กลาง (งานกลาง)
│  │  ├─ index.tsx         · หน้าแรก/เมนู (งานกลาง)
│  │  ├─ detection.tsx     · คนที่ 1 — ตรวจจับ & คุมไฟ
│  │  ├─ history.tsx       · คนที่ 2 — ประวัติ & สถิติ
│  │  ├─ settings.tsx      · คนที่ 3 — ตั้งค่า
│  │  └─ notifications.tsx · คนที่ 4 — แจ้งเตือน & กล้อง
│  └─ lib/
│     ├─ api.ts            · จุดเดียวที่เรียก backend (แก้ IP ที่นี่)
│     └─ theme.ts          · สี/สไตล์กลาง
└─ API/                    ← backend PHP + MySQL (เอาไปวางใน C:\xampp\htdocs\API\)
   ├─ schema.sql           · โครงสร้างฐานข้อมูล (import ผ่าน phpMyAdmin)
   ├─ db.php, core_light.php· ไฟล์กลาง (เชื่อม DB + logic ไฟของคนที่ 1)
   └─ getStatus.php ...     · endpoint แยกตามคน (ดู API/README.md)
```

## 1) รัน Backend (XAMPP)

1. เปิด **XAMPP Control Panel** → Start **Apache** + **MySQL**
2. เอาโฟลเดอร์ `API/` ไปวางที่ `C:\xampp\htdocs\API\`
3. เปิด `http://localhost/phpmyadmin` → **Import** → เลือก `API/schema.sql` → **Go**
4. ทดสอบ: เปิด `http://localhost/API/getStatus.php` ต้องได้ JSON

รายละเอียด endpoint ทั้งหมดอยู่ใน [API/README.md](API/README.md)

## 2) รัน Frontend (Expo)

```bash
npm install
npm start
```

- สแกน QR ด้วยแอป **Expo Go** บนมือถือ (ต้องอยู่ WiFi วงเดียวกับเครื่อง XAMPP)
- หรือกด `w` เพื่อเปิดบนเว็บ (เครื่องเดียวกับ XAMPP)

### ตั้งค่าให้แอปหา backend เจอ
แอปเดา IP ของเครื่อง server จาก Expo ให้อัตโนมัติ (`src/lib/api.ts`)
ถ้า XAMPP อยู่คนละเครื่อง ให้ตั้ง `MANUAL_HOST` ใน `src/lib/api.ts` เป็น IP เครื่อง XAMPP เช่น
```ts
const MANUAL_HOST = '192.168.1.42';
```

## 3) การตรวจจับใบหน้า

ตอนนี้หน้า **ตรวจจับ** ใช้การ **จำลอง** (ปุ่ม/สวิตช์) ซึ่งรันบน Expo Go ได้เลย ตามที่อาจารย์อนุญาตให้จำลอง sensor ได้

เมื่อจะต่อ **กล้องจริง**: ติดตั้ง `react-native-vision-camera` + `vision-camera-face-detector`
(ต้องทำ **development build** — ใช้ Expo Go ไม่ได้) แล้วในหน้า `detection.tsx` ให้เรียก
`detection.sendFace(isFaceDetected, confidence)` จาก frame processor แทนส่วนจำลอง

## หมายเหตุ

- ไฟดับหลังไม่พบใบหน้าครบ delay (ค่าเริ่มต้น 60 วิ ปรับได้ในหน้า “ตั้งค่า”)
- PHP ไม่มี timer เบื้องหลัง → การปิดไฟคำนวณตอนแอปเรียก `getStatus.php` (แอป poll ทุก 1–2 วิ)
