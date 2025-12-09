import metadataPool from '../config/database.js';

/**
 * 히스토리 모델
 * 일별로 작업 실행 이력을 관리합니다.
 */
export class History {
  /**
   * 특정 날짜의 작업 히스토리 조회
   * @param {string} date - 날짜 (YYYY-MM-DD 형식)
   * @returns {Promise<Array>} 해당 날짜의 작업 목록
   */
  static async findByDate(date) {
    const result = await metadataPool.query(
      `SELECT 
        j.*,
        COUNT(jq.id) as query_count,
        SUM(CASE WHEN jq.status = 'completed' THEN 1 ELSE 0 END) as completed_queries,
        SUM(CASE WHEN jq.status = 'failed' THEN 1 ELSE 0 END) as failed_queries
       FROM jobs j
       LEFT JOIN job_queries jq ON j.id = jq.job_id
       WHERE DATE(j.created_at) = $1
       GROUP BY j.id
       ORDER BY j.created_at DESC`,
      [date]
    );

    // 각 작업의 쿼리 상세 정보 포함
    const jobsWithQueries = await Promise.all(
      result.rows.map(async (job) => {
        const queriesResult = await metadataPool.query(
          `SELECT * FROM job_queries 
           WHERE job_id = $1 
           ORDER BY sequence_order ASC`,
          [job.id]
        );
        return {
          ...job,
          queries: queriesResult.rows
        };
      })
    );

    return jobsWithQueries;
  }

  /**
   * 날짜 범위로 히스토리 조회
   * @param {string} startDate - 시작 날짜 (YYYY-MM-DD)
   * @param {string} endDate - 종료 날짜 (YYYY-MM-DD)
   * @returns {Promise<Array>} 작업 목록
   */
  static async findByDateRange(startDate, endDate) {
    const result = await metadataPool.query(
      `SELECT 
        j.*,
        COUNT(jq.id) as query_count,
        SUM(CASE WHEN jq.status = 'completed' THEN 1 ELSE 0 END) as completed_queries,
        SUM(CASE WHEN jq.status = 'failed' THEN 1 ELSE 0 END) as failed_queries
       FROM jobs j
       LEFT JOIN job_queries jq ON j.id = jq.job_id
       WHERE DATE(j.created_at) BETWEEN $1 AND $2
       GROUP BY j.id
       ORDER BY j.created_at DESC`,
      [startDate, endDate]
    );

    return result.rows;
  }

  /**
   * 최근 N일간의 히스토리 조회
   * @param {number} days - 일수
   * @returns {Promise<Array>} 작업 목록
   */
  static async findRecent(days = 7) {
    const result = await metadataPool.query(
      `SELECT 
        j.*,
        COUNT(jq.id) as query_count,
        SUM(CASE WHEN jq.status = 'completed' THEN 1 ELSE 0 END) as completed_queries,
        SUM(CASE WHEN jq.status = 'failed' THEN 1 ELSE 0 END) as failed_queries
       FROM jobs j
       LEFT JOIN job_queries jq ON j.id = jq.job_id
       WHERE j.created_at >= CURRENT_TIMESTAMP - INTERVAL '${days} days'
       GROUP BY j.id
       ORDER BY j.created_at DESC`
    );

    return result.rows;
  }

  /**
   * 일별 통계 조회
   * @param {string} date - 날짜 (YYYY-MM-DD)
   * @returns {Promise<Object>} 통계 정보
   */
  static async getDailyStats(date) {
    const result = await metadataPool.query(
      `SELECT 
        COUNT(DISTINCT j.id) as total_jobs,
        SUM(CASE WHEN j.status = 'completed' THEN 1 ELSE 0 END) as completed_jobs,
        SUM(CASE WHEN j.status = 'failed' THEN 1 ELSE 0 END) as failed_jobs,
        SUM(CASE WHEN j.status = 'running' THEN 1 ELSE 0 END) as running_jobs,
        COUNT(jq.id) as total_queries,
        SUM(CASE WHEN jq.status = 'completed' THEN 1 ELSE 0 END) as completed_queries,
        SUM(CASE WHEN jq.status = 'failed' THEN 1 ELSE 0 END) as failed_queries
       FROM jobs j
       LEFT JOIN job_queries jq ON j.id = jq.job_id
       WHERE DATE(j.created_at) = $1`,
      [date]
    );

    return result.rows[0] || {
      total_jobs: 0,
      completed_jobs: 0,
      failed_jobs: 0,
      running_jobs: 0,
      total_queries: 0,
      completed_queries: 0,
      failed_queries: 0
    };
  }
}
