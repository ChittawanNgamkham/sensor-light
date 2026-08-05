<?php
// ins_notification.php — งานคนที่ 4 (Notification & Camera Status)
// เพิ่มการแจ้งเตือน 1 รายการ (แอปเรียกเอง เช่น "กล้อง error" หรือ "ไม่พบใบหน้านานผิดปกติ")
// body (JSON): { "message": "...", "type": "face"|"info"|"warning"|"error" }
require_once __DIR__ . '/db.php';

$conn = db();
$in = body_json();

$message = trim((string) ($in['message'] ?? ''));
if ($message === '') {
  fail('ต้องส่ง message');
}
$type = $in['type'] ?? 'info';
if (!in_array($type, ['face', 'info', 'warning', 'error'], true)) {
  $type = 'info';
}

$stmt = $conn->prepare('INSERT INTO notifications (message, type) VALUES (?, ?)');
$stmt->bind_param('ss', $message, $type);
$stmt->execute();

$id = $conn->insert_id;
$row = $conn->query("SELECT * FROM notifications WHERE id = $id")->fetch_assoc();
$row['id'] = (int) $row['id'];
respond($row);
