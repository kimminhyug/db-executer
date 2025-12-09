# Query Executor Backend

데이터베이스 쿼리 실행 및 트랜잭션 관리 백엔드 서버

## 기능

- 여러 쿼리를 하나의 작업(Job)으로 묶어서 실행
- **여러 데이터베이스 지원** - 작업별로 다른 DB에 연결 가능
- 트랜잭션 지원 (하나의 쿼리 실패 시 전체 롤백)
- 일별 히스토리 관리 및 조회
- 작업 실행 통계 제공
- **보안 기능** - 위험한 SQL 키워드 자동 차단 (DROP, DELETE, TRUNCATE, ALTER 등)

## 설치

```bash
cd backend
npm install
```

## 환경 설정

`.env` 파일을 생성하고 다음 내용을 설정하세요:

```
PORT=3001
DB_HOST=localhost
DB_PORT=5433
DB_USER=postgres
DB_PASSWORD=postgrespassword
DB_NAME=query_executor
```

**참고**: 위 설정은 메타데이터(작업 정보, 히스토리) 저장용 데이터베이스입니다.  
실제 쿼리를 실행할 데이터베이스는 작업 생성 시마다 지정할 수 있습니다.

## 데이터베이스 설정

### 방법 1: Docker Compose 사용 (권장)

Docker Desktop이 설치되어 있다면 가장 간단합니다:

```bash
# Docker Compose로 PostgreSQL 컨테이너들 실행
docker-compose up -d

# 컨테이너 상태 확인
docker-compose ps
```

이렇게 하면:

- 메타데이터 DB: `localhost:5433` (자동으로 스키마 생성됨)
- 테스트 DB 1: `localhost:5434` (샘플 데이터 포함)
- 테스트 DB 2: `localhost:5435` (샘플 데이터 포함)

### 방법 2: 로컬 PostgreSQL 사용

1. PostgreSQL 서버가 실행 중이어야 합니다.
2. 데이터베이스 생성:

```bash
psql -U postgres
CREATE DATABASE query_executor;
\q
```

3. `src/database/schema.sql` 파일을 실행:

```bash
psql -U postgres -d query_executor -f src/database/schema.sql
```

## 실행

```bash
# 개발 모드 (자동 재시작)
npm run dev

# 프로덕션 모드
npm start
```

서버는 기본적으로 `http://localhost:3001`에서 실행됩니다.

## API 엔드포인트

### 작업(Job) 관리

#### 작업 생성

```
POST /api/jobs
Content-Type: application/json

{
  "name": "작업 이름",
  "queries": [
    "SELECT * FROM users",
    "UPDATE users SET status = 'active'"
  ],
  "dbConfig": {
    "host": "localhost",
    "port": 5432,
    "user": "postgres",
    "password": "your_password",
    "database": "your_database"
  }
}
```

**dbConfig 필수 필드**: `host`, `user`, `database`  
**dbConfig 선택 필드**: `port` (기본값: 5432), `password` (기본값: 빈 문자열)

#### 데이터베이스 연결 테스트

```
POST /api/jobs/test-connection
Content-Type: application/json

{
  "dbConfig": {
    "host": "localhost",
    "port": 5432,
    "user": "postgres",
    "password": "your_password",
    "database": "your_database"
  }
}
```

#### 작업 실행

```
POST /api/jobs/:jobId/execute
```

#### 작업 조회

```
GET /api/jobs/:jobId
```

#### 모든 작업 조회

```
GET /api/jobs
```

### 히스토리 관리

#### 특정 날짜의 히스토리 조회

```
GET /api/history/date/2024-01-15
```

#### 날짜 범위로 히스토리 조회

```
GET /api/history/range?startDate=2024-01-01&endDate=2024-01-31
```

#### 최근 N일간의 히스토리 조회

```
GET /api/history/recent?days=7
```

#### 특정 날짜의 통계 조회

```
GET /api/history/stats/2024-01-15
```

### Health Check

```
GET /health
```

## 트랜잭션 동작

- 하나의 작업에 포함된 모든 쿼리는 단일 트랜잭션으로 실행됩니다.
- 하나의 쿼리라도 실패하면 전체 트랜잭션이 롤백됩니다.
- 모든 쿼리가 성공하면 커밋됩니다.

## 보안 기능

### 위험한 SQL 키워드 차단

다음 SQL 키워드를 포함한 쿼리는 자동으로 차단됩니다:

- `DROP` - 테이블/데이터베이스 삭제
- `DELETE` - 데이터 삭제
- `TRUNCATE` - 테이블 데이터 전체 삭제
- `ALTER` - 테이블 구조 변경
- `CREATE` - 새 객체 생성
- `GRANT` / `REVOKE` - 권한 변경

작업 생성 시 쿼리를 검증하여 위험한 키워드가 포함된 경우 400 에러를 반환합니다.

**허용되는 쿼리 예시:**

- `SELECT * FROM users`
- `UPDATE users SET status = 'active' WHERE id = 1`
- `INSERT INTO users (name, email) VALUES ('홍길동', 'hong@example.com')`

**차단되는 쿼리 예시:**

- `DROP TABLE users` ❌
- `DELETE FROM users` ❌
- `TRUNCATE TABLE orders` ❌

## 예제

### 작업 생성 및 실행

```bash
# 1. 데이터베이스 연결 테스트
curl -X POST http://localhost:3001/api/jobs/test-connection \
  -H "Content-Type: application/json" \
  -d '{
    "dbConfig": {
      "host": "localhost",
      "port": 3306,
      "user": "root",
      "password": "your_password",
      "database": "my_database"
    }
  }'

# 2. 작업 생성 (테스트 DB 1에 연결 - Docker 사용 시)
curl -X POST http://localhost:3001/api/jobs \
  -H "Content-Type: application/json" \
  -d '{
    "name": "사용자 업데이트 작업",
    "queries": [
      "SELECT * FROM users WHERE id = 1",
      "UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = 1"
    ],
    "dbConfig": {
      "host": "localhost",
      "port": 5434,
      "user": "postgres",
      "password": "testpassword",
      "database": "test_database_1"
    }
  }'

# 3. 작업 실행 (응답에서 받은 jobId 사용)
curl -X POST http://localhost:3001/api/jobs/{jobId}/execute

# 4. 다른 DB로 또 다른 작업 생성 (테스트 DB 2 - Docker 사용 시)
curl -X POST http://localhost:3001/api/jobs \
  -H "Content-Type: application/json" \
  -d '{
    "name": "다른 DB 작업",
    "queries": [
      "SELECT * FROM products"
    ],
    "dbConfig": {
      "host": "localhost",
      "port": 5435,
      "user": "postgres",
      "password": "testpassword",
      "database": "test_database_2"
    }
  }'

# 5. 히스토리 조회
curl http://localhost:3001/api/history/date/2024-01-15
```

### 여러 데이터베이스 사용

각 작업은 서로 다른 데이터베이스에 연결할 수 있습니다:

- 작업 A: `localhost:5434/test_database_1`
- 작업 B: `localhost:5435/test_database_2`
- 작업 C: `192.168.1.100:5432/production_database`

각 작업의 쿼리는 해당 작업에 지정된 데이터베이스에서 실행됩니다.

## Docker 사용법

### Docker Desktop 설치

Windows에서 Docker를 사용하려면:

1. [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop/) 다운로드 및 설치
2. 설치 후 재시작
3. Docker Desktop 실행

### Docker Compose로 테스트 환경 실행

```bash
# 백엔드 폴더로 이동
cd backend

# Docker Compose로 PostgreSQL 컨테이너들 시작
docker-compose up -d

# 로그 확인
docker-compose logs -f

# 컨테이너 중지
docker-compose down

# 컨테이너와 데이터 모두 삭제
docker-compose down -v
```

Docker Compose를 사용하면 별도로 PostgreSQL을 설치할 필요 없이 바로 테스트할 수 있습니다!
