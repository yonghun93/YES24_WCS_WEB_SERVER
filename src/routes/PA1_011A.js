const express = require('express');
const { getPools, sql } = require('../infrastructure/db.js');
const logger = require('../middleware/logger.js'); // 로거 호출
const verifyToken = require('../middleware/jwt.js'); //토큰 검증
const router = express.Router();

let msgDesc = '';


router.post('/getDisplayInfo', verifyToken, async (req, res, next) => {
  const { userId } = req.body;
  
  try {
    
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
    
    const { wcs_pool } = getPools();
    const request = wcs_pool.request();
    
    // 올바른 input/output 파라미터 전달
    request.input('IN_vUSER_TYPE', sql.NVarChar, userId);
    request.output('OT_nWmsCd', sql.Numeric);
    request.output('OT_vWmsMsg', sql.NVarChar);
    request.output('OT_nSqlCd', sql.Numeric);
    request.output('OT_vSqlMsg', sql.NVarChar);
    
    
    const result = await request.execute('dbo.PDA_SP_GET_DISPALY_TYPE');
    
    const outResult = result.output;               // Procedure Output Value all
    const outResultDisplayTable = result.recordsets[0]; // Procedure Return Table
    const outResultValue = result.output.OT_nWmsCd;
    const outResultMessage = result.output.OT_vWmsMsg;
    
    // 프로시저 처리 오류
    if (outResultValue == -1) {
      logger.error(outResultMessage);
      return res.status(400).json({ outResult });
    }
    
    // 응답
    return res.json({ outResult, outResultDisplayTable });
    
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

router.post('/getPaInfo', verifyToken, async (req, res, next) => {
  const { pltNo } = req.body;
  
  try {
    
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
    
    const { wcs_pool } = getPools();
    const request = wcs_pool.request();
    
    // 올바른 input/output 파라미터 전달
    request.input('IN_vPLT_NO', sql.NVarChar, pltNo);
    request.output('OT_nWmsCd', sql.Numeric);
    request.output('OT_vWmsMsg', sql.NVarChar);
    request.output('OT_nSqlCd', sql.Numeric);
    request.output('OT_vSqlMsg', sql.NVarChar);
    
    
    const result = await request.execute('dbo.PDA_SP_GET_PA_INFO');
    
    const outResult = result.output;               // Procedure Output Value all
    const outResultPaTable = result.recordsets[0]; // Procedure Return Table
    const outResultValue = result.output.OT_nWmsCd;
    const outResultMessage = result.output.OT_vWmsMsg;
    
    // 프로시저 처리 오류
    if (outResultValue == -1) {
      logger.error(outResultMessage);
      return res.status(400).json({ outResult });
    }
    
    // 응답
    return res.json({ outResult, outResultPaTable });
    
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

router.post('/getSkuName', verifyToken, async (req, res, next) => {
  const { itemBcd } = req.body;
  
  try {
    
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
    
    const { wcs_pool } = getPools();
    const request = wcs_pool.request();
    
    // 올바른 input/output 파라미터 전달
    request.input('IN_vITEM_BCD', sql.NVarChar, itemBcd);
    request.output('OT_nWmsCd', sql.Numeric);
    request.output('OT_vWmsMsg', sql.NVarChar);
    request.output('OT_nSqlCd', sql.Numeric);
    request.output('OT_vSqlMsg', sql.NVarChar);
    
    
    const result = await request.execute('dbo.PDA_SP_GET_SKU_INFO');
    
    const outResult = result.output;                 // Procedure Output Value all
    const outResultItemTable = result.recordsets[0]; // Procedure Return Table
    const outResultValue = result.output.OT_nWmsCd;
    const outResultMessage = result.output.OT_vWmsMsg;
    
    // 프로시저 처리 오류
    if (outResultValue == -1) {
      logger.error(outResultMessage);
      return res.status(400).json({ outResult });
    }
    
    // 응답
    return res.json({ outResult, outResultItemTable });
    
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

router.post('/exePaEvent', verifyToken, async (req, res, next) => {
  const {inputData, logInfo} = req.body;
  
  const { wcs_pool } = getPools();
  const transaction = new sql.Transaction(wcs_pool); // 트랜잭션 객체 생성
  
  try {
    
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
    
    // 트랜잭션 시작
    await transaction.begin();
    
    const request = new sql.Request(transaction); // 트랜잭션 내 요청 생성
    // const request = pool.request();
    
    // 올바른 input/output 파라미터 전달
    request.input('IN_vPLT_NO', sql.NVarChar, inputData.pltNo);
    request.input('IN_vITEM_BCD', sql.NVarChar, inputData.itemBcd);
    request.input('IN_nITEM_QTY', sql.Numeric, inputData.itemQty);
    request.input('IN_nPLT_NO_SEQ', sql.NVarChar, inputData.pltNoSeq);
    request.input('IN_vCHK_FLAG', sql.NVarChar, inputData.chkFlag);
    request.input('IN_vPA_TYPE', sql.NVarChar, inputData.paType);
    request.input('IN_vDISPLAY_TYPE', sql.NVarChar, inputData.paType);
    request.input('IN_vUSER_ID', sql.NVarChar, logInfo.userId);
    request.output('OT_nWmsCd', sql.Numeric);
    request.output('OT_vWmsMsg', sql.NVarChar);
    request.output('OT_nSqlCd', sql.Numeric);
    request.output('OT_vSqlMsg', sql.NVarChar);
    
    
    const result = await request.execute('dbo.PDA_SP_CHK_AUTO_PA_ASRS_NEW');
    
    const outResult = result.output;             // Procedure Output Value all
    const outResultValue = result.output.OT_nWmsCd;
    const outResultMessage = result.output.OT_vWmsMsg;
    
    msgDesc = outResultMessage;

    // 프로시저 처리 오류
    if (outResultValue !== 1) {
      logger.error(outResultMessage);
      await transaction.rollback(); // 트랜잭션 롤백
      
      return res.status(400).json({ outResult });
    }
    
    // 성공 시 트랜잭션 커밋
    await transaction.commit();
    
    // 응답
    return res.json({ outResult });
    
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
    
    // 원본
    // return res.status(500).json({ reason: 'Server error: ' + error.message});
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