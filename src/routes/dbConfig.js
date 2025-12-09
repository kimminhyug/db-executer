import express from 'express';
import { DbConfig } from '../models/DbConfig.js';

export const dbConfigRouter = express.Router();

/**
 * GET /api/db-configs
 * 모든 DB 설정 조회
 */
dbConfigRouter.get('/', async (req, res) => {
  try {
    const configs = await DbConfig.findAll();
    // 비밀번호는 응답에서 제외
    const safeConfigs = configs.map((config) => ({
      id: config.id,
      name: config.name,
      host: config.host,
      port: config.port,
      user: config.user,
      database: config.database,
      description: config.description,
      created_at: config.created_at,
      updated_at: config.updated_at,
    }));
    res.json(safeConfigs);
  } catch (error) {
    console.error('DB 설정 목록 조회 실패:', error);
    res.status(500).json({
      error: 'DB 설정 목록 조회에 실패했습니다.',
      message: error.message,
    });
  }
});

/**
 * GET /api/db-configs/:id
 * 특정 DB 설정 조회
 */
dbConfigRouter.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const config = await DbConfig.findById(parseInt(id));

    if (!config) {
      return res.status(404).json({
        error: 'DB 설정을 찾을 수 없습니다.',
      });
    }

    // 비밀번호는 응답에서 제외
    const safeConfig = {
      id: config.id,
      name: config.name,
      host: config.host,
      port: config.port,
      user: config.user,
      database: config.database,
      description: config.description,
      created_at: config.created_at,
      updated_at: config.updated_at,
    };

    res.json(safeConfig);
  } catch (error) {
    console.error('DB 설정 조회 실패:', error);
    res.status(500).json({
      error: 'DB 설정 조회에 실패했습니다.',
      message: error.message,
    });
  }
});

/**
 * POST /api/db-configs
 * DB 설정 생성
 */
dbConfigRouter.post('/', async (req, res) => {
  try {
    const { name, host, port, user, password, database, description } = req.body;

    if (!name || !host || !user || !database) {
      return res.status(400).json({
        error: '필수 필드가 누락되었습니다. (name, host, user, database 필수)',
      });
    }

    const config = await DbConfig.create({
      name,
      host,
      port: port || 5432,
      user,
      password: password || '',
      database,
      description,
    });

    // 비밀번호는 응답에서 제외
    const safeConfig = {
      id: config.id,
      name: config.name,
      host: config.host,
      port: config.port,
      user: config.user,
      database: config.database,
      description: config.description,
      created_at: config.created_at,
      updated_at: config.updated_at,
    };

    res.status(201).json(safeConfig);
  } catch (error) {
    console.error('DB 설정 생성 실패:', error);
    res.status(400).json({
      error: 'DB 설정 생성에 실패했습니다.',
      message: error.message,
    });
  }
});

/**
 * PUT /api/db-configs/:id
 * DB 설정 수정
 */
dbConfigRouter.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, host, port, user, password, database, description } = req.body;

    const config = await DbConfig.update(parseInt(id), {
      name,
      host,
      port,
      user,
      password,
      database,
      description,
    });

    if (!config) {
      return res.status(404).json({
        error: 'DB 설정을 찾을 수 없습니다.',
      });
    }

    // 비밀번호는 응답에서 제외
    const safeConfig = {
      id: config.id,
      name: config.name,
      host: config.host,
      port: config.port,
      user: config.user,
      database: config.database,
      description: config.description,
      created_at: config.created_at,
      updated_at: config.updated_at,
    };

    res.json(safeConfig);
  } catch (error) {
    console.error('DB 설정 수정 실패:', error);
    res.status(400).json({
      error: 'DB 설정 수정에 실패했습니다.',
      message: error.message,
    });
  }
});

/**
 * DELETE /api/db-configs/:id
 * DB 설정 삭제
 */
dbConfigRouter.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await DbConfig.delete(parseInt(id));

    if (!deleted) {
      return res.status(404).json({
        error: 'DB 설정을 찾을 수 없습니다.',
      });
    }

    res.json({ message: 'DB 설정이 삭제되었습니다.' });
  } catch (error) {
    console.error('DB 설정 삭제 실패:', error);
    res.status(500).json({
      error: 'DB 설정 삭제에 실패했습니다.',
      message: error.message,
    });
  }
});

/**
 * GET /api/db-configs/:id/job-config
 * 작업 실행용 DB 설정 조회 (비밀번호 포함)
 */
dbConfigRouter.get('/:id/job-config', async (req, res) => {
  try {
    const { id } = req.params;
    const config = await DbConfig.findById(parseInt(id));

    if (!config) {
      return res.status(404).json({
        error: 'DB 설정을 찾을 수 없습니다.',
      });
    }

    // 작업 실행용이므로 비밀번호 포함
    const jobConfig = DbConfig.toJobConfig(config);
    res.json(jobConfig);
  } catch (error) {
    console.error('작업용 DB 설정 조회 실패:', error);
    res.status(500).json({
      error: '작업용 DB 설정 조회에 실패했습니다.',
      message: error.message,
    });
  }
});

