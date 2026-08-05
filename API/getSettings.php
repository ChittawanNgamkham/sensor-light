<?php
// getSettings.php — งานคนที่ 3 (Settings)
// คืนค่าตั้งค่าทั้งหมดแบบ key-value
require_once __DIR__ . '/db.php';

$conn = db();
$res = $conn->query('SELECT `key`, `value` FROM settings ORDER BY `key`');

$rows = [];
while ($r = $res->fetch_assoc()) {
  $rows[] = $r;
}
respond($rows);
