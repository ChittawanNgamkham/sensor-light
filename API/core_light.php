<?php
// ============================================================
// core_light.php — สมองกลางของระบบ (งานคนที่ 1: Core Detection & Control)
// รวม logic เปิด/ปิดไฟไว้ที่เดียว ให้ getStatus.php และ updateStatus.php เรียกใช้
//
// PHP ทำงานแบบ "ถูกเรียกทีละ request" ไม่มี timer วิ่งเบื้องหลังเหมือน Node
// การปิดไฟเมื่อครบ delay จึงคำนวณ "ตอนที่แอปเรียก getStatus.php" (แอป poll ทุก 1-2 วิ)
// ============================================================
require_once __DIR__ . '/db.php';

// อ่าน state แถวเดียว (id = 1)
function read_state(mysqli $conn): array {
  $row = $conn->query('SELECT * FROM device_state WHERE id = 1')->fetch_assoc();
  if (!$row) fail('ไม่พบ device_state — นำเข้า schema.sql หรือยัง?', 500);
  return $row;
}

// อ่านค่า delay (วินาที) จากตาราง settings ของคนที่ 3
function get_delay_seconds(mysqli $conn): int {
  $r = $conn->query("SELECT `value` FROM settings WHERE `key` = 'offDelaySeconds'")->fetch_assoc();
  return $r ? (int) $r['value'] : 60;
}

// เปลี่ยนสถานะไฟ + บันทึก log (ตารางคนที่ 2) + แจ้งเตือน (ตารางคนที่ 4)
// ใช้ UPDATE แบบมีเงื่อนไข light_on เดิม → ถ้า affected_rows = 0 แปลว่าไม่ได้เปลี่ยนจริง (กัน log ซ้ำ/แข่งกัน)
function set_light(mysqli $conn, array &$st, bool $on, string $by): void {
  $target = $on ? 1 : 0;
  if ((int) $st['light_on'] === $target) return; // สถานะเดิมอยู่แล้ว ไม่ต้องทำอะไร

  $from = $target ? 0 : 1;
  $conn->query("UPDATE device_state SET light_on = $target WHERE id = 1 AND light_on = $from");
  if ($conn->affected_rows > 0) {
    // บันทึก event ลงตาราง logs
    $event = $on ? 'ON' : 'OFF';
    $stmt = $conn->prepare('INSERT INTO logs (event, triggered_by, method) VALUES (?, ?, ?)');
    $method = 'face';
    $stmt->bind_param('sss', $event, $by, $method);
    $stmt->execute();

    // สร้างการแจ้งเตือน
    if ($on) {
      $msg = 'พบใบหน้า — เปิดไฟ';
      $type = 'face';
    } else {
      $msg = 'ปิดไฟ (' . ($by === 'timeout' ? 'ไม่พบใบหน้าครบเวลา' : 'สั่งปิด') . ')';
      $type = 'info';
    }
    $stmt = $conn->prepare('INSERT INTO notifications (message, type) VALUES (?, ?)');
    $stmt->bind_param('ss', $msg, $type);
    $stmt->execute();

    $st['light_on'] = $target;
  }
}

// ตัดสินใจว่าไฟควรติด/ดับ ตามโหมด override + การพบใบหน้า + เวลา delay
function apply_decision(mysqli $conn, array &$st): void {
  $mode = $st['override_mode'];

  if ($mode === 'on')  { set_light($conn, $st, true,  'manual'); return; }
  if ($mode === 'off') { set_light($conn, $st, false, 'manual'); return; }

  // โหมด auto
  if ((int) $st['face_detected'] === 1) {
    set_light($conn, $st, true, 'face');       // พบหน้า → เปิดทันที
    return;
  }
  // ไม่พบหน้า → ปิดเมื่อครบ delay นับจากครั้งสุดท้ายที่เจอ
  if ((int) $st['light_on'] === 1 && $st['last_detected_at'] !== null) {
    $delayMs = get_delay_seconds($conn) * 1000;
    if (now_ms() - (int) $st['last_detected_at'] >= $delayMs) {
      set_light($conn, $st, false, 'timeout');
    }
  }
}

// แปลง state เป็น JSON ที่ frontend ใช้ (ตรงกับ type LightState ใน api.ts)
function status_json(mysqli $conn, array $st): array {
  return [
    'faceDetected'    => ((int) $st['face_detected']) === 1,
    'lightOn'         => ((int) $st['light_on']) === 1,
    'lastDetectedAt'  => $st['last_detected_at'] !== null ? (int) $st['last_detected_at'] : null,
    'overrideMode'    => $st['override_mode'],
    'confidence'      => (float) $st['confidence'],
    'offDelaySeconds' => get_delay_seconds($conn),
  ];
}
