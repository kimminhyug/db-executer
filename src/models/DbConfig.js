import metadataPool from '../config/database.js';
import { testDatabaseConnection } from '../config/database.js';

/**
 * DB 설정 모델
 */
export class DbConfig {
  /**
   * DB 설정 생성
   * @param {Object} config - DB 설정 정보
   * @returns {Promise<Object>} 생성된 DB 설정
   */
  static async create(config) {
    const { name, host, port, user, password, database, description } = config;

    // 이름 중복 체크
    const existing = await this.findByName(name);
    if (existing) {
      throw new Error('이미 존재하는 설정 이름입니다.');
    }

    // 연결 테스트
    const connectionTest = await testDatabaseConnection({
      host,
      port: port || 5432,
      user,
      password: password || '',
      database,
    });

    if (!connectionTest.success) {
      throw new Error(`데이터베이스 연결 실패: ${connectionTest.message}`);
    }

    // DB 설정 저장
    const result = await metadataPool.query(
      `INSERT INTO db_configs (name, host, port, "user", password, database, description, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING *`,
      [name, host, port || 5432, user, password || '', database, description || null]
    );

    return result.rows[0];
  }

  /**
   * 모든 DB 설정 조회
   * @returns {Promise<Array>} DB 설정 목록
   */
  static async findAll() {
    const result = await metadataPool.query(
      `SELECT id, name, host, port, "user", database, description, created_at, updated_at
       FROM db_configs
       ORDER BY name ASC`
    );
    return result.rows;
  }

  /**
   * ID로 DB 설정 조회
   * @param {number} id - DB 설정 ID
   * @returns {Promise<Object|null>} DB 설정
   */
  static async findById(id) {
    const result = await metadataPool.query(
      `SELECT id, name, host, port, "user", password, database, description, created_at, updated_at
       FROM db_configs WHERE id = $1`,
      [id]
    );
    return result.rows[0] || null;
  }

  /**
   * 이름으로 DB 설정 조회
   * @param {string} name - 설정 이름
   * @returns {Promise<Object|null>} DB 설정
   */
  static async findByName(name) {
    const result = await metadataPool.query(
      `SELECT id, name, host, port, "user", password, database, description, created_at, updated_at
       FROM db_configs WHERE name = $1`,
      [name]
    );
    return result.rows[0] || null;
  }

  /**
   * DB 설정 수정
   * @param {number} id - DB 설정 ID
   * @param {Object} config - 수정할 설정 정보
   * @returns {Promise<Object>} 수정된 DB 설정
   */
  static async update(id, config) {
    const { name, host, port, user, password, database, description } = config;

    // 이름 중복 체크 (자기 자신 제외)
    if (name) {
      const existing = await this.findByName(name);
      if (existing && existing.id !== id) {
        throw new Error('이미 존재하는 설정 이름입니다.');
      }
    }

    // 연결 테스트 (변경된 경우만)
    if (host || port || user || password || database) {
      const current = await this.findById(id);
      if (!current) {
        throw new Error('DB 설정을 찾을 수 없습니다.');
      }

      const testConfig = {
        host: host || current.host,
        port: port || current.port,
        user: user || current.user,
        password: password !== undefined ? password : current.password,
        database: database || current.database,
      };

      const connectionTest = await testDatabaseConnection(testConfig);
      if (!connectionTest.success) {
        throw new Error(`데이터베이스 연결 실패: ${connectionTest.message}`);
      }
    }

    // 업데이트할 필드만 동적으로 구성
    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(name);
    }
    if (host !== undefined) {
      updates.push(`host = $${paramIndex++}`);
      values.push(host);
    }
    if (port !== undefined) {
      updates.push(`port = $${paramIndex++}`);
      values.push(port);
    }
    if (user !== undefined) {
      updates.push(`"user" = $${paramIndex++}`);
      values.push(user);
    }
    if (password !== undefined) {
      updates.push(`password = $${paramIndex++}`);
      values.push(password);
    }
    if (database !== undefined) {
      updates.push(`database = $${paramIndex++}`);
      values.push(database);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(description);
    }

    if (updates.length === 0) {
      return await this.findById(id);
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const result = await metadataPool.query(
      `UPDATE db_configs 
       SET ${updates.join(', ')}
       WHERE id = $${paramIndex}
       RETURNING *`,
      values
    );

    return result.rows[0];
  }

  /**
   * DB 설정 삭제
   * @param {number} id - DB 설정 ID
   * @returns {Promise<boolean>} 삭제 성공 여부
   */
  static async delete(id) {
    const result = await metadataPool.query(
      `DELETE FROM db_configs WHERE id = $1 RETURNING id`,
      [id]
    );
    return result.rows.length > 0;
  }

  /**
   * DB 설정을 작업용 형식으로 변환
   * @param {Object} config - DB 설정
   * @returns {Object} 작업용 DB 설정 (비밀번호 포함)
   */
  static toJobConfig(config) {
    return {
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
    };
  }
}

