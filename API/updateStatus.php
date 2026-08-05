<?php
// updateStatus.php — งานคนที่ 1
// รับผลตรวจจับใบหน้า และ/หรือ โหมด override จากแอป แล้วคุมไฟตาม logic
// body (JSON): { "faceDetected": true/false, "confidence": 0..1, "overrideMode": "auto"|"on"|"off" }
require_once __DIR__ . '/core_light.php';

$conn = db();
$in = body_json();
$st = read_state($conn);

// 1) อัปเดตโหมด override (ถ้าส่งมา)
if (array_key_exists('overrideMode', $in)) {
  $mode = $in['overrideMode'];
  if (!in_array($mode, ['auto', 'on', 'off'], true)) {
    fail("overrideMode ต้องเป็น 'auto' | 'on' | 'off'");
  }
  $stmt = $conn->prepare('UPDATE device_state SET override_mode = ? WHERE id = 1');
  $stmt->bind_param('s', $mode);
  $stmt->execute();
  $st['override_mode'] = $mode;
}

// 2) อัปเดตผลตรวจจับใบหน้า (ถ้าส่งมา)
if (array_key_exists('faceDetected', $in)) {
  $fd = $in['faceDetected'] ? 1 : 0;
  $conf = isset($in['confidence']) ? (float) $in['confidence'] : ($fd ? 1.0 : 0.0);

  if ($fd) {
    // พบหน้า → อัปเดตเวลาที่เจอล่าสุดเป็นตอนนี้
    $now = now_ms();
    $stmt = $conn->prepare('UPDATE device_state SET face_detected = 1, confidence = ?, last_detected_at = ? WHERE id = 1');
    $stmt->bind_param('di', $conf, $now);
    $stmt->execute();
    $st['face_detected'] = 1;
    $st['confidence'] = $conf;
    $st['last_detected_at'] = $now;
  } else {
    $stmt = $conn->prepare('UPDATE device_state SET face_detected = 0, confidence = ? WHERE id = 1');
    $stmt->bind_param('d', $conf);
    $stmt->execute();
    $st['face_detected'] = 0;
    $st['confidence'] = $conf;
  }
}

// 3) ตัดสินใจเปิด/ปิดไฟตามค่าใหม่
apply_decision($conn, $st);

respond(status_json($conn, $st));
