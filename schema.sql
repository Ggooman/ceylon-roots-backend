-- ============================================
-- CEYLON ROOTS — MySQL Database Schema
-- HOW TO USE:
-- 1. Open MySQL Workbench
-- 2. Click File → Open SQL Script → select this file
-- 3. Press the lightning bolt ⚡ button to run it
-- ============================================

-- Create the database
CREATE DATABASE IF NOT EXISTS ceylon_roots;
USE ceylon_roots;

-- ============================================
-- TABLE 1: customers
-- ============================================
CREATE TABLE IF NOT EXISTS customers (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL,
  phone         VARCHAR(30),
  address1      VARCHAR(255),
  address2      VARCHAR(255),
  city          VARCHAR(100),
  postal_code   VARCHAR(20),
  country       VARCHAR(100) DEFAULT 'Singapore',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email (email)
);

-- ============================================
-- TABLE 2: users (login accounts)
-- *** THIS WAS MISSING — causes "Something went wrong" on register ***
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  first_name     VARCHAR(100) NOT NULL,
  last_name      VARCHAR(100) NOT NULL,
  email          VARCHAR(255) NOT NULL UNIQUE,
  phone          VARCHAR(30),
  password_hash  VARCHAR(255) NOT NULL,
  password_salt  VARCHAR(64)  NOT NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email (email)
);

-- ============================================
-- TABLE 3: products
-- ============================================
CREATE TABLE IF NOT EXISTS products (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  product_key   VARCHAR(50) NOT NULL UNIQUE,
  name          VARCHAR(150) NOT NULL,
  description   TEXT,
  origin        VARCHAR(150),
  price_sgd     DECIMAL(10,2) NOT NULL,
  price_usd     DECIMAL(10,2) NOT NULL,
  weight_grams  INT,
  stock         INT DEFAULT 100,
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- TABLE 4: orders
-- ============================================
CREATE TABLE IF NOT EXISTS orders (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  order_ref       VARCHAR(50) NOT NULL UNIQUE,
  customer_id     INT NOT NULL,
  currency        VARCHAR(10) DEFAULT 'SGD',
  subtotal        DECIMAL(10,2) NOT NULL,
  shipping_cost   DECIMAL(10,2) DEFAULT 0.00,
  total           DECIMAL(10,2) NOT NULL,
  payment_method  VARCHAR(50),
  stripe_payment_id VARCHAR(255),
  status          VARCHAR(50) DEFAULT 'pending',
  notes           TEXT,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- ============================================
-- TABLE 5: order_items
-- ============================================
CREATE TABLE IF NOT EXISTS order_items (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT NOT NULL,
  product_key   VARCHAR(50) NOT NULL,
  product_name  VARCHAR(150) NOT NULL,
  quantity      INT NOT NULL DEFAULT 1,
  price_sgd     DECIMAL(10,2) NOT NULL,
  price_usd     DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id)
);

-- ============================================
-- TABLE 6: payments
-- ============================================
CREATE TABLE IF NOT EXISTS payments (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  order_id            INT NOT NULL,
  stripe_payment_id   VARCHAR(255),
  payment_method      VARCHAR(50),
  currency            VARCHAR(10),
  amount              DECIMAL(10,2) NOT NULL,
  status              VARCHAR(50) DEFAULT 'pending',
  paid_at             TIMESTAMP NULL,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id)
);

-- ============================================
-- SEED: Insert your 5 products
-- ============================================
INSERT IGNORE INTO products (product_key, name, description, origin, price_sgd, price_usd, weight_grams) VALUES
('cinnamon',    'Ceylon Cinnamon', 'True cinnamon — delicate, sweet and complex. World\'s finest from the forests of Ceylon.', 'Highland, Sri Lanka',          16.90, 12.50, 100),
('blackpepper', 'Black Pepper',    'Bold and aromatic. Sun-dried Ceylonese black pepper with a deep, complex heat.',            'Southern Province, Sri Lanka',  9.90,  7.30, 100),
('whitepepper', 'White Pepper',    'Milder and more refined than black pepper, with a clean, sharp heat.',                      'Southern Province, Sri Lanka', 11.90,  8.80, 100),
('cardamom',    'Cardamom',        'Floral, citrusy and intensely fragrant. Harvested fresh from the misty hills of Kandy.',    'Kandy, Sri Lanka',             14.90, 11.00,  50),
('ceylontea',   'Ceylon Tea',      'Bright, golden and full-bodied. Grown at altitude in the world-famous tea country.',        'Nuwara Eliya, Sri Lanka',      18.90, 14.00, 200);

-- ============================================
-- Verify everything was created correctly
-- ============================================
SHOW TABLES;
SELECT * FROM products;