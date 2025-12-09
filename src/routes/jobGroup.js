import express from "express";
import { JobGroup } from "../models/JobGroup.js";

export const jobGroupRouter = express.Router();

/**
 * POST /api/job-groups
 * 새 작업 그룹 생성
 */
jobGroupRouter.post("/", async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({
        error: "그룹 이름이 필요합니다.",
      });
    }

    const group = await JobGroup.create(name, description || null);
    res.status(201).json(group);
  } catch (error) {
    console.error("작업 그룹 생성 실패:", error);
    res.status(500).json({
      error: "작업 그룹 생성에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * GET /api/job-groups
 * 모든 작업 그룹 조회
 */
jobGroupRouter.get("/", async (req, res) => {
  try {
    const groups = await JobGroup.findAll();
    res.json(groups);
  } catch (error) {
    console.error("작업 그룹 목록 조회 실패:", error);
    res.status(500).json({
      error: "작업 그룹 목록 조회에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * GET /api/job-groups/:id
 * 특정 작업 그룹 조회
 */
jobGroupRouter.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const group = await JobGroup.findById(parseInt(id));

    if (!group) {
      return res.status(404).json({
        error: "작업 그룹을 찾을 수 없습니다.",
      });
    }

    res.json(group);
  } catch (error) {
    console.error("작업 그룹 조회 실패:", error);
    res.status(500).json({
      error: "작업 그룹 조회에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * PUT /api/job-groups/:id
 * 작업 그룹 수정
 */
jobGroupRouter.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({
        error: "그룹 이름이 필요합니다.",
      });
    }

    const group = await JobGroup.update(
      parseInt(id),
      name,
      description || null
    );
    res.json(group);
  } catch (error) {
    console.error("작업 그룹 수정 실패:", error);
    res.status(500).json({
      error: "작업 그룹 수정에 실패했습니다.",
      message: error.message,
    });
  }
});

/**
 * DELETE /api/job-groups/:id
 * 작업 그룹 삭제
 */
jobGroupRouter.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await JobGroup.delete(parseInt(id));

    if (!deleted) {
      return res.status(404).json({
        error: "작업 그룹을 찾을 수 없습니다.",
      });
    }

    res.json({ message: "작업 그룹이 삭제되었습니다." });
  } catch (error) {
    console.error("작업 그룹 삭제 실패:", error);
    res.status(500).json({
      error: "작업 그룹 삭제에 실패했습니다.",
      message: error.message,
    });
  }
});
