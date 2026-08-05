# Backend API — PHP + MySQL (XAMPP)

Backend กลางของกลุ่ม: ไฟล์ `.php` แยกตามฟังก์ชัน (1 ไฟล์ = 1 งาน) เรียกตรงด้วย URL แบบ REST-like
ไม่มี router กลาง — แอปเรียก `http://<server>/API/<ชื่อไฟล์>.php` ตรง ๆ

## ติดตั้ง / รันครั้งแรก

1. เปิด **XAMPP Control Panel** → กด **Start** ที่ **Apache** และ **MySQL**
2. เอาโฟลเดอร์ `API/` ทั้งหมดไปวางที่ `C:\xampp\htdocs\API\`
   (หรือ copy ไฟล์ `.php` + `schema.sql` เข้าไป)
3. นำเข้าฐานข้อมูล: เปิด `http://localhost/phpmyadmin` → แท็บ **Import** → เลือก `schema.sql` → **Go**
   - จะได้ database `sensor_light` พร้อมตาราง `device_state`, `logs`, `settings`, `notifications`
4. ทดสอบว่าใช้ได้: เปิดเบราว์เซอร์ `http://localhost/API/getStatus.php`
   ควรได้ JSON เช่น `{"faceDetected":false,"lightOn":false,...}`

> ค่าเชื่อมต่อ DB อยู่ในหัวไฟล์ `db.php` (ค่าเริ่มต้น XAMPP: user `root`, password ว่าง)
> ถ้าตั้งรหัส MySQL ไว้ ให้แก้ `DB_PASS` ใน `db.php`

## ให้มือถือเรียกได้ (ตอนสาธิต)

มือถือรันแอป Expo อยู่คนละเครื่องกับ server จึงเรียก `localhost` ไม่ได้ ต้องใช้ **IP ของเครื่องที่รัน XAMPP**:

1. หา IP เครื่อง server: เปิด Command Prompt พิมพ์ `ipconfig` → ดู **IPv4 Address** (เช่น `192.168.1.42`)
2. เครื่อง server กับมือถือ ต้องอยู่ **WiFi วงเดียวกัน**
3. แอปจะเรียก `http://192.168.1.42/API/getStatus.php` (แอปเดา IP จาก Expo ให้อัตโนมัติ — ดู `src/lib/api.ts`)
4. ถ้าโดน Windows Firewall บล็อก ให้อนุญาต Apache (httpd) ผ่าน firewall

## รายการ endpoint (แยกตามคน)

| คน | ไฟล์ | เมธอด | หน้าที่ |
|----|------|-------|---------|
| **1 Core** | `getStatus.php` | GET | อ่านสถานะไฟ/ใบหน้า + คำนวณปิดไฟเมื่อครบ delay |
| **1 Core** | `updateStatus.php` | POST | รับ `faceDetected`/`overrideMode` → คุมไฟ |
| **2 History** | `getLogs.php` | GET | รายการ event ON/OFF (`?date=`, `?limit=`) |
| **2 History** | `getSummary.php` | GET | สรุปสถิติ (ครั้ง/วัน, รวมเวลาไฟติด, 7 วัน) |
| **2 History** | `ins_log.php` | POST | เพิ่ม log เอง (manual) |
| **3 Settings** | `getSettings.php` | GET | อ่านค่าตั้งค่าทั้งหมด |
| **3 Settings** | `updateSettings.php` | POST | แก้ `offDelaySeconds` / `confidenceThreshold` |
| **4 Notify** | `getNotifications.php` | GET | รายการแจ้งเตือน (`?limit=`) |
| **4 Notify** | `ins_notification.php` | POST | เพิ่มแจ้งเตือน (กล้อง error ฯลฯ) |

ไฟล์กลาง (ไม่นับเป็นของใคร): `db.php` (เชื่อม DB + CORS), `core_light.php` (logic เปิด/ปิดไฟของคนที่ 1)

## หมายเหตุเรื่อง logic ปิดไฟ

PHP ถูกเรียกทีละครั้ง ไม่มี timer วิ่งเบื้องหลัง → การ "ปิดไฟเมื่อครบ delay" จะคำนวณตอนแอปเรียก
`getStatus.php` (แอป poll ทุก 1–2 วิ อยู่แล้ว) ไฟจึงดับภายในไม่กี่วินาทีหลังครบเวลา
