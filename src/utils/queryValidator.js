/**
 * 위험한 SQL 키워드 목록
 */
const DANGEROUS_KEYWORDS = [
  'DROP',
  'DELETE',
  'TRUNCATE',
  'ALTER',
  'CREATE',
  'GRANT',
  'REVOKE',
];

/**
 * 쿼리 검증
 * @param {string} query - 검증할 쿼리
 * @returns {Object} { valid: boolean, error?: string }
 */
export const validateQuery = (query) => {
  if (!query || typeof query !== 'string') {
    return { valid: false, error: '쿼리는 문자열이어야 합니다.' };
  }

  const trimmedQuery = query.trim();
  if (trimmedQuery.length === 0) {
    return { valid: false, error: '빈 쿼리는 허용되지 않습니다.' };
  }

  const upperQuery = trimmedQuery.toUpperCase();

  // 위험한 키워드 체크 (단어 경계 고려)
  for (const keyword of DANGEROUS_KEYWORDS) {
    // 단어 경계를 고려한 검사 (DROP TABLE 같은 경우)
    const regex = new RegExp(`\\b${keyword}\\b`, 'i');
    if (regex.test(trimmedQuery)) {
      return {
        valid: false,
        error: `위험한 SQL 키워드가 감지되었습니다: ${keyword}. 이 작업은 보안상의 이유로 차단되었습니다.`,
      };
    }
  }

  return { valid: true };
};

/**
 * 여러 쿼리 검증
 * @param {Array<string>} queries - 검증할 쿼리 배열
 * @returns {Object} { valid: boolean, errors?: Array<string> }
 */
export const validateQueries = (queries) => {
  if (!Array.isArray(queries) || queries.length === 0) {
    return { valid: false, errors: ['쿼리 배열이 필요합니다.'] };
  }

  const errors = [];
  
  queries.forEach((query, index) => {
    const result = validateQuery(query);
    if (!result.valid) {
      errors.push(`쿼리 ${index + 1}: ${result.error}`);
    }
  });

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true };
};

