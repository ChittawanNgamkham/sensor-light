<?php
// getLogs.php — งานคนที่ 2 (History)
// ดึงรายการ event ON/OFF  รองรับ filter ตามวันที่
// query: ?date=YYYY-MM-DD (ไม่บังคับ) & limit=100 (สูงสุด 500)
require_once __DIR__ . '/db.php';

$conn = db();
$limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
if ($limit < 1) $limit = 100;
if ($limit > 500) $limit = 500;

if (!empty($_GET['date'])) {
  $date = $_GET['date'];
  $stmt = $conn->prepare(
    'SELECT * FROM logs WHERE DATE(timestamp) = ? ORDER BY id DESC LIMIT ?'
  );
  $stmt->bind_param('si', $date, $limit);
} else {
  $stmt = $conn->prepare('SELECT * FROM logs ORDER BY id DESC LIMIT ?');
  $stmt->bind_param('i', $limit);
}
$stmt->execute();
$res = $stmt->get_result();

$rows = [];
while ($r = $res->fetch_assoc()) {
  $r['id'] = (int) $r['id'];
  $rows[] = $r;
}
respond($rows);
