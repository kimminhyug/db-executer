-- 테스트용 샘플 데이터베이스 2
-- 제품 테이블
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  stock INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 샘플 제품 데이터 삽입
INSERT INTO products (name, category, price, stock) VALUES
  ('아이폰 15', '스마트폰', 1200000.00, 50),
  ('갤럭시 S24', '스마트폰', 1100000.00, 30),
  ('맥북 프로', '노트북', 2500000.00, 20),
  ('아이패드', '태블릿', 800000.00, 40),
  ('에어팟 프로', '이어폰', 350000.00, 100)
ON CONFLICT DO NOTHING;

-- 카테고리 테이블
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,
  description TEXT
);

-- 샘플 카테고리 데이터
INSERT INTO categories (name, description) VALUES
  ('스마트폰', '스마트폰 제품'),
  ('노트북', '노트북 제품'),
  ('태블릿', '태블릿 제품'),
  ('이어폰', '이어폰 제품')
ON CONFLICT (name) DO NOTHING;
