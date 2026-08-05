<?php
// ins_log.php — งานคนที่ 2 (History)
// เพิ่ม log เหตุการณ์ 1 รายการ (ปกติ core_light.php บันทึกให้อัตโนมัติอยู่แล้ว
// ไฟล์นี้ไว้ให้บันทึกเองแบบ manual หรือใช้ทดสอบ)
// body (JSON): { "event": "ON"|"OFF", "triggered_by": "manual", "method": "face" }
require_once __DIR__ . '/db.php';

$conn = db();
$in = body_json();

$event = $in['event'] ?? '';
if (!in_array($event, ['ON', 'OFF'], true)) {
  fail("event ต้องเป็น 'ON' หรือ 'OFF'");
}
$by = isset($in['triggered_by']) ? (string) $in['triggered_by'] : 'manual';
$method = isset($in['method']) ? (string) $in['method'] : 'face';

$stmt = $conn->prepare('INSERT INTO logs (event, triggered_by, method) VALUES (?, ?, ?)');
$stmt->bind_param('sss', $event, $by, $method);
$stmt->execute();

$id = $conn->insert_id;
$row = $conn->query("SELECT * FROM logs WHERE id = $id")->fetch_assoc();
$row['id'] = (int) $row['id'];
respond($row);
