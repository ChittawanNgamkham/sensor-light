<?php
// getSummary.php — งานคนที่ 2 (History & Analytics)
// สรุปสถิติสำหรับกราฟ: จำนวนครั้งเปิดไฟวันนี้ + รวมเวลาไฟติดวันนี้ + ย้อนหลัง 7 วัน
// (โชว์ SQL: COUNT, GROUP BY, filter ตามวันที่ + จับคู่ ON->OFF หา duration)
require_once __DIR__ . '/db.php';

$conn = db();

// จำนวนครั้งที่เปิดไฟวันนี้
$todayOn = (int) $conn
  ->query("SELECT COUNT(*) AS c FROM logs WHERE event = 'ON' AND DATE(timestamp) = CURDATE()")
  ->fetch_assoc()['c'];

// รวมเวลาไฟติดวันนี้ — จับคู่ ON แล้ว OFF ตามลำดับเวลา
$res = $conn->query(
  "SELECT event, timestamp FROM logs WHERE DATE(timestamp) = CURDATE() ORDER BY id ASC"
);
$totalOnSeconds = 0;
$onAt = null;
while ($e = $res->fetch_assoc()) {
  $t = strtotime($e['timestamp']);
  if ($e['event'] === 'ON' && $onAt === null) {
    $onAt = $t;
  } elseif ($e['event'] === 'OFF' && $onAt !== null) {
    $totalOnSeconds += max(0, $t - $onAt);
    $onAt = null;
  }
}
// ถ้าตอนนี้ไฟยังติดค้างอยู่ (ON ที่ยังไม่มี OFF) นับถึงเวลาปัจจุบัน
if ($onAt !== null) $totalOnSeconds += max(0, time() - $onAt);

// จำนวนครั้งเปิดไฟย้อนหลัง 7 วัน (สำหรับกราฟแท่ง)
$res2 = $conn->query(
  "SELECT DATE(timestamp) AS day, COUNT(*) AS onCount
   FROM logs
   WHERE event = 'ON' AND timestamp >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
   GROUP BY DATE(timestamp)
   ORDER BY day ASC"
);
$perDay = [];
while ($d = $res2->fetch_assoc()) {
  $perDay[] = ['day' => $d['day'], 'onCount' => (int) $d['onCount']];
}

respond([
  'today'  => ['onCount' => $todayOn, 'totalOnSeconds' => (int) round($totalOnSeconds)],
  'perDay' => $perDay,
]);
