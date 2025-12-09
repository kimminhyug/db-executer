-- 테스트용 샘플 데이터베이스 1
-- 사용자 테이블
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_login TIMESTAMP NULL
);

-- 샘플 데이터 삽입
INSERT INTO users (name, email, status) VALUES
  ('홍길동', 'hong@example.com', 'active'),
  ('김철수', 'kim@example.com', 'active'),
  ('이영희', 'lee@example.com', 'inactive'),
  ('박민수', 'park@example.com', 'active')
ON CONFLICT (email) DO NOTHING;

-- 주문 테이블
CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  product_name VARCHAR(100) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 샘플 주문 데이터
INSERT INTO orders (user_id, product_name, amount) VALUES
  (1, '노트북', 1500000.00),
  (1, '마우스', 50000.00),
  (2, '키보드', 120000.00),
  (3, '모니터', 300000.00)
ON CONFLICT DO NOTHING;
