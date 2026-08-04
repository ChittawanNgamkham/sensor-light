# บริบทโปรเจกต์ — ระบบไฟอัตโนมัติจากการตรวจจับใบหน้า (วิชา Smart Device)

ฉันกำลังทำโปรเจกต์กลุ่ม (4 คน) สำหรับวิชา Smart Device ที่ ม.อ. ต้องการให้คุณช่วยพัฒนาต่อจากจุดที่วางแผนไว้แล้ว รายละเอียดทั้งหมดตามนี้:

## โจทย์จากอาจารย์
- ทำแอปด้วย React Native (Expo)
- จำลองข้อมูลจาก sensor ได้ (ไม่บังคับต้องใช้ฮาร์ดแวร์จริง)
- **ทุกคนใน 4 คน ต้องมีทั้ง frontend + backend เป็นผลงานของตัวเอง** ใช้สอบปากเปล่ากับอาจารย์หลังนำเสนอ
- หน้า index/navigation กลาง ไม่นับเป็นผลงานของใครคนใดคนหนึ่ง

## เงื่อนไขการทำงานที่ล็อกไว้
- ไฟติด เมื่อ**พบใบหน้าคน**ในเฟรมกล้อง
- ไฟดับ เมื่อไม่พบใบหน้าต่อเนื่องครบเวลาที่ตั้งไว้ (delay ปรับได้ ค่าเริ่มต้น 1 นาที)

## รูปแบบการสาธิต
- ทำเป็น**ห้องจำลองย่อสเกล** กล่องขนาด 20x20x20 ซม. (ไม่ต่อกับไฟจริงของอาคาร เพราะเสี่ยงเรื่องไฟฟ้า/ต้องขออนุญาต)
- ในกล่องมี LED เล็กๆ ต่อผ่าน relay + ESP32 รับคำสั่งเปิด/ปิดจาก backend
- เนื่องจากกล่องเล็กมาก ใบหน้าคนไม่สามารถอยู่ในกล่องได้ → ใช้กล้องมือถือส่องจากด้านนอก หรือเจาะรูให้กล้องมองเห็นคนที่ยืนอยู่นอกกล่อง

## เทคโนโลยีที่เลือกใช้
- **Frontend:** React Native + Expo
- **ตรวจจับใบหน้า:** `react-native-vision-camera` + plugin `vision-camera-face-detector` (ครอบ Google ML Kit Face Detection) — คืนค่า `isFaceDetected` แบบเรียลไทม์ ไม่ต้องเขียน image processing เอง
- **Backend:** PHP รันผ่าน **XAMPP** (Apache) — ไม่ใช้ Node.js/Express แล้ว วางไฟล์ API ไว้ที่ `C:\xampp\htdocs\API\` เป็น endpoint แยกไฟล์ต่อ 1 ฟังก์ชัน (เช่น `getStudent.php`, `ins_std.php`) แอปฝั่ง React Native เรียกผ่าน `fetch('http://<เครื่อง-server>/API/xxx.php')` แบบ REST-like (ไม่ได้ตั้ง router กลางแบบ Express, ใช้ URL ของแต่ละไฟล์ตรงๆ)
- **ฐานข้อมูล:** MySQL ผ่าน XAMPP (จัดการผ่าน phpMyAdmin ที่ `localhost/phpmyadmin`) — สร้าง 1 database รวม แยกตารางตามหน้าที่ 4 คน เชื่อมจาก PHP ด้วย `mysqli` หรือ `PDO`
- **ฮาร์ดแวร์ (ถ้าทำ):** ESP32 + Relay module + LED — รับคำสั่งเปิด/ปิดไฟจาก backend ผ่าน WiFi/HTTP เท่านั้น ไม่มีเซนเซอร์ต่อกับ ESP32 แล้ว (กล้องมือถือทำหน้าที่ตรวจจับแทน)

### โครงสร้างไฟล์ API (ต่อคน)
แต่ละคนสร้างไฟล์ `.php` ของตัวเองใน `C:\xampp\htdocs\API\` แยกตามฟังก์ชัน ไม่ปนกัน เช่นรูปแบบ:
- `getXxx.php` — ดึงข้อมูล (SELECT)
- `ins_xxx.php` — เพิ่มข้อมูล (INSERT)
- `deleteXxx.php` — ลบข้อมูล (DELETE)
- `updateXxx.php` — แก้ไขข้อมูล (UPDATE)
- `searchXxx.php` — ค้นหา/filter ข้อมูล

ตั้งชื่อ prefix ให้สื่อว่าเป็นของหน้าที่ไหน เช่น คนที่ 2 (History) อาจใช้ `getLogs.php`, `ins_log.php` เพื่อไม่ให้ชื่อไฟล์ชนกับคนอื่นในโฟลเดอร์ `API` เดียวกัน

## แบ่งหน้าที่ 4 คน (แต่ละคนมี frontend + backend + ตาราง SQL ของตัวเอง)

**1) Core Detection & Control**
- Frontend: เปิดกล้อง แสดง preview + กรอบตรวจจับใบหน้า, โชว์สถานะไฟติด/ดับสด, ปุ่ม override
- Backend: รับค่า `faceDetected` จากแอป → คุม logic เปิดไฟทันทีเมื่อ true, ปิดไฟเมื่อ false ต่อเนื่องครบ delay
- ตัวแปร/ตาราง MySQL: `faceDetected`, `lightOn`, `lastDetectedAt` (เป็น state กลางที่อีก 3 คนอ้างอิง) — ไฟล์ API เช่น `getStatus.php`, `updateStatus.php`

**2) History & Analytics**
- Frontend: หน้าประวัติ + กราฟสรุปการใช้งาน (กี่ครั้ง/วัน, รวมเวลาไฟติด)
- Backend: บันทึกทุก event ON/OFF ลงตาราง MySQL `logs (id, event, triggered_by, method, timestamp)` เพิ่มคอลัมน์ `method: "face"` ไว้เผื่อขยาย — ไฟล์ API เช่น `ins_log.php`, `getLogs.php`
- เป็นคนที่ใช้ SQL หนักสุด (query, filter ตามวันที่, aggregate)

**3) Settings**
- Frontend: หน้าตั้งค่า ปรับ delay ก่อนไฟดับ, ปรับ confidence threshold ของการตรวจจับใบหน้า (ถ้า library รองรับ)
- Backend: ตาราง MySQL `settings (key, value)` แบบ key-value ให้ core logic ดึงไปใช้แทนค่า hardcode — ไฟล์ API เช่น `getSettings.php`, `updateSettings.php`

**4) Notification & Camera Status**
- Frontend: หน้าแจ้งเตือนเมื่อพบใบหน้า + สถานะกล้อง (เปิด/error/เฟรมเรต) + แจ้งเตือน "ไม่พบใบหน้านานผิดปกติ"
- Backend: ตาราง MySQL `notifications (id, message, type, timestamp)` — ไฟล์ API เช่น `getNotifications.php`, `ins_notification.php`

## จุดที่ต้องระวังตอนพัฒนา
- ต้องขอ permission กล้องในแอป
- แสงในจุดที่ใช้ตรวจจับต้องเพียงพอ ไม่งั้นตรวจจับใบหน้าไม่เจอ
- ทุกคนแชร์ backend (XAMPP เครื่องเดียว/เครื่องที่ทำหน้าที่ server) และฐานข้อมูล MySQL เดียวกัน แต่คนละไฟล์ `.php`/คนละตารางใน `API` เพื่อไม่ให้งานทับกัน แต่ยังทำงานร่วมกันเป็นระบบเดียวได้
- ต้องเปิด Apache + MySQL ใน XAMPP Control Panel ไว้ตลอดเวลาที่ทดสอบ/สาธิต และเครื่องที่รัน XAMPP ต้องอยู่ใน WiFi วงเดียวกับมือถือที่รันแอป Expo (เรียก API ผ่าน IP เครื่อง เช่น `http://192.168.x.x/API/xxx.php` แทน `localhost` เพราะมือถือแยกเครื่องกับ server)

---

**สิ่งที่ต้องการให้ช่วยต่อ:** (ระบุตรงนี้ว่าต้องการอะไร เช่น เขียนโครง backend Express+SQLite เริ่มต้น, ตัวอย่างโค้ด vision-camera-face-detector, ออกแบบ UI แต่ละหน้า ฯลฯ)
