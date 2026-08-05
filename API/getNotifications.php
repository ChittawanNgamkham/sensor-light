<?php
// getNotifications.php — งานคนที่ 4 (Notification & Camera Status)
// คืนการแจ้งเตือนล่าสุดก่อน  query: ?limit=50 (สูงสุด 200)
require_once __DIR__ . '/db.php';

$conn = db();
$limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 50;
if ($limit < 1) $limit = 50;
if ($limit > 200) $limit = 200;

$stmt = $conn->prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT ?');
$stmt->bind_param('i', $limit);
$stmt->execute();
$res = $stmt->get_result();

$rows = [];
while ($r = $res->fetch_assoc()) {
  $r['id'] = (int) $r['id'];
  $rows[] = $r;
}
respond($rows);
