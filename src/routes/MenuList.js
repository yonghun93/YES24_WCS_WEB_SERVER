const express = require('express');
const { getPools, sql } = require('../infrastructure/db');
const logger = require('../middleware/logger.js'); // 로거 호출
const verifyToken = require('../middleware/jwt.js'); //토큰 검증
const router = express.Router();


router.post('/menu', verifyToken, async (req, res, next) => {
  const { userId, clientTyp, selFlag} = req.body;
  
  try {
  
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
  
    const { wcs_pool } = getPools();
    const request = wcs_pool.request();
  
    // 올바른 input/output 파라미터 전달
    request.input('IN_vUSER_ID', sql.NVarChar, userId);
    request.input('IN_vWIN_GRP', sql.NVarChar, clientTyp);
    request.input('IN_vSEL_FLAG', sql.NVarChar, selFlag);
    request.output('OT_nWmsCd', sql.Numeric);
    request.output('OT_vWmsMsg', sql.NVarChar);
    request.output('OT_nSqlCd', sql.Numeric);
    request.output('OT_vSqlMsg', sql.NVarChar);
    
  
    const result = await request.execute('dbo.PDA_SP_CHK_MENU_LIST');
  
    const outResult = result.output;             // Procedure Output Value all
    const outResultTable = result.recordsets[0]; // Procedure Return Table
    const outResultValue = result.output.OT_nWmsCd;
    const outResultMessage = result.output.OT_vWmsMsg;
  
    // 프로시저 처리 오류
    if (outResultValue == -1) {
      logger.error(outResultMessage);
      return res.status(400).json({ outResult });
    }
  
    // 응답
    return res.json({ outResult, outResultTable });
  
  } catch (error) {
    logger.error(error);
    
    // 시스템적 에러: 사용자가 이해할 수 있는 안내 메시지로 통일
    return res.status(500).json({
      outResult: {
        OT_nWmsCd: -9999,
        OT_vWmsMsg: '시스템 오류가 발생했습니다. 입력값 혹은 서버 상태를 확인해 주세요.',
        OT_nSqlCd: error?.number || null,
        OT_vSqlMsg: error?.message || '알 수 없는 시스템 오류'
      }
    });
  }
  
});

module.exports = router;