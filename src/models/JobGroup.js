import metadataPool from "../config/database.js";

/**
 * 작업 그룹 모델
 */
export class JobGroup {
  /**
   * 새 작업 그룹 생성
   * @param {string} name - 그룹 이름
   * @param {string} description - 설명 (선택)
   * @returns {Promise<Object>} 생성된 그룹 정보
   */
  static async create(name, description = null) {
    const result = await metadataPool.query(
      `INSERT INTO job_groups (name, description, created_at, updated_at)
       VALUES ($1, $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING *`,
      [name, description]
    );

    return result.rows[0];
  }

  /**
   * 작업 그룹 조회
   * @param {number} id - 그룹 ID
   * @returns {Promise<Object|null>} 그룹 정보
   */
  static async findById(id) {
    const result = await metadataPool.query(
      `SELECT * FROM job_groups WHERE id = $1`,
      [id]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * 모든 작업 그룹 조회
   * @returns {Promise<Array>} 그룹 목록
   */
  static async findAll() {
    const result = await metadataPool.query(
      `SELECT 
        jg.*,
        COUNT(j.id) as job_count
       FROM job_groups jg
       LEFT JOIN jobs j ON j.group_id = jg.id
       GROUP BY jg.id
       ORDER BY jg.created_at DESC`
    );

    return result.rows;
  }

  /**
   * 작업 그룹 수정
   * @param {number} id - 그룹 ID
   * @param {string} name - 새 이름
   * @param {string} description - 새 설명
   * @returns {Promise<Object>} 수정된 그룹 정보
   */
  static async update(id, name, description = null) {
    const result = await metadataPool.query(
      `UPDATE job_groups 
       SET name = $1, description = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [name, description, id]
    );

    if (result.rows.length === 0) {
      throw new Error("작업 그룹을 찾을 수 없습니다.");
    }

    return result.rows[0];
  }

  /**
   * 작업 그룹 삭제
   * @param {number} id - 그룹 ID
   * @returns {Promise<boolean>} 삭제 성공 여부
   */
  static async delete(id) {
    const result = await metadataPool.query(
      `DELETE FROM job_groups WHERE id = $1`,
      [id]
    );

    return result.rowCount > 0;
  }
}
