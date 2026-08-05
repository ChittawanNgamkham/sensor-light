-- ============================================================
-- schema.sql — โครงสร้างฐานข้อมูล MySQL ของโปรเจกต์ (นำเข้าผ่าน phpMyAdmin)
-- วิธีนำเข้า: phpMyAdmin → แท็บ Import → เลือกไฟล์นี้ → Go
-- หรือคอมมานด์:  C:\xampp\mysql\bin\mysql.exe -u root < schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS sensor_light
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sensor_light;

-- ---- คนที่ 1: Core Detection & Control ----
-- state กลางของระบบ เก็บแถวเดียว (id = 1) ให้ทุกคนอ้างอิงร่วมกัน
CREATE TABLE IF NOT EXISTS device_state (
  id               TINYINT       NOT NULL PRIMARY KEY,
  face_detected    TINYINT(1)    NOT NULL DEFAULT 0,          -- 0/1
  light_on         TINYINT(1)    NOT NULL DEFAULT 0,          -- 0/1
  last_detected_at BIGINT        NULL,                        -- epoch milliseconds
  override_mode    ENUM('auto','on','off') NOT NULL DEFAULT 'auto',
  confidence       FLOAT         NOT NULL DEFAULT 0
);
INSERT IGNORE INTO device_state (id) VALUES (1);

-- ---- คนที่ 2: History & Analytics ----
CREATE TABLE IF NOT EXISTS logs (
  id           INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event        VARCHAR(8)   NOT NULL,                         -- ON | OFF
  triggered_by VARCHAR(16)  NOT NULL,                         -- face | manual | timeout
  method       VARCHAR(16)  NOT NULL DEFAULT 'face',          -- เผื่อขยายในอนาคต
  timestamp    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---- คนที่ 3: Settings (key-value) ----
CREATE TABLE IF NOT EXISTS settings (
  `key`   VARCHAR(64)  NOT NULL PRIMARY KEY,
  `value` VARCHAR(255) NOT NULL
);
INSERT IGNORE INTO settings (`key`, `value`) VALUES
  ('offDelaySeconds', '60'),      -- ค่าเริ่มต้น 1 นาที ตามโจทย์
  ('confidenceThreshold', '0.5');

-- ---- คนที่ 4: Notification & Camera Status ----
CREATE TABLE IF NOT EXISTS notifications (
  id        INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  message   VARCHAR(255) NOT NULL,
  type      VARCHAR(16)  NOT NULL DEFAULT 'info',             -- face | info | warning | error
  timestamp TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
