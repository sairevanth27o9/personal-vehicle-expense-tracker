CREATE DATABASE IF NOT EXISTS expense_tracker
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE expense_tracker;

-- The Flask SQLAlchemy models create these tables automatically.
-- This SQL documents the intended relationships for MySQL.

CREATE TABLE users (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categories (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(60) NOT NULL UNIQUE,
  category_type ENUM('personal') NOT NULL DEFAULT 'personal'
);

CREATE TABLE vehicles (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  make VARCHAR(80),
  model VARCHAR(80),
  year SMALLINT,
  fuel_type VARCHAR(30) DEFAULT 'Gasoline'
);

CREATE TABLE personal_expenses (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NULL,
  amount DECIMAL(10,2) NOT NULL,
  category VARCHAR(60) NOT NULL,
  description VARCHAR(255),
  spent_on DATE NOT NULL,
  payment_method VARCHAR(40),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE odometer_readings (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  vehicle_id BIGINT NOT NULL,
  reading BIGINT UNSIGNED NOT NULL,
  recorded_on DATE NOT NULL,
  note VARCHAR(255),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
);

CREATE TABLE fuel_records (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  vehicle_id BIGINT NOT NULL,
  purchased_on DATE NOT NULL,
  odometer BIGINT UNSIGNED NOT NULL,
  gallons DECIMAL(8,3) NOT NULL,
  price_per_gallon DECIMAL(8,3) NOT NULL,
  total_cost DECIMAL(10,2) NOT NULL,
  is_full_tank BOOLEAN NOT NULL DEFAULT FALSE,
  station VARCHAR(100),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
);

CREATE TABLE service_records (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  vehicle_id BIGINT NOT NULL,
  serviced_on DATE NOT NULL,
  service_type VARCHAR(80) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  odometer BIGINT UNSIGNED NULL,
  notes VARCHAR(255),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
);

CREATE TABLE budgets (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NULL,
  month CHAR(7) NOT NULL,
  category VARCHAR(60) NOT NULL,
  limit_amount DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
