import pg from 'pg';
import dotenv from 'dotenv';

const { Pool } = pg;
dotenv.config();

// 메타데이터 저장용 데이터베이스 연결 풀 (jobs, job_queries 테이블용)
const metadataPool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'query_executor',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// 동적 데이터베이스 연결 풀 캐시
const poolCache = new Map();

/**
 * 연결 풀 키 생성
 */
const getPoolKey = (config) => {
  return `${config.host}:${config.port}:${config.user}:${config.database}`;
};

/**
 * 동적 데이터베이스 연결 풀 생성 또는 가져오기
 * @param {Object} config - 데이터베이스 연결 설정
 * @returns {Pool} PostgreSQL 연결 풀
 */
export const getDatabasePool = (config) => {
  const { host, port, user, password, database } = config;
  
  if (!host || !user || !database) {
    throw new Error('데이터베이스 연결 정보가 불완전합니다.');
  }

  const poolKey = getPoolKey(config);
  
  // 캐시에 있으면 반환
  if (poolCache.has(poolKey)) {
    return poolCache.get(poolKey);
  }

  // 새 연결 풀 생성
  const pool = new Pool({
    host,
    port: port || 5432,
    user,
    password: password || '',
    database,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  // 캐시에 저장
  poolCache.set(poolKey, pool);
  
  return pool;
};

/**
 * 데이터베이스 연결 테스트
 * @param {Object} config - 데이터베이스 연결 설정 (선택사항)
 * @returns {Promise<boolean>} 연결 성공 여부
 */
export const testConnection = async (config = null) => {
  try {
    const pool = config ? getDatabasePool(config) : metadataPool;
    const client = await pool.connect();
    console.log('Database connected successfully');
    client.release();
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
};

/**
 * 특정 데이터베이스 연결 테스트
 * @param {Object} config - 데이터베이스 연결 설정
 * @returns {Promise<Object>} 연결 테스트 결과
 */
export const testDatabaseConnection = async (config) => {
  try {
    const pool = getDatabasePool(config);
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    return { success: true, message: '연결 성공' };
  } catch (error) {
    return { success: false, message: error.message };
  }
};

// 메타데이터 저장용 풀 export
export default metadataPool;
