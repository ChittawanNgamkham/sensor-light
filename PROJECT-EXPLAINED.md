# คู่มืออธิบายโปรเจกต์ Sensor Light (ฉบับละเอียด)

ระบบไฟอัตโนมัติจากการตรวจจับใบหน้า — แอปมือถือ (Expo / React Native + TypeScript) คุยกับ backend PHP (XAMPP + MySQL)

## ภาพรวมสถาปัตยกรรม

```
[แอป Expo]  --fetch(HTTP/JSON)-->  [ไฟล์ .php ใน C:\xampp\htdocs\API]  --mysqli-->  [MySQL: sensor_light]
   หน้าจอ .tsx                          ไม่มี router กลาง                       4 ตาราง
        |                              เรียกไฟล์ตรง ๆ ทาง URL
        +-- ทุกหน้าเรียกผ่าน src/lib/api.ts ไฟล์เดียว
```

**หลักคิดสำคัญ:** PHP ไม่มี timer วิ่งเบื้องหลัง (ต่างจาก Node) มันทำงานเฉพาะ "ตอนถูกเรียก" เท่านั้น
ดังนั้นการ "ปิดไฟเมื่อครบเวลา delay" จึงไม่ได้เกิดเองอัตโนมัติ แต่ถูก **คำนวณตอนที่แอป poll เรียก `getStatus.php`** (แอปเรียกทุก 1–2 วินาที) นี่คือเหตุผลที่ทุกหน้ามี `setInterval`

## แบ่งงาน 4 คน

| คน | หน้าจอ | ตาราง DB | ไฟล์ PHP |
|---|---|---|---|
| **ไอซ์** | `detection.tsx` | `device_state` | `core_light.php`, `getStatus.php`, `updateStatus.php` |
| **ตะวัน** | `history.tsx` | `logs` | `getLogs.php`, `getSummary.php`, `ins_log.php` |
| **ฟิม** | `notifications.tsx` | `notifications` | `getNotifications.php`, `ins_notification.php` |
| **เฟริม** | `settings.tsx` | `settings` | `getSettings.php`, `updateSettings.php` |

งานกลาง (ไม่นับเป็นของใคร): `_layout.tsx`, `index.tsx`, `src/lib/api.ts`, `src/lib/theme.ts`, `API/db.php`, `API/schema.sql`

---

# ส่วนที่ 1 — ไฟล์กลาง (lib)

## `src/lib/theme.ts`
ธีมกลาง ไม่มี logic มีแค่ค่าคงที่ 3 ตัว ให้ทุกหน้า import ไปใช้ หน้าตาจะได้เป็นระบบเดียวกัน


| ตัวแปร | ชนิด | หน้าที่ |
|---|---|---|
| `colors` | object | พาเลตต์สี — `bg` พื้นหลัง, `card` การ์ด, `cardAlt` การ์ดสว่างกว่า, `border` เส้นขอบ, `text`/`textDim` ตัวอักษรหลัก/รอง, `primary` สีหลัก(ฟ้า), `on` สีตอนไฟติด(เหลือง), `off` สีตอนไฟดับ, `good`/`warn`/`danger` เขียว/ส้ม/แดง |
| `spacing` | object | ระยะห่างมาตรฐาน `xs:4 sm:8 md:16 lg:24 xl:32` |
| `radius` | object | ความมนขอบ `sm:8 md:14 lg:22` |

## `src/lib/api.ts` — หัวใจการเชื่อมต่อ backend
ทุกหน้าเรียก backend **ผ่านไฟล์นี้ไฟล์เดียว** ไม่มีหน้าไหน `fetch()` เองตรง ๆ ข้อดีคือถ้า URL หรือรูปแบบ error เปลี่ยน แก้ที่เดียวจบ

### ตัวแปร/ฟังก์ชันภายใน

| ชื่อ | หน้าที่ | ทำงานยังไง |
|---|---|---|
| `MANUAL_HOST` | ค่าคงที่ (ตอนนี้ `null`) | ถ้า XAMPP อยู่คนละเครื่องกับที่รัน Expo ให้ใส่ IP เครื่อง XAMPP ตรงนี้ เช่น `'192.168.1.42'` |
| `API_DIR` | ค่าคงที่ `'API'` | ชื่อโฟลเดอร์ใน `htdocs` ที่วางไฟล์ php |
| `resolveBaseUrl()` | หา URL ฐานของ backend อัตโนมัติ | มือถือจริงเรียก `localhost` ไม่ถึงเครื่อง XAMPP จึงดึง IP เครื่อง dev จาก `Constants.expoConfig.hostUri` (รูปแบบ `"192.168.x.x:8081"`) → `.split(':')[0]` เอาเฉพาะ IP → ต่อเป็น `http://<ip>/API` (Apache พอร์ต 80 ไม่ต้องใส่พอร์ต) ถ้าหา host ไม่ได้ fallback เป็น `http://localhost/API` |
| `API_BASE` | ค่าที่ export ออกไป | ผลลัพธ์ของ `resolveBaseUrl()` หน้า `index.tsx` เอาไปโชว์ตอน error ให้รู้ว่ากำลังยิงไป URL ไหน |
| `get<T>(file, query?)` | เรียก PHP แบบ GET | ประกอบ query string ด้วย `URLSearchParams` (ข้ามค่าที่เป็น `undefined`/`''`) แล้ว `fetch` ไปที่ `${API_BASE}/${file}?...` |
| `post<T>(file, body)` | เรียก PHP แบบ POST | ส่ง `Content-Type: application/json` + `JSON.stringify(body)` — ฝั่ง PHP อ่านด้วย `body_json()` |
| `parse<T>(res, file)` | แปลงคำตอบ + โยน error | อ่าน `res.text()` ก่อน ถ้า status ไม่ 2xx → `throw` พร้อมชื่อไฟล์และข้อความดิบ (debug ง่าย) ถ้าเป็น JSON ที่มีคีย์ `error` → throw ข้อความนั้น กันไว้อีกชั้น |

### Type ที่ใช้ร่วมกันทั้งโปรเจกต์
- `LightState` — `{ faceDetected, lightOn, lastDetectedAt (epoch ms|null), overrideMode ('auto'|'on'|'off'), confidence, offDelaySeconds }`
- `LogRow` — `{ id, event ('ON'|'OFF'), triggered_by, method, timestamp }`
- `HistorySummary` — `{ today: {onCount, totalOnSeconds}, perDay: [{day, onCount}] }`
- `SettingRow` — `{ key, value }`
- `Notification` — `{ id, message, type ('face'|'info'|'warning'|'error'), timestamp }`

### ออบเจ็กต์ API ที่ export (แบ่งตามคน)

| ออบเจ็กต์ | เมธอด | ยิงไปไฟล์ | ส่งอะไรไป |
|---|---|---|---|
| `detection` (ไอซ์) | `getState()` | GET `getStatus.php` | — |
| | `sendFace(detected, confidence=1)` | POST `updateStatus.php` | `{faceDetected, confidence}` |
| | `setOverride(mode)` | POST `updateStatus.php` | `{overrideMode}` |
| `history` (ตะวัน) | `getLogs({date?, limit?})` | GET `getLogs.php` | query `date`, `limit` |
| | `getSummary()` | GET `getSummary.php` | — |
| `settings` (เฟริม) | `getAll()` | GET `getSettings.php` | — |
| | `update(key, value)` | POST `updateSettings.php` | `{key, value}` |
| `notifications` (ฟิม) | `getAll(limit=50)` | GET `getNotifications.php` | query `limit` |
| | `create(message, type='info')` | POST `ins_notification.php` | `{message, type}` |

---

# ส่วนที่ 2 — ไฟล์กลางฝั่ง backend

## `API/db.php` — พื้นฐานที่ทุกไฟล์ php ต้อง require
ไม่มีหน้าจอ แต่ทุกไฟล์ API เรียกใช้ก่อนเสมอ

| ชื่อ | หน้าที่ | รายละเอียด |
|---|---|---|
| `DB_HOST/DB_USER/DB_PASS/DB_NAME` | ค่าคงที่เชื่อม MySQL | `127.0.0.1` / `root` / รหัสว่าง / `sensor_light` (ค่าเริ่มต้น XAMPP) |
| header CORS | ให้แอปเรียกข้ามโดเมนได้ | `Access-Control-Allow-Origin: *` + ตอบ `Content-Type: application/json; charset=utf-8` |
| บล็อก `OPTIONS` | รับ preflight | เบราว์เซอร์จะยิง `OPTIONS` มาถามก่อน POST — ตอบ 200 แล้ว `exit` ทันที |
| `db(): mysqli` | เปิดการเชื่อมต่อ | ถ้าต่อไม่ได้ ตอบ 500 พร้อมข้อความไทยบอกให้เปิด MySQL / import schema แล้วจบ; ตั้ง charset `utf8mb4` เพื่อให้ภาษาไทยไม่เพี้ยน |
| `body_json(): array` | อ่าน body JSON ของ POST | `file_get_contents('php://input')` → `json_decode` (PHP ไม่เติม `$_POST` ให้เมื่อ body เป็น JSON จึงต้องอ่านเอง) |
| `respond($data)` | ส่ง JSON แล้วจบ | `JSON_UNESCAPED_UNICODE` เพื่อให้ภาษาไทยอ่านออกไม่เป็น `\uXXXX` |
| `fail($msg, $code=400)` | ส่ง error | ตั้ง HTTP status + `{"error": "..."}` → ฝั่ง `parse()` ใน api.ts จับแล้ว throw |
| `now_ms(): int` | เวลาปัจจุบันเป็น ms | `round(microtime(true)*1000)` ให้ตรงหน่วยเดียวกับ `Date.now()` ฝั่ง JS |

## `API/schema.sql` — 4 ตาราง

```sql
device_state   -- คนที่ 1: state กลาง เก็บ "แถวเดียว" (id=1)
  face_detected, light_on (0/1), last_detected_at (BIGINT epoch ms),
  override_mode ENUM('auto','on','off'), confidence FLOAT

logs           -- คนที่ 2: ทุกครั้งที่ไฟเปลี่ยนสถานะ
  id, event ('ON'|'OFF'), triggered_by ('face'|'manual'|'timeout'), method, timestamp

settings       -- คนที่ 3: key-value
  key PK, value      -- เริ่มต้น: offDelaySeconds=60, confidenceThreshold=0.5

notifications  -- คนที่ 4
  id, message, type ('face'|'info'|'warning'|'error'), timestamp
```

## `src/app/_layout.tsx` — โครง navigation (แทน App.tsx เดิม)
ใช้ **expo-router** = ไฟล์ในโฟลเดอร์ `src/app/` กลายเป็น route อัตโนมัติ (`detection.tsx` → `/detection`)
`RootLayout()` คืน `<Stack>` ตั้ง `screenOptions` สีหัวข้อ/พื้นหลังจาก `theme.ts` แล้วประกาศชื่อหัวข้อของแต่ละหน้าผ่าน `<Stack.Screen name=... options={{title}} />`

## `src/app/index.tsx` — หน้าแรก (เมนูรวม)

| ชื่อ | ชนิด | หน้าที่ |
|---|---|---|
| `MEMBERS` | array คงที่ | รายการการ์ด 4 ใบ (`href`, `no`, `title`, `desc`, `color`) ใช้ `.map()` สร้างปุ่มลิงก์ไปแต่ละหน้า |
| `state` | `LightState \| null` | สถานะไฟล่าสุดที่ดึงมา |
| `err` | `string \| null` | ข้อความ error ถ้าต่อ backend ไม่ได้ |
| `useEffect` + `tick()` | poll | เรียก `detection.getState()` ทันที แล้ว `setInterval` ทุก **1500 ms**; ใช้ flag `alive` กัน `setState` หลัง unmount; `clearInterval` ตอนออกจากหน้า |
| `lightOn` | ค่าที่คำนวณ | `state?.lightOn ?? false` ใช้เปลี่ยนสีวงกลมหลอดไฟ (💡 เหลือง / 🌑 เทา) |

**ดึงข้อมูลจากไหน/ทำไม:** ดึงจาก `getStatus.php` เพื่อให้เห็นสถานะไฟรวมทันทีที่เปิดแอป โดยไม่ต้องเข้าหน้าย่อย ถ้า error จะโชว์ `API_BASE` ให้รู้ว่าควรเช็ค URL ไหน

---

# ส่วนที่ 3 — `detection.tsx` (ไอซ์) · Core Detection & Control

หน้าที่: พรีวิวกล้อง + ตรวจจับใบหน้า + คุมไฟ + ปุ่ม override
ตอนนี้ยัง **จำลอง** การพบใบหน้า (รันใน Expo Go ได้เลย) อนาคตต่อกล้องจริงด้วย `react-native-vision-camera` + face detector (ต้องทำ development build) แล้วเรียก `detection.sendFace(detected, confidence)` จาก frame processor แทนสวิตช์จำลอง

### ตัวแปร / ฟังก์ชัน

| ชื่อ | ชนิด | หน้าที่และการทำงาน |
|---|---|---|
| `state` | `LightState \| null` | สถานะปัจจุบันทั้งหมดที่ backend ส่งมา ใช้วาดทุกส่วนของหน้า |
| `autoSim` | `boolean` | เปิด/ปิดโหมดสุ่มอัตโนมัติสำหรับเดโม |
| `autoSimRef` | `useRef(false)` | เก็บค่า `autoSim` ล่าสุดให้ callback ใน `setInterval` อ่านได้ — ถ้าใช้ state ตรง ๆ closure จะจำค่าเก่า (stale closure) |
| `refresh()` | `useCallback` | เรียก `detection.getState()` → `setState` ถ้า error กลืนไว้เงียบ ๆ เพราะรอบหน้า (อีก 1 วิ) จะลองใหม่เอง ไม่ต้องกระพริบ error ใส่ผู้ใช้ |
| `useEffect` #1 | poll | `refresh()` ทันที + `setInterval(refresh, 1000)` → เห็นไฟดับเองเมื่อครบ delay แบบเรียลไทม์ |
| `useEffect` #2 | โหมดสุ่ม | ทุก 3 วิ สุ่ม `Math.random() > 0.4` (โอกาสพบหน้า 60%) แล้วส่ง `sendFace(detected, 0.8–1.0)`; ถ้าไม่พบส่ง confidence = 0 |
| `sendFace(detected)` | handler | ผูกกับสวิตช์ "พบใบหน้าตอนนี้" → POST `updateStatus.php` พร้อม confidence 0.95 (พบ) หรือ 0 (ไม่พบ) แล้วเอา state ที่ตอบกลับมาอัปเดตทันที ไม่ต้องรอ poll |
| `setOverride(mode)` | handler | ผูกกับปุ่ม 3 ปุ่ม → POST `{overrideMode}` |
| `lightOn`, `mode` | ค่าที่คำนวณ | อ่านจาก `state` พร้อม default (`false`, `'auto'`) กันตอนยังโหลดไม่เสร็จ |

### ส่วนแสดงผล (UI 4 บล็อก)
1. **พรีวิวกล้องจำลอง** — กรอบเปลี่ยนสีเขียวเมื่อ `faceDetected`, แสดง `confidence` เป็น % (`(conf*100).toFixed(0)`)
2. **การ์ดสถานะไฟ** — พื้นหลังเหลืองเมื่อไฟติด + บอกโหมด + `offDelaySeconds` (ค่านี้มาจากหน้า settings ของเฟริม)
3. **สวิตช์จำลองการตรวจจับ** — สวิตช์แรกถูก `disabled` เมื่อ `autoSim` เปิดอยู่ (กันชนกัน)
4. **ปุ่ม override** — segmented 3 ปุ่ม `auto` / `on` / `off` ปุ่มที่ตรงกับ `mode` จะไฮไลต์

### PHP ที่ใช้

**`getStatus.php`** (GET, ไม่มีพารามิเตอร์)
```
require core_light.php → db() → read_state() → apply_decision() → respond(status_json())
```
จุดสำคัญ: มันไม่ได้แค่ "อ่าน" แต่ **ตัดสินใจปิดไฟด้วย** ทุกครั้งที่ถูกเรียก — คือหัวใจของ auto-off

**`updateStatus.php`** (POST JSON) รับ `{faceDetected?, confidence?, overrideMode?}` — ทั้ง 3 ฟิลด์ไม่บังคับ ส่งมาเฉพาะที่จะแก้
1. ถ้ามี `overrideMode` → ตรวจว่าอยู่ใน `['auto','on','off']` ไม่งั้น `fail()` → `UPDATE device_state SET override_mode`
2. ถ้ามี `faceDetected` → ถ้า **พบ** อัปเดต `face_detected=1, confidence, last_detected_at = now_ms()` (เวลานี้คือจุดเริ่มนับ delay) ถ้า **ไม่พบ** อัปเดตแค่ `face_detected=0, confidence` **ไม่แตะ `last_detected_at`** เพราะต้องใช้เป็นจุดอ้างอิงว่าเจอหน้าครั้งสุดท้ายเมื่อไร
3. `apply_decision()` แล้วตอบ `status_json()` กลับ → แอปได้ state ใหม่ทันทีในคำตอบเดียว

**`core_light.php`** — สมองกลาง ไม่ได้ถูกเรียกตรงจาก URL แต่ถูก `require` โดยสองไฟล์ข้างบน

| ฟังก์ชัน | ทำอะไร |
|---|---|
| `read_state($conn)` | `SELECT * FROM device_state WHERE id=1` ถ้าไม่มีแถว → `fail()` บอกให้ import schema |
| `get_delay_seconds($conn)` | อ่าน `offDelaySeconds` จากตาราง `settings` (ของเฟริม) ไม่มีก็ใช้ 60 — **นี่คือจุดที่งานคนที่ 3 ถูกใช้จริง แทนการ hardcode** |
| `set_light($conn, &$st, $on, $by)` | เปลี่ยนสถานะไฟ + เขียน `logs` + เขียน `notifications` ในการเรียกครั้งเดียว ถ้าสถานะเดิมตรงอยู่แล้วก็ `return` เลย ใช้ `UPDATE ... WHERE id=1 AND light_on = $from` แล้วเช็ค `affected_rows > 0` — ถ้ามีสอง request มาพร้อมกัน จะมีแค่อันเดียวที่เขียน log สำเร็จ (กัน log ซ้ำ) |
| `apply_decision($conn, &$st)` | ตรรกะหลัก: โหมด `on`/`off` → บังคับไฟแล้วจบ ไม่สนกล้อง · โหมด `auto` → พบหน้าเปิดทันที; ไม่พบหน้าและไฟยังติด → ถ้า `now_ms() - last_detected_at >= delay*1000` ปิดไฟด้วยเหตุผล `timeout` |
| `status_json($conn, $st)` | แปลงชื่อคอลัมน์ snake_case ของ DB → camelCase ที่ตรงกับ type `LightState` ใน `api.ts` และแปลง 0/1 เป็น boolean |

**ทำไม `set_light` ถึงเขียนทั้ง log และ notification:** เพราะไฟเปลี่ยนสถานะเป็นเหตุการณ์เดียวที่ทั้งหน้าตะวันและหน้าฟิมสนใจ เขียนที่จุดเดียวจะไม่มีทางหลุด — หน้า `history` และ `notifications` แค่ไปอ่านออกมาแสดง

---

# ส่วนที่ 4 — `history.tsx` (ตะวัน) · History & Analytics

หน้าที่: แสดง log เหตุการณ์ ON/OFF ทั้งหมด + สถิติสรุป + กราฟแท่ง 7 วัน

### ตัวแปร / ฟังก์ชัน

| ชื่อ | ชนิด | หน้าที่ |
|---|---|---|
| `fmtDuration(sec)` | ฟังก์ชันช่วย (นอก component) | แปลงวินาทีดิบเป็นข้อความไทย: ≥1 ชม. → `"2 ชม. 5 นาที"`, ≥1 นาที → `"5 นาที 30 วิ"`, ไม่งั้น `"45 วิ"` |
| `logs` | `LogRow[]` | รายการเหตุการณ์ |
| `summary` | `HistorySummary \| null` | ข้อมูลสรุปสำหรับการ์ดสถิติและกราฟ |
| `todayOnly` | `boolean` | ตัวกรอง "วันนี้" / "ทั้งหมด" |
| `refreshing` | `boolean` | ผูกกับ `RefreshControl` (ดึงลงเพื่อรีเฟรช) |
| `err` | `string \| null` | แสดง error ใต้หัวข้อ |
| `load()` | `useCallback([todayOnly])` | ถ้า `todayOnly` สร้างวันที่วันนี้ `new Date().toISOString().slice(0,10)` → `"YYYY-MM-DD"` แล้วยิง **สอง request พร้อมกันด้วย `Promise.all`** (`getLogs` + `getSummary`) เร็วกว่ายิงทีละอัน; `finally` ปิด `refreshing` เสมอ |
| `useEffect` | โหลดครั้งแรก + ตอนกรองเปลี่ยน | `load` เปลี่ยน identity เมื่อ `todayOnly` เปลี่ยน → effect ยิงใหม่อัตโนมัติ (**หน้านี้ไม่ poll** ต่างจากหน้าอื่น เพราะประวัติไม่ต้องสด — ผู้ใช้ดึงรีเฟรชเองได้) |
| `maxCount` | ค่าที่คำนวณ | `Math.max(1, ...perDay.map(onCount))` ใช้เป็นตัวหารให้กราฟแท่ง ใส่ `1` กันหารด้วยศูนย์ตอนยังไม่มีข้อมูล |

### การแสดงผล
- **การ์ดสถิติ 2 ใบ** — จำนวนครั้งที่เปิดไฟวันนี้ / รวมเวลาไฟติดวันนี้ (ผ่าน `fmtDuration`)
- **กราฟแท่ง** ทำเองด้วย `<View>` ไม่ใช้ไลบรารี: ความสูง = `20 + (onCount / maxCount) * 110` px (บวก 20 เพื่อให้แท่งค่า 0 ยังเห็น) ป้ายวันใช้ `day.slice(5)` ตัดปีออกเหลือ `MM-DD`
- **รายการ log** — จุดสีเหลือง(ON)/เทา(OFF) + ข้อความ + `triggered_by` ในวงเล็บ + เวลา `timestamp.slice(5)` ตัดปีออก

### PHP ที่ใช้

**`getLogs.php`** (GET `?date=YYYY-MM-DD&limit=100`)
- จำกัด `limit` ให้อยู่ 1–500 กันคนขอทีเดียวหมดตาราง
- มี `date` → `SELECT * FROM logs WHERE DATE(timestamp) = ? ORDER BY id DESC LIMIT ?` ไม่มี → ไม่ใส่ WHERE
- ใช้ **prepared statement** (`prepare` + `bind_param`) กัน SQL injection
- `ORDER BY id DESC` = ใหม่สุดขึ้นก่อน (เรียงตาม id เร็วกว่าเรียงตาม timestamp เพราะ id เป็น PK)
- แปลง `id` เป็น int ก่อนตอบ เพราะ mysqli คืนทุกคอลัมน์เป็น string

**`getSummary.php`** (GET, ไม่มีพารามิเตอร์) — ทำ 3 query
1. `SELECT COUNT(*) FROM logs WHERE event='ON' AND DATE(timestamp)=CURDATE()` → จำนวนครั้งวันนี้
2. ดึง event วันนี้ทั้งหมด `ORDER BY id ASC` แล้ววน **จับคู่ ON→OFF ใน PHP**: เจอ ON จำเวลาไว้ใน `$onAt`, เจอ OFF ก็บวก `$t - $onAt` เข้า `$totalOnSeconds` แล้วล้าง `$onAt`; ถ้าจบลูปแล้ว `$onAt` ยังค้าง (ไฟยังติดอยู่) บวกถึง `time()` ปัจจุบัน
3. `GROUP BY DATE(timestamp)` ย้อนหลัง 7 วัน (`DATE_SUB(CURDATE(), INTERVAL 6 DAY)`) → ข้อมูลกราฟแท่ง

**`ins_log.php`** (POST) — เพิ่ม log เอง 1 รายการ ปกติ `core_light.php` เขียนให้อัตโนมัติอยู่แล้ว ไฟล์นี้ไว้ทดสอบ/บันทึกแบบ manual ตรวจว่า `event` ต้องเป็น `ON`/`OFF` แล้ว `SELECT` แถวที่เพิ่งเพิ่ม (`$conn->insert_id`) ตอบกลับ

---

# ส่วนที่ 5 — `notifications.tsx` (ฟิม) · Notification & Camera Status

หน้าที่: แสดงการแจ้งเตือน + สถานะกล้อง + **ตรวจจับความผิดปกติ "ไม่พบใบหน้านานเกินไป"**

### ตัวแปร / ฟังก์ชัน

| ชื่อ | ชนิด | หน้าที่ |
|---|---|---|
| `NO_FACE_WARN_SECONDS` | ค่าคงที่ `120` | ไม่พบใบหน้าเกิน 2 นาที = ผิดปกติ |
| `TYPE_STYLE` | Record | แม็ป type → `{icon, color}`: `face`🙂เขียว, `info`ℹ️ฟ้า, `warning`⚠️ส้ม, `error`⛔แดง |
| `items` | `Notification[]` | รายการแจ้งเตือน |
| `state` | `LightState \| null` | **ยืมข้อมูลจากหน้าไอซ์** เพื่อรู้ว่าเจอหน้าล่าสุดเมื่อไร |
| `cameraOk` | `boolean` | สถานะกล้องจำลอง — เป็น state ในแอปเท่านั้น ยังไม่เก็บลง DB |
| `warnedRef` | `useRef(false)` | flag กันสร้างแจ้งเตือน "ไม่พบหน้านาน" ซ้ำ ใช้ `useRef` เพราะเปลี่ยนค่าแล้วไม่ต้อง re-render |
| `load()` | `useCallback` | `Promise.all([notifications.getAll(50), detection.getState()])` ดึงพร้อมกันสองแหล่ง |
| `useEffect` #1 | poll ทุก **2000 ms** | ให้แจ้งเตือนที่เกิดจาก `core_light.php` (เช่น "พบใบหน้า — เปิดไฟ") โผล่ขึ้นมาเองโดยไม่ต้องกดอะไร |
| `noFaceSeconds` | ค่าที่คำนวณ | `(Date.now() - state.lastDetectedAt)/1000` คำนวณเฉพาะเมื่อ **ไม่พบหน้า** และเคยมี `lastDetectedAt` — นี่คือเหตุผลที่ `lastDetectedAt` ใช้หน่วย epoch ms เท่ากับ `Date.now()` |
| `abnormal` | `boolean` | `noFaceSeconds >= 120` |
| `useEffect` #2 | ยิงแจ้งเตือนอัตโนมัติ | เมื่อ `abnormal` เป็นจริง**ครั้งแรก** → ตั้ง `warnedRef = true` แล้ว `create(..., 'warning')` แล้ว `load()` ใหม่; เมื่อกลับสู่ปกติ `warnedRef = false` เพื่อให้เตือนได้อีกรอบถัดไป (ถ้าไม่มี ref ตัวนี้ จะสร้างแจ้งเตือนใหม่ทุก 2 วินาที) |
| `toggleCamera()` | handler | สลับ `cameraOk`; ถ้าสลับเป็น "ขัดข้อง" จะบันทึกแจ้งเตือน type `error` ลง DB ด้วย |

### การแสดงผล
- **การ์ดสถานะกล้อง** — ขอบเขียว/แดงตาม `cameraOk` + ปุ่ม "จำลอง Error" / "รีเซ็ต"
- **แบนเนอร์เตือน** สีส้ม โผล่เฉพาะตอน `abnormal`
- **ปุ่มสร้างแจ้งเตือนทดสอบ** (type `info`)
- **รายการแจ้งเตือน** — ไอคอน + ข้อความ + เวลา + แถบสีขวาตาม type; `TYPE_STYLE[n.type] ?? TYPE_STYLE.info` กันกรณี DB มี type แปลก ๆ

### PHP ที่ใช้

**`getNotifications.php`** (GET `?limit=50`) — `SELECT * FROM notifications ORDER BY id DESC LIMIT ?` จำกัด limit 1–200 ใช้ prepared statement แปลง `id` เป็น int

**`ins_notification.php`** (POST `{message, type}`) — `trim` message ถ้าว่าง `fail()`; type ที่ไม่รู้จักจะถูกบังคับเป็น `'info'` (ไม่ error) แล้ว INSERT และ SELECT แถวใหม่ตอบกลับ ทำให้แอปได้ `id` และ `timestamp` จริงจาก DB ไปแสดงได้ทันที

**แหล่งที่มาของแจ้งเตือนมี 2 ทาง:**
1. **อัตโนมัติ** — `core_light.php` เขียนเองทุกครั้งที่ไฟเปลี่ยนสถานะ ("พบใบหน้า — เปิดไฟ" / "ปิดไฟ (ไม่พบใบหน้าครบเวลา)")
2. **จากแอป** — หน้านี้เรียก `ins_notification.php` เอง (กล้อง error, ไม่พบหน้านาน, ปุ่มทดสอบ)

---

# ส่วนที่ 6 — `settings.tsx` (เฟริม) · Settings

หน้าที่: แก้ค่าตั้งค่าที่ core logic ดึงไปใช้ — ตาราง key-value 2 คีย์

### ตัวแปร / ฟังก์ชัน

| ชื่อ | ชนิด | หน้าที่ |
|---|---|---|
| `map` | `Record<string,string>` | ค่าตั้งค่าทั้งหมดในรูป object ค้นหาง่าย (`map.offDelaySeconds`) |
| `delay` | `string` | ค่าในช่อง TextInput (เป็น string เพราะ TextInput ทำงานกับ string) |
| `msg` | `string \| null` | ข้อความยืนยัน/error ท้ายหน้า |
| `load()` | async | `settings.getAll()` ได้ array `[{key,value}]` → `forEach` ยัดใส่ object → `setMap` แล้วเซ็ต `delay` จาก `map.offDelaySeconds` (ไม่มีก็ `'60'`) |
| `useEffect` | โหลดครั้งเดียวตอนเปิดหน้า | `.catch` เก็บ error ลง `msg` — **หน้านี้ไม่ poll** เพราะค่าตั้งค่าเปลี่ยนเฉพาะตอนผู้ใช้กดเอง |
| `save(key, value)` | handler | `settings.update()` → ตั้งข้อความยืนยัน → `load()` ใหม่เพื่อยืนยันว่าค่าใน DB เปลี่ยนจริง (ไม่ใช่แค่เดาเอาจาก UI) |
| `confidence` | ค่าที่คำนวณ | `Number(map.confidenceThreshold ?? '0.5')` ใช้ไฮไลต์ปุ่มที่เลือกอยู่ |

### การแสดงผล
- **การ์ดหน่วงเวลาปิดไฟ** — TextInput (`keyboardType="number-pad"`) + ปุ่มบันทึก + ปุ่มลัด 10/30/60/120/300 วิ (กดแล้วเซ็ต+บันทึกทันที) `String(Number(delay) || 0)` กันผู้ใช้พิมพ์ตัวอักษรแล้วส่ง `NaN`
- **การ์ด confidence threshold** — ปุ่ม 0.3/0.5/0.7/0.9 เทียบด้วย `Math.abs(confidence - v) < 0.001` เพราะ **เลขทศนิยมเทียบด้วย `===` ไม่ได้** (floating point)
- **บรรทัดล่างสุด** โชว์ `JSON.stringify(map)` ค่าดิบใน DB — ไว้ debug

### PHP ที่ใช้

**`getSettings.php`** (GET) — `SELECT key, value FROM settings ORDER BY key` ตอบเป็น array ตรง ๆ (`key` และ `value` ต้องครอบ backtick เพราะเป็น reserved word ของ MySQL)

**`updateSettings.php`** (POST `{key, value}`) — ตรวจ **whitelist** `['offDelaySeconds','confidenceThreshold']` เท่านั้น (กันคนยิงคีย์มั่ว) + ตรวจช่วงค่า (`offDelaySeconds` 0–3600, `confidenceThreshold` 0–1) แล้ว **upsert** ด้วย `INSERT ... ON DUPLICATE KEY UPDATE value = VALUES(value)` — มีอยู่แล้วก็อัปเดต ไม่มีก็เพิ่ม จบใน query เดียว

**ค่านี้ถูกใช้ที่ไหน:** `core_light.php → get_delay_seconds()` อ่าน `offDelaySeconds` ทุกครั้งที่ตัดสินใจปิดไฟ ดังนั้นแก้ค่าที่หน้านี้แล้วมีผลทันทีในรอบ poll ถัดไป ส่วน `confidenceThreshold` **ยังไม่ถูกใช้จริงใน core logic** — เป็นจุดที่ควรพัฒนาต่อ

---

# ส่วนที่ 7 — ตัวอย่างการทำงานทั้งวงจร

**เคส: ผู้ใช้เดินเข้ามา แล้วเดินออกไป (โหมด auto, delay 60 วิ)**

1. หน้า `detection` เปิดสวิตช์ "พบใบหน้า" → `detection.sendFace(true, 0.95)`
2. POST `updateStatus.php` → `UPDATE device_state SET face_detected=1, confidence=0.95, last_detected_at=<now>`
3. `apply_decision()` เห็น mode=auto + face=1 → `set_light(true, 'face')`
4. `set_light` เห็นว่าไฟเดิมดับ → `UPDATE light_on=1` + INSERT `logs('ON','face')` + INSERT `notifications('พบใบหน้า — เปิดไฟ','face')`
5. ตอบ `status_json()` กลับ → หน้า detection การ์ดไฟเปลี่ยนเป็นสีเหลืองทันที · หน้า index (poll 1.5 วิ) หลอดไฟติด · หน้า notifications (poll 2 วิ) เห็นแจ้งเตือนใหม่
6. ปิดสวิตช์ → `face_detected=0` แต่ `last_detected_at` **ยังเป็นเวลาเดิม**
7. หน้า detection poll `getStatus.php` ทุก 1 วิ — ทุกครั้ง `apply_decision()` เช็ค `now - last_detected_at >= 60000` ยังไม่ครบก็ไม่ทำอะไร
8. ครบ 60 วิ → `set_light(false, 'timeout')` → INSERT `logs('OFF','timeout')` + `notifications('ปิดไฟ (ไม่พบใบหน้าครบเวลา)')` → ไฟดับในหน้าจอทุกหน้า
9. หน้า `history` ดึงรีเฟรช → `getSummary.php` จับคู่ ON→OFF ได้ 60 วิ เพิ่มเข้า "รวมเวลาไฟติดวันนี้" และแท่งกราฟของวันนี้ +1

---

# ส่วนที่ 8 — จุดที่ควรพัฒนาต่อ (แยกตามคน)

**ไอซ์ (detection)** — ต่อกล้องจริงด้วย `react-native-vision-camera` + face detector (ต้อง development build ใช้ Expo Go ไม่ได้) แล้วแทนสวิตช์จำลองด้วย frame processor ที่เรียก `detection.sendFace()`; ควรทำ throttle ไม่ให้ยิง API ทุกเฟรม

**ตะวัน (history)** — เลือกช่วงวันที่เอง, กราฟรวมเวลาไฟติดต่อวัน (ตอนนี้มีแค่จำนวนครั้ง), export CSV, ทำ pagination แทน limit 100, เพิ่ม index ที่คอลัมน์ `timestamp` เมื่อข้อมูลเยอะ

**ฟิม (notifications)** — push notification จริง (`expo-notifications`), ปุ่มกดอ่าน/ลบ (ต้องเพิ่มคอลัมน์ `read` และไฟล์ php ใหม่), เก็บสถานะกล้องลง DB แทนที่จะเป็น state ในแอป, กรองตาม type

**เฟริม (settings)** — ทำให้ `confidenceThreshold` ถูกใช้จริงใน `apply_decision()` (เช่น ไม่นับว่าพบหน้าถ้า confidence ต่ำกว่าค่านี้), เพิ่มคีย์ใหม่เช่นช่วงเวลาทำงาน/โหมดกลางคืน, ใช้ Slider แทนปุ่ม chip
