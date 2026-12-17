const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { getPools, sql } = require('../infrastructure/db');
const logger = require('../middleware/logger.js'); // 로거 호출
const verifyToken = require('../middleware/jwt.js'); //토큰 검증
const sessions = require('../config/sessions.js');
const router = express.Router();

let msgDesc = '';


router.post('/login', async (req, res, next) => {
  const { inputData, logInfo } = req.body;
  
  const { wcs_pool } = getPools();
  const transaction = new sql.Transaction(wcs_pool); // 트랜잭션 객체 생성

  try {
  
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
  
    //
    const hashedPassword = crypto.createHash('sha256').update(inputData.password).digest('hex');
  
    // 트랜잭션 시작
    await transaction.begin();
    
    const request = new sql.Request(transaction); // 트랜잭션 내 요청 생성
  
    // 올바른 input/output 파라미터 전달
    request.input('IN_vUSER_ID', sql.NVarChar, inputData.id);
    request.input('IN_vUSER_PW', sql.NVarChar, hashedPassword);
    request.output('OT_nWmsCd', sql.Numeric);
    request.output('OT_vWmsMsg', sql.NVarChar);
    request.output('OT_nSqlCd', sql.Numeric);
    request.output('OT_vSqlMsg', sql.NVarChar);
    
  
    const result = await request.execute('dbo.PDA_SP_CHK_USER_LOGIN');
  
    const outResult = result.output;             // Procedure Output Value all
    const outResultTable = result.recordsets[0]; // Procedure Return Table
    const outResultValue = result.output.OT_nWmsCd;
    const outResultMessage = result.output.OT_vWmsMsg;
    
    msgDesc = outResultMessage;
  
    // 프로시저 처리 오류
    if (outResultValue == -1) {
      logger.error(outResultMessage);
      await transaction.rollback(); // 트랜잭션 롤백

      return res.status(400).json({ outResult });
    }
  
    // 로그인 또는 토큰 발급 시
    const userId = inputData.id;
    // JWT 토큰 생성
    // const token = jwt.sign({ id: inputData.id }, process.env.JWT_SECRET, { expiresIn: '8h' }); //8시간 유효
    const token = jwt.sign({ id: inputData.id }, process.env.JWT_SECRET, { expiresIn: '4h' }); //1시간 유효
  
    // 토큰을 메모리에 저장 - 중복 로그인 불가일경우
    // sessions[inputData.id] = token;

    // sessions[userId]가 없으면 새 Set으로 초기화
    if (!sessions[userId]) {
        sessions[userId] = new Set();
    }

    // Set에 토큰 추가
    sessions[userId].add(token);
  
    // 성공 시 트랜잭션 커밋
    await transaction.commit();

    // 응답
    return res.json({ token, outResult, outResultTable });
  
  } catch (error) {
    logger.error(error);

    try {
      await transaction.rollback(); // 트랜잭션 롤백
    } catch (rollbackError) {
      logger.error('Transaction rollback error : ' + rollbackError);
    }
    
    msgDesc = '시스템 오류가 발생했습니다. 입력값 혹은 서버 상태를 확인해 주세요.';
    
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
  finally {
    const { wcs_pool } = getPools();
    const logTransaction = new sql.Transaction(wcs_pool); // 트랜잭션 객체 생성

    try {
      // 트랜잭션 시작
      await logTransaction.begin();

      const logRequest = new sql.Request(logTransaction);

      // 올바른 input/output 파라미터 전달
      logRequest.input('IN_vPROGRAM', sql.NVarChar, logInfo.program);
      logRequest.input('IN_vPROGRAM_TYPE', sql.NVarChar, logInfo.programType);
      logRequest.input('IN_vPROGRAM_VERSION', sql.NVarChar, logInfo.programVersion);
      logRequest.input('IN_vWIN_ID', sql.NVarChar, logInfo.winId);
      // logRequest.input('IN_vWIN_NM', sql.NVarChar, logInfo.winNm);
      logRequest.input('IN_vUSER_ID', sql.NVarChar, logInfo.userId);
      // logRequest.input('IN_vUSER_NM', sql.NVarChar, logInfo.userNm);
      logRequest.input('IN_vTERM_ID', sql.NVarChar, logInfo.termId);
      logRequest.input('IN_vTERM_IP', sql.NVarChar, logInfo.termIp);
      logRequest.input('IN_vMSG_DESC', sql.NVarChar, msgDesc);
      logRequest.output('OT_nWmsCd', sql.Numeric);
      logRequest.output('OT_vWmsMsg', sql.NVarChar);
      logRequest.output('OT_nSqlCd', sql.Numeric);
      logRequest.output('OT_vSqlMsg', sql.NVarChar);

      const result = await logRequest.execute('dbo.wms_sp_Pro_Wms_Wrk_Log');

      const outResultValue = result.output.OT_nWmsCd;
      const outResultMessage = result.output.OT_vWmsMsg;

      // 프로시저 처리 오류
      if (outResultValue !== 1) {
        logger.error('Log procedure error : ' + outResultMessage);
        await logTransaction.rollback(); // 트랜잭션 롤백
      }

      // 성공 시 트랜잭션 커밋
      await logTransaction.commit();

    } catch (error) {
      logger.error('Log transaction error : ' + error);

      try {
        await logTransaction.rollback(); // 트랜잭션 롤백
      } catch (rollbackError) {
        logger.error('Log transaction rollback error : ' + rollbackError);
      }
    }
  }
  
});

router.post('/logout', verifyToken, async (req, res) => {
  const {inputData, logInfo} = req.body;

  try {
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
    
    const authHeader = req.headers['authorization'];
    const token = authHeader.replace('Bearer ', '');

    // 메모리에서 세션 삭제 - 중복 로그인 불가일경우
    // delete sessions[inputData.id];

    // 로그아웃 처리: 내 토큰만 삭제
    if (sessions[inputData.id]) {
        sessions[inputData.id].delete(token);
        if (sessions[inputData.id].size === 0) {
            delete sessions[inputData.id];
        }
    }
    
    msgDesc = '사용자 Logout 성공. [사용자ID : ' + inputData.id + ']';

    return res.json({ message: 'Logged out successfully' });

  } catch (error) {
    logger.error(error);
    return res.status(500).json({ reason: 'Server error: ' + error.message});
  }
  finally {
    const { wcs_pool } = getPools();
    const logTransaction = new sql.Transaction(wcs_pool); // 트랜잭션 객체 생성

    try {
      // 트랜잭션 시작
      await logTransaction.begin();

      const logRequest = new sql.Request(logTransaction);

      // 올바른 input/output 파라미터 전달
      logRequest.input('IN_vPROGRAM', sql.NVarChar, logInfo.program);
      logRequest.input('IN_vPROGRAM_TYPE', sql.NVarChar, logInfo.programType);
      logRequest.input('IN_vPROGRAM_VERSION', sql.NVarChar, logInfo.programVersion);
      logRequest.input('IN_vWIN_ID', sql.NVarChar, logInfo.winId);
      // logRequest.input('IN_vWIN_NM', sql.NVarChar, logInfo.winNm);
      logRequest.input('IN_vUSER_ID', sql.NVarChar, logInfo.userId);
      // logRequest.input('IN_vUSER_NM', sql.NVarChar, logInfo.userNm);
      logRequest.input('IN_vTERM_ID', sql.NVarChar, logInfo.termId);
      logRequest.input('IN_vTERM_IP', sql.NVarChar, logInfo.termIp);
      logRequest.input('IN_vMSG_DESC', sql.NVarChar, msgDesc);
      logRequest.output('OT_nWmsCd', sql.Numeric);
      logRequest.output('OT_vWmsMsg', sql.NVarChar);
      logRequest.output('OT_nSqlCd', sql.Numeric);
      logRequest.output('OT_vSqlMsg', sql.NVarChar);

      const result = await logRequest.execute('dbo.wms_sp_Pro_Wms_Wrk_Log');

      const outResultValue = result.output.OT_nWmsCd;
      const outResultMessage = result.output.OT_vWmsMsg;

      // 프로시저 처리 오류
      if (outResultValue !== 1) {
        logger.error('Log procedure error : ' + outResultMessage);
        await logTransaction.rollback(); // 트랜잭션 롤백
      }

      // 성공 시 트랜잭션 커밋
      await logTransaction.commit();

    } catch (error) {
      logger.error('Log transaction error : ' + error);

      try {
        await logTransaction.rollback(); // 트랜잭션 롤백
      } catch (rollbackError) {
        logger.error('Log transaction rollback error : ' + rollbackError);
      }
    }
  }

});

module.exports = router;