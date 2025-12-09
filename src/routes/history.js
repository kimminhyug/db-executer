import express from 'express';
import { History } from '../models/History.js';

export const historyRouter = express.Router();

/**
 * GET /api/history/date/:date
 * 특정 날짜의 히스토리 조회
 * date 형식: YYYY-MM-DD
 */
historyRouter.get('/date/:date', async (req, res) => {
  try {
    const { date } = req.params;
    
    // 날짜 형식 검증
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        error: '날짜 형식이 올바르지 않습니다. (YYYY-MM-DD 형식 필요)'
      });
    }

    const history = await History.findByDate(date);
    const stats = await History.getDailyStats(date);

    res.json({
      date,
      stats,
      jobs: history
    });
  } catch (error) {
    console.error('히스토리 조회 실패:', error);
    res.status(500).json({
      error: '히스토리 조회에 실패했습니다.',
      message: error.message
    });
  }
});

/**
 * GET /api/history/range
 * 날짜 범위로 히스토리 조회
 * Query params: startDate, endDate (YYYY-MM-DD)
 */
historyRouter.get('/range', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        error: 'startDate와 endDate가 필요합니다. (YYYY-MM-DD 형식)'
      });
    }

    // 날짜 형식 검증
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
      return res.status(400).json({
        error: '날짜 형식이 올바르지 않습니다. (YYYY-MM-DD 형식 필요)'
      });
    }

    const history = await History.findByDateRange(startDate, endDate);
    res.json({
      startDate,
      endDate,
      jobs: history
    });
  } catch (error) {
    console.error('히스토리 조회 실패:', error);
    res.status(500).json({
      error: '히스토리 조회에 실패했습니다.',
      message: error.message
    });
  }
});

/**
 * GET /api/history/recent
 * 최근 N일간의 히스토리 조회
 * Query param: days (기본값: 7)
 */
historyRouter.get('/recent', async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const history = await History.findRecent(days);
    res.json({
      days,
      jobs: history
    });
  } catch (error) {
    console.error('히스토리 조회 실패:', error);
    res.status(500).json({
      error: '히스토리 조회에 실패했습니다.',
      message: error.message
    });
  }
});

/**
 * GET /api/history/stats/:date
 * 특정 날짜의 통계 조회
 */
historyRouter.get('/stats/:date', async (req, res) => {
  try {
    const { date } = req.params;
    
    // 날짜 형식 검증
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        error: '날짜 형식이 올바르지 않습니다. (YYYY-MM-DD 형식 필요)'
      });
    }

    const stats = await History.getDailyStats(date);
    res.json({
      date,
      stats
    });
  } catch (error) {
    console.error('통계 조회 실패:', error);
    res.status(500).json({
      error: '통계 조회에 실패했습니다.',
      message: error.message
    });
  }
});

