import { v4 as uuidv4 } from "uuid";
import metadataPool, { getDatabasePool } from "../config/database.js";

/**
 * 작업(Job) 모델
 * 하나의 작업은 여러 쿼리를 포함할 수 있으며, 트랜잭션으로 관리됩니다.
 * 각 작업은 특정 데이터베이스에 연결됩니다.
 */
export class Job {
  /**
   * 새 작업 생성
   * @param {string} name - 작업 이름
   * @param {Array<string>} queries - 실행할 쿼리 배열
   * @param {Object} dbConfig - 데이터베이스 연결 설정
   * @returns {Promise<Object>} 생성된 작업 정보
   */
  static async create(name, queries, dbConfig, groupId = null) {
    const jobId = uuidv4();
    const client = await metadataPool.connect();

    try {
      await client.query("BEGIN");

      // 작업 메타데이터 저장 (DB 연결 정보 포함)
      await client.query(
        `INSERT INTO jobs (id, name, db_host, db_port, db_user, db_password, db_name, group_id, status, created_at) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', CURRENT_TIMESTAMP)`,
        [
          jobId,
          name,
          dbConfig.host,
          dbConfig.port || 5432,
          dbConfig.user,
          dbConfig.password || "",
          dbConfig.database,
          groupId,
        ]
      );

      // 쿼리들 저장
      const queryPromises = queries.map((query, index) => {
        return client.query(
          `INSERT INTO job_queries (job_id, query_text, sequence_order, status) 
           VALUES ($1, $2, $3, 'pending')`,
          [jobId, query, index]
        );
      });

      await Promise.all(queryPromises);
      await client.query("COMMIT");

      return {
        id: jobId,
        name,
        dbConfig: {
          host: dbConfig.host,
          port: dbConfig.port || 5432,
          user: dbConfig.user,
          database: dbConfig.database,
        },
        status: "pending",
        queries: queries.map((q, i) => ({
          query: q,
          sequence: i,
          status: "pending",
        })),
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * 작업 실행 (트랜잭션으로 모든 쿼리 실행)
   * @param {string} jobId - 작업 ID
   * @param {Array<string>} overrideQueries - 치환된 쿼리 배열 (선택사항, 제공 시 이 쿼리로 실행)
   * @returns {Promise<Object>} 실행 결과
   */
  static async execute(jobId, overrideQueries = null) {
    const metadataClient = await metadataPool.connect();

    try {
      // 작업 정보 가져오기 (DB 연결 정보 포함)
      const jobResult = await metadataClient.query(
        `SELECT * FROM jobs WHERE id = $1`,
        [jobId]
      );

      if (jobResult.rows.length === 0) {
        throw new Error("작업을 찾을 수 없습니다.");
      }

      const job = jobResult.rows[0];

      // 작업 상태를 'running'으로 변경
      await metadataClient.query(
        `UPDATE jobs SET status = 'running', started_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [jobId]
      );

      // 작업의 모든 쿼리 가져오기 (또는 overrideQueries 사용)
      let queriesToExecute;
      let originalQueriesMap = null; // sequence_order -> 원본 쿼리 ID 매핑

      if (
        overrideQueries &&
        Array.isArray(overrideQueries) &&
        overrideQueries.length > 0
      ) {
        // 원본 쿼리 ID를 가져와서 매핑
        const originalQueriesResult = await metadataClient.query(
          `SELECT id, query_text, sequence_order 
           FROM job_queries 
           WHERE job_id = $1 
           ORDER BY sequence_order ASC`,
          [jobId]
        );

        originalQueriesMap = new Map();
        originalQueriesResult.rows.forEach((q) => {
          originalQueriesMap.set(q.sequence_order, q.id);
        });

        // 프론트엔드에서 치환된 쿼리 사용 (원본 ID 포함)
        queriesToExecute = overrideQueries.map((query, index) => ({
          id: originalQueriesMap.get(index) || `temp_${index}`, // 원본 ID 사용, 없으면 temp
          query_text: query,
          sequence_order: index,
        }));
      } else {
        // DB에 저장된 쿼리 사용
        const queriesResult = await metadataClient.query(
          `SELECT id, query_text, sequence_order 
           FROM job_queries 
           WHERE job_id = $1 
           ORDER BY sequence_order ASC`,
          [jobId]
        );
        queriesToExecute = queriesResult.rows;
      }

      // 작업에 지정된 데이터베이스에 연결
      const dbConfig = {
        host: job.db_host,
        port: job.db_port,
        user: job.db_user,
        password: job.db_password,
        database: job.db_name,
      };

      const dbPool = getDatabasePool(dbConfig);
      const dbClient = await dbPool.connect();

      const results = [];
      let hasError = false;
      let errorMessage = "";

      try {
        await dbClient.query("BEGIN");

        // 각 쿼리 순차 실행
        for (const query of queriesToExecute) {
          console.log(
            `쿼리 실행 시작: ID=${query.id}, sequence=${query.sequence_order}`
          );
          try {
            const queryResult = await dbClient.query(query.query_text);
            console.log(
              `쿼리 실행 성공: ID=${query.id}, rowCount=${
                queryResult.rowCount || 0
              }`
            );

            // 쿼리 실행 결과를 메타데이터 DB에 저장
            // overrideQueries를 사용할 때도 원본 쿼리 ID를 사용하므로 항상 업데이트 가능
            const isTempQuery =
              typeof query.id === "string" && query.id.startsWith("temp_");
            if (!isTempQuery) {
              try {
                console.log(
                  `쿼리 상태 업데이트 시도: ID=${
                    query.id
                  }, 타입=${typeof query.id}`
                );
                const updateResult = await metadataClient.query(
                  `UPDATE job_queries 
                   SET status = 'completed', 
                       executed_at = CURRENT_TIMESTAMP,
                       result_count = $1
                   WHERE id = $2`,
                  [queryResult.rowCount || 0, query.id]
                );
                console.log(
                  `쿼리 상태 업데이트 결과: ID=${query.id}, rowCount=${updateResult.rowCount}`
                );
                if (updateResult.rowCount === 0) {
                  console.warn(
                    `쿼리 ${query.id} 상태 업데이트 실패: 해당 ID의 쿼리를 찾을 수 없습니다.`
                  );
                }
              } catch (updateError) {
                console.error(
                  `쿼리 ${query.id} 상태 업데이트 실패:`,
                  updateError
                );
              }
            } else {
              console.log(
                `쿼리 ${query.id}는 temp 쿼리이므로 상태 업데이트를 건너뜁니다.`
              );
            }

            results.push({
              queryId: query.id,
              query: query.query_text,
              sequence: query.sequence_order,
              status: "completed",
              resultCount: queryResult.rowCount || 0,
              data: queryResult.rows,
            });
          } catch (error) {
            console.error(
              `쿼리 실행 실패: ID=${query.id}, error=${error.message}`
            );
            hasError = true;
            errorMessage = error.message;

            // 쿼리 실행 실패 기록
            // overrideQueries를 사용할 때도 원본 쿼리 ID를 사용하므로 항상 업데이트 가능
            const isTempQuery =
              typeof query.id === "string" && query.id.startsWith("temp_");
            console.log(
              `쿼리 에러 업데이트 체크: isTempQuery=${isTempQuery}, query.id=${
                query.id
              }, 타입=${typeof query.id}`
            );
            if (!isTempQuery) {
              try {
                console.log(`쿼리 에러 상태 업데이트 시도: ID=${query.id}`);
                const updateResult = await metadataClient.query(
                  `UPDATE job_queries 
                   SET status = 'failed', 
                       executed_at = CURRENT_TIMESTAMP,
                       error_message = $1
                   WHERE id = $2`,
                  [error.message, query.id]
                );
                console.log(
                  `쿼리 ${query.id} 에러 메시지 업데이트:`,
                  updateResult.rowCount > 0 ? "성공" : "실패 (행 없음)"
                );
              } catch (updateError) {
                console.error(
                  `쿼리 ${query.id} 에러 메시지 업데이트 실패:`,
                  updateError
                );
                console.error("쿼리 ID:", query.id, "타입:", typeof query.id);
              }
            } else {
              console.log(
                `쿼리 ${query.id}는 temp 쿼리이므로 상태 업데이트를 건너뜁니다.`
              );
            }

            results.push({
              queryId: query.id,
              query: query.query_text,
              sequence: query.sequence_order,
              status: "failed",
              error: error.message,
            });

            // 트랜잭션 롤백
            await dbClient.query("ROLLBACK");
            break;
          }
        }

        // 모든 쿼리 성공 시 커밋
        if (!hasError) {
          await dbClient.query("COMMIT");

          // 작업 상태를 'completed'로 변경
          try {
            await metadataClient.query(
              `UPDATE jobs SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = $1`,
              [jobId]
            );
          } catch (updateError) {
            console.error("작업 상태 업데이트 실패:", updateError);
          }

          return {
            jobId,
            status: "completed",
            message: "All queries executed successfully",
            results,
          };
        } else {
          // 작업 상태를 'failed'로 변경
          try {
            await metadataClient.query(
              `UPDATE jobs SET status = 'failed', completed_at = CURRENT_TIMESTAMP WHERE id = $1`,
              [jobId]
            );
          } catch (updateError) {
            console.error("작업 상태 업데이트 실패:", updateError);
          }

          return {
            jobId,
            status: "failed",
            message: `Query execution failed: ${errorMessage}`,
            results,
          };
        }
      } catch (error) {
        await dbClient.query("ROLLBACK");

        // 에러 발생 시에도 작업 상태를 'failed'로 변경
        try {
          await metadataClient.query(
            `UPDATE jobs SET status = 'failed', completed_at = CURRENT_TIMESTAMP WHERE id = $1`,
            [jobId]
          );
        } catch (updateError) {
          console.error("작업 상태 업데이트 실패:", updateError);
        }

        throw error;
      } finally {
        dbClient.release();
      }
    } catch (error) {
      // 작업 상태를 'failed'로 변경
      try {
        await metadataClient.query(
          `UPDATE jobs SET status = 'failed', completed_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [jobId]
        );
      } catch (updateError) {
        console.error("작업 상태 업데이트 실패:", updateError);
      }
      throw error;
    } finally {
      metadataClient.release();
    }
  }

  /**
   * 작업 조회
   * @param {string} jobId - 작업 ID
   * @returns {Promise<Object>} 작업 정보
   */
  static async findById(jobId) {
    const jobResult = await metadataPool.query(
      `SELECT * FROM jobs WHERE id = $1`,
      [jobId]
    );

    if (jobResult.rows.length === 0) {
      return null;
    }

    const queriesResult = await metadataPool.query(
      `SELECT * FROM job_queries WHERE job_id = $1 ORDER BY sequence_order ASC`,
      [jobId]
    );

    const job = jobResult.rows[0];
    return {
      ...job,
      dbConfig: {
        host: job.db_host,
        port: job.db_port,
        user: job.db_user,
        database: job.db_name,
      },
      queries: queriesResult.rows,
    };
  }

  /**
   * 모든 작업 조회
   * @param {number} limit - 페이지당 항목 수
   * @param {number} offset - 오프셋
   * @param {number} groupId - 그룹 ID 필터 (선택)
   * @returns {Promise<Object>} 작업 목록 및 총 개수
   */
  static async findAll(limit = 50, offset = 0, groupId = null) {
    let query = `SELECT * FROM jobs WHERE 1=1`;
    const params = [];
    let paramIndex = 1;

    if (groupId !== null) {
      query += ` AND group_id = $${paramIndex}`;
      params.push(groupId);
      paramIndex++;
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${
      paramIndex + 1
    }`;
    params.push(limit, offset);

    const result = await metadataPool.query(query, params);

    // 총 개수 조회
    let countQuery = `SELECT COUNT(*) as total FROM jobs WHERE 1=1`;
    const countParams = [];
    if (groupId !== null) {
      countQuery += ` AND group_id = $1`;
      countParams.push(groupId);
    }
    const countResult = await metadataPool.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);

    return {
      jobs: result.rows.map((job) => ({
        ...job,
        dbConfig: {
          host: job.db_host,
          port: job.db_port,
          user: job.db_user,
          database: job.db_name,
        },
      })),
      total,
      limit,
      offset,
    };
  }

  /**
   * 작업 수정
   * @param {string} jobId - 작업 ID
   * @param {string} name - 새 이름
   * @param {Array<string>} queries - 새 쿼리 배열
   * @param {Object} dbConfig - 새 DB 설정
   * @param {number} groupId - 그룹 ID (선택)
   * @returns {Promise<Object>} 수정된 작업 정보
   */
  static async update(jobId, name, queries, dbConfig, groupId = null) {
    const client = await metadataPool.connect();

    try {
      await client.query("BEGIN");

      // 작업 정보 업데이트
      await client.query(
        `UPDATE jobs 
         SET name = $1, 
             db_host = $2, 
             db_port = $3, 
             db_user = $4, 
             db_password = $5, 
             db_name = $6,
             group_id = $7,
             status = 'pending'
         WHERE id = $8`,
        [
          name,
          dbConfig.host,
          dbConfig.port || 5432,
          dbConfig.user,
          dbConfig.password || "",
          dbConfig.database,
          groupId,
          jobId,
        ]
      );

      // 기존 쿼리 삭제
      await client.query(`DELETE FROM job_queries WHERE job_id = $1`, [jobId]);

      // 새 쿼리 추가
      const queryPromises = queries.map((query, index) => {
        return client.query(
          `INSERT INTO job_queries (job_id, query_text, sequence_order, status) 
           VALUES ($1, $2, $3, 'pending')`,
          [jobId, query, index]
        );
      });

      await Promise.all(queryPromises);
      await client.query("COMMIT");

      return await this.findById(jobId);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * 작업 삭제
   * @param {string} jobId - 작업 ID
   * @returns {Promise<boolean>} 삭제 성공 여부
   */
  static async delete(jobId) {
    const result = await metadataPool.query(`DELETE FROM jobs WHERE id = $1`, [
      jobId,
    ]);
    return result.rowCount > 0;
  }

  /**
   * 작업 롤백 (실행된 작업의 트랜잭션 롤백)
   * 주의: 이미 실행된 작업의 경우 실제 DB에 롤백을 수행할 수 없으므로,
   * 이 메서드는 실행 전 상태로 되돌리는 것이 아니라 상태만 초기화합니다.
   * @param {string} jobId - 작업 ID
   * @returns {Promise<Object>} 롤백 결과
   */
  static async rollback(jobId) {
    const client = await metadataPool.connect();

    try {
      await client.query("BEGIN");

      // 작업 상태를 pending으로 변경
      await client.query(
        `UPDATE jobs 
         SET status = 'pending', 
             started_at = NULL, 
             completed_at = NULL
         WHERE id = $1`,
        [jobId]
      );

      // 모든 쿼리 상태를 pending으로 변경
      await client.query(
        `UPDATE job_queries 
         SET status = 'pending', 
             executed_at = NULL, 
             result_count = 0, 
             error_message = NULL
         WHERE job_id = $1`,
        [jobId]
      );

      await client.query("COMMIT");

      return {
        jobId,
        message: "작업이 초기 상태로 되돌려졌습니다.",
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
