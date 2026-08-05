<?php
// ============================================================
// db.php — การเชื่อมต่อ MySQL + ตัวช่วยกลาง (โครงสร้างพื้นฐาน)
// ทุกไฟล์ API จะ require ไฟล์นี้ก่อน  (เทียบได้กับ "หน้า index กลาง" — ไม่ใช่ผลงานของใครคนเดียว)
// ตั้งค่าตามค่าเริ่มต้นของ XAMPP: user = root, password = ว่าง
// ============================================================

const DB_HOST = '127.0.0.1';
const DB_USER = 'root';
const DB_PASS = '';
const DB_NAME = 'sensor_light';

// อนุญาตให้แอป Expo (คนละเครื่อง/คนละพอร์ต) เรียกข้ามโดเมนได้ + ตอบเป็น JSON
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

// เบราว์เซอร์จะยิง OPTIONS มาถามก่อน (preflight) — ตอบ 200 แล้วจบ
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(200);
  exit;
}

// เปิดการเชื่อมต่อ MySQL (mysqli) — คืน object $conn
function db(): mysqli {
  $conn = @new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
  if ($conn->connect_errno) {
    http_response_code(500);
    echo json_encode(
      ['error' => 'เชื่อมต่อฐานข้อมูลไม่ได้ — เปิด MySQL ใน XAMPP แล้วนำเข้า schema.sql หรือยัง? (' . $conn->connect_error . ')'],
      JSON_UNESCAPED_UNICODE
    );
    exit;
  }
  $conn->set_charset('utf8mb4');
  return $conn;
}

// อ่าน body ที่ส่งมาแบบ JSON (สำหรับ POST)
function body_json(): array {
  $raw = file_get_contents('php://input');
  $data = json_decode($raw, true);
  return is_array($data) ? $data : [];
}

// ส่งผลลัพธ์เป็น JSON แล้วจบ request
function respond($data): void {
  echo json_encode($data, JSON_UNESCAPED_UNICODE);
  exit;
}

// ส่ง error พร้อม HTTP status
function fail(string $msg, int $code = 400): void {
  http_response_code($code);
  echo json_encode(['error' => $msg], JSON_UNESCAPED_UNICODE);
  exit;
}

// เวลาปัจจุบันเป็น millisecond (ให้ตรงกับ Date.now() ฝั่ง JS)
function now_ms(): int {
  return (int) round(microtime(true) * 1000);
}
