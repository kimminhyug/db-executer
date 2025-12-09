
-- 상태 타입 생성
CREATE TYPE job_status AS ENUM ('pending', 'running', 'completed', 'failed');
CREATE TYPE query_status AS ENUM ('pending', 'completed', 'failed');

-- 작업(Job) 테이블
CREATE TABLE IF NOT EXISTS jobs (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  db_host VARCHAR(255) NOT NULL,
  db_port INTEGER NOT NULL,
  db_user VARCHAR(255) NOT NULL,
  db_password VARCHAR(255) NOT NULL,
  db_name VARCHAR(255) NOT NULL,
  status job_status DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);

-- 작업 쿼리(Job Query) 테이블
CREATE TABLE IF NOT EXISTS job_queries (
  id SERIAL PRIMARY KEY,
  job_id VARCHAR(36) NOT NULL,
  query_text TEXT NOT NULL,
  sequence_order INTEGER NOT NULL,
  status query_status DEFAULT 'pending',
  executed_at TIMESTAMP NULL,
  result_count INTEGER DEFAULT 0,
  error_message TEXT NULL,
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_job_queries_job_id ON job_queries(job_id);
CREATE INDEX IF NOT EXISTS idx_job_queries_sequence ON job_queries(job_id, sequence_order);

-- DB 설정(DbConfig) 테이블
CREATE TABLE IF NOT EXISTS db_configs (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  host VARCHAR(255) NOT NULL,
  port INTEGER NOT NULL DEFAULT 5432,
  "user" VARCHAR(255) NOT NULL,
  password VARCHAR(255) NOT NULL,
  database VARCHAR(255) NOT NULL,
  description TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_db_configs_name ON db_configs(name);

-- 작업 그룹(Job Group) 테이블
CREATE TABLE IF NOT EXISTS job_groups (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  description TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_job_groups_name ON job_groups(name);

