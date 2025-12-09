import express from 'express';
import { getDatabasePool } from '../config/database.js';

export const schemaRouter = express.Router();

/**
 * POST /api/schema/tables
 * 데이터베이스의 테이블 목록 조회
 */
schemaRouter.post('/tables', async (req, res) => {
  try {
    const { dbConfig } = req.body;

    if (!dbConfig) {
      return res.status(400).json({
        error: 'dbConfig가 필요합니다.',
      });
    }

    const config = dbConfig;
    const pool = getDatabasePool(config);
    const client = await pool.connect();

    try {
      // PostgreSQL에서 테이블 목록 조회
      const result = await client.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        ORDER BY table_name
      `);

      res.json(result.rows.map((row) => row.table_name));
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('테이블 목록 조회 실패:', error);
    res.status(500).json({
      error: '테이블 목록 조회에 실패했습니다.',
      message: error.message,
    });
  }
});

/**
 * POST /api/schema/columns
 * 특정 테이블의 컬럼 정보 조회
 */
schemaRouter.post('/columns', async (req, res) => {
  try {
    const { dbConfig, tableName } = req.body;

    if (!dbConfig || !tableName) {
      return res.status(400).json({
        error: 'dbConfig와 tableName이 필요합니다.',
      });
    }

    const config = dbConfig;
    const pool = getDatabasePool(config);
    const client = await pool.connect();

    try {
      // PostgreSQL에서 컬럼 정보 조회
      const result = await client.query(`
        SELECT 
          column_name,
          data_type,
          is_nullable,
          column_default,
          character_maximum_length
        FROM information_schema.columns
        WHERE table_schema = 'public' 
        AND table_name = $1
        ORDER BY ordinal_position
      `, [tableName]);

      res.json(
        result.rows.map((row) => ({
          name: row.column_name,
          type: row.data_type,
          nullable: row.is_nullable === 'YES',
          default: row.column_default,
          maxLength: row.character_maximum_length,
        }))
      );
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('컬럼 정보 조회 실패:', error);
    res.status(500).json({
      error: '컬럼 정보 조회에 실패했습니다.',
      message: error.message,
    });
  }
});

