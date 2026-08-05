<?php
// getStatus.php — งานคนที่ 1
// คืนสถานะไฟ/ใบหน้าปัจจุบัน + คำนวณ "ปิดไฟเมื่อครบ delay" ให้ตอนถูกเรียก
// (แอปเรียกไฟล์นี้ทุก 1-2 วิ เพื่อ refresh สถานะแบบเรียลไทม์)
require_once __DIR__ . '/core_light.php';

$conn = db();
$st = read_state($conn);

// ตรวจว่าถึงเวลาต้องปิดไฟหรือยัง (auto-off)
apply_decision($conn, $st);

respond(status_json($conn, $st));
