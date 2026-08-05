<?php
// updateSettings.php — งานคนที่ 3 (Settings)
// แก้ไขค่าตั้งค่า 1 คีย์ (core logic ของคนที่ 1 ดึงค่านี้ไปใช้)
// body (JSON): { "key": "offDelaySeconds", "value": 60 }
require_once __DIR__ . '/db.php';

$conn = db();
$in = body_json();

$key = $in['key'] ?? '';
$value = isset($in['value']) ? (string) $in['value'] : '';

// อนุญาตให้แก้เฉพาะคีย์ที่รู้จัก + ตรวจช่วงค่า (กันค่าเพี้ยน)
$allowed = ['offDelaySeconds', 'confidenceThreshold'];
if (!in_array($key, $allowed, true)) {
  fail("แก้ค่า \"$key\" ไม่ได้");
}
$num = (float) $value;
if ($key === 'offDelaySeconds' && ($num < 0 || $num > 3600)) {
  fail('offDelaySeconds ต้องอยู่ระหว่าง 0–3600 วินาที');
}
if ($key === 'confidenceThreshold' && ($num < 0 || $num > 1)) {
  fail('confidenceThreshold ต้องอยู่ระหว่าง 0–1');
}

// upsert: มีอยู่แล้วก็อัปเดต ไม่มีก็เพิ่ม
$stmt = $conn->prepare(
  'INSERT INTO settings (`key`, `value`) VALUES (?, ?)
   ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)'
);
$stmt->bind_param('ss', $key, $value);
$stmt->execute();

respond(['key' => $key, 'value' => $value]);
