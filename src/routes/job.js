import express from "express";
import { testDatabaseConnection } from "../config/database.js";
import { Job } from "../models/Job.js";
import { validateQueries } from "../utils/queryValidator.js";

export const jobRouter = express.Router();

/**
 * POST /api/jobs
 * 새 작업 생성
 * Body: { name, queries, dbConfig: { host, port, user, password, database } }
 */
jobRouter.post("/", async (req, res) => {
  try {
    const { name, queries, dbConfig } = req.body;

    if (!name || !queries || !Array.isArray(queries) || queries.length === 0) {
      return res.status(400).json({
        error: "작업 이름과 쿼리 배열이 필요합니다.",
      });
    }

    if (!dbConfig || !dbConfig.host || !dbConfig.user || !dbConfig.database) {
      return res.status(400).json({
        error:
          "데이터베이스 연결 정보가 필요합니다. (host, user, database 필수)",
      });
    }

    // 쿼리 검증 (위험한 SQL 키워드 차단)
    const validation = validateQueries(queries);
    if (!validation.valid) {
      return res.status(400).json({
        error: "쿼리 검증 실패",
        details: validation.errors,
      });
    }

    // 데이터베이스 연결 테스트
    const connectionTest = await testDatabaseConnection(dbConfig);
    if (!connectionTest.success) {
      return res.status(400).json({
        error: "데이터베이스 연결에 실패했습니다.",
        message: connectionTest.message,
      });
    }

    const groupId = req.body.groupId ? parseInt(req.body.groupId) : null;
    const job = await Job.create(name, queries, dbConfig, groupId);
    res.status(201).json(job);
  } catch (error) {
    console.error("작업 생성 실패:", error);
    res.status(500).json({
      error: "작업 생성에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * POST /api/jobs/test-connection
 * 데이터베이스 연결 테스트
 */
jobRouter.post("/test-connection", async (req, res) => {
  try {
    const { dbConfig } = req.body;

    if (!dbConfig || !dbConfig.host || !dbConfig.user || !dbConfig.database) {
      return res.status(400).json({
        error:
          "데이터베이스 연결 정보가 필요합니다. (host, user, database 필수)",
      });
    }

    const result = await testDatabaseConnection(dbConfig);
    res.json(result);
  } catch (error) {
    console.error("연결 테스트 실패:", error);
    res.status(500).json({
      error: "연결 테스트에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * POST /api/jobs/:jobId/execute
 * 작업 실행
 * Body: { queries?: string[] } - 치환된 쿼리 배열 (선택사항, 제공 시 이 쿼리로 실행)
 */
jobRouter.post("/:jobId/execute", async (req, res) => {
  try {
    const { jobId } = req.params;
    const { queries } = req.body; // 프론트엔드에서 치환된 쿼리 전달
    const result = await Job.execute(jobId, queries);
    res.json(result);
  } catch (error) {
    console.error("작업 실행 실패:", error);
    res.status(500).json({
      error: "작업 실행에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * GET /api/jobs/:jobId
 * 특정 작업 조회
 */
jobRouter.get("/:jobId", async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await Job.findById(jobId);

    if (!job) {
      return res.status(404).json({
        error: "작업을 찾을 수 없습니다.",
      });
    }

    res.json(job);
  } catch (error) {
    console.error("작업 조회 실패:", error);
    res.status(500).json({
      error: "작업 조회에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * GET /api/jobs
 * 모든 작업 조회 (페이징 지원)
 * Query params: page, limit, groupId
 */
jobRouter.get("/", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const groupId = req.query.groupId ? parseInt(req.query.groupId) : null;
    const offset = (page - 1) * limit;

    const result = await Job.findAll(limit, offset, groupId);
    res.json(result);
  } catch (error) {
    console.error("작업 목록 조회 실패:", error);
    res.status(500).json({
      error: "작업 목록 조회에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * PUT /api/jobs/:jobId
 * 작업 수정
 */
jobRouter.put("/:jobId", async (req, res) => {
  try {
    const { jobId } = req.params;
    const { name, queries, dbConfig, groupId } = req.body;

    if (!name || !queries || !Array.isArray(queries) || queries.length === 0) {
      return res.status(400).json({
        error: "작업 이름과 쿼리 배열이 필요합니다.",
      });
    }

    if (!dbConfig || !dbConfig.host || !dbConfig.user || !dbConfig.database) {
      return res.status(400).json({
        error:
          "데이터베이스 연결 정보가 필요합니다. (host, user, database 필수)",
      });
    }

    // 쿼리 검증
    const validation = validateQueries(queries);
    if (!validation.valid) {
      return res.status(400).json({
        error: "쿼리 검증 실패",
        details: validation.errors,
      });
    }

    // 데이터베이스 연결 테스트
    const connectionTest = await testDatabaseConnection(dbConfig);
    if (!connectionTest.success) {
      return res.status(400).json({
        error: "데이터베이스 연결에 실패했습니다.",
        message: connectionTest.message,
      });
    }

    const job = await Job.update(
      jobId,
      name,
      queries,
      dbConfig,
      groupId || null
    );
    res.json(job);
  } catch (error) {
    console.error("작업 수정 실패:", error);
    res.status(500).json({
      error: "작업 수정에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * DELETE /api/jobs/:jobId
 * 작업 삭제
 */
jobRouter.delete("/:jobId", async (req, res) => {
  try {
    const { jobId } = req.params;
    const deleted = await Job.delete(jobId);

    if (!deleted) {
      return res.status(404).json({
        error: "작업을 찾을 수 없습니다.",
      });
    }

    res.json({ message: "작업이 삭제되었습니다." });
  } catch (error) {
    console.error("작업 삭제 실패:", error);
    res.status(500).json({
      error: "작업 삭제에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * POST /api/jobs/:jobId/rollback
 * 작업 롤백 (상태 초기화)
 */
jobRouter.post("/:jobId/rollback", async (req, res) => {
  try {
    const { jobId } = req.params;
    const result = await Job.rollback(jobId);
    res.json(result);
  } catch (error) {
    console.error("작업 롤백 실패:", error);
    res.status(500).json({
      error: "작업 롤백에 실패했습니다.",
      message: error.message,
    });
  }
});
