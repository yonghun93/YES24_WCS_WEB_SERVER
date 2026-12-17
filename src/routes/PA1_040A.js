const express = require('express');
const { getPools, sql } = require('../infrastructure/db');
const logger = require('../middleware/logger.js'); // 로거 호출
const verifyToken = require('../middleware/jwt.js'); //토큰 검증
const router = express.Router();

let msgDesc = '';

router.post('/getSkuInfo', verifyToken, async (req, res, next) => {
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

router.post('/USP_tWmsSKUZone_S', verifyToken, async (req, res, next) => {
  const { inputData, logInfo } = req.body;

  try {
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
    
    const { wms_pool } = getPools();
    const request = wms_pool.request();

    // 올바른 input/output 파라미터 전달
    request.input('GOODS_SEQ', sql.BigInt, parseInt(inputData.GOODS_SEQ));
    request.output('OT_nWmsCd', sql.Int);
    request.output('OT_nWmsMsg', sql.NVarChar);
    
    // WMS ISBN 입고 위치 확인을 위한 I/F
    const result = await request.execute('dbo.USP_tWmsSKUZone_S');

    const outResult = result.output;                     // Procedure Output Value all

    // 기본정보
    const outWmsResultItemTable1 = result.recordsets[0]; // 기본정보 Procedure Return Table
	  
    // 입하정보
    const outWmsResultItemTable2 = result.recordsets[1]; // 입하정보 Procedure Return Table
    
    // 입고지시수량 / 배치수량(작업수량)
    const outWmsResultItemTable3 = result.recordsets[2]; // 입고지시수량 / 배치수량(작업수량) Procedure Return Table
    
    // 재고정보
    const outWmsResultItemTable4 = result.recordsets[3]; // 재고정보 Procedure Return Table
    
    // 판매량(일반 상품)
    const outWmsResultItemTable5 = result.recordsets[4]; // 판매량(일반 상품) Procedure Return Table
    
    // 판매량(단품 상품)
    const outWmsResultItemTable6 = result.recordsets[5]; // 판매량(단품 상품) Procedure Return Table
    
    // 상품정보
    const outWmsResultItemTable7 = result.recordsets[6]; // 상품정보 Procedure Return Table
    
    // 옵션정보
    const outWmsResultItemTable8 = result.recordsets[7]; // 옵션정보 Procedure Return Table
    
    // 분철정보
    const outWmsResultItemTable9 = result.recordsets[8]; // 체적정보 Procedure Return Table
    
    // 출고 분배구분 코드 목록
    const outWmsResultItemTable10 = result.recordsets[9]; // 출고 분배구분 코드 목록 Procedure Return Table
    
    const outResultValue = result.output.OT_nWmsCd;
    const outResultMessage = result.output.OT_nWmsMsg;

    // msgDesc = 'WMS SKU Info 받아오기 성공. [SKU : ' + inputData.GOODS_SEQ +']';
    msgDesc = 'WMS 메세지 : ' + outResultMessage;

    logger.info(outResult );
    logger.info(outWmsResultItemTable1);
    logger.info(outWmsResultItemTable2);
    logger.info(outWmsResultItemTable3);
    logger.info(outWmsResultItemTable4);
    logger.info(outWmsResultItemTable5);
    logger.info(outWmsResultItemTable6);
    logger.info(outWmsResultItemTable7);
    logger.info(outWmsResultItemTable8);
    logger.info(outWmsResultItemTable9);
    logger.info(outWmsResultItemTable10);

    // 프로시저 처리 오류
    if (outResultValue !== 1) {
      logger.error(msgDesc);

      return res.status(400).json({ outResult });
    }
     
    // 응답
    return res.json({ outResult, outWmsResultItemTable1, 
                                 outWmsResultItemTable2, 
                                 outWmsResultItemTable3, 
                                 outWmsResultItemTable4, 
                                 outWmsResultItemTable5, 
                                 outWmsResultItemTable6, 
                                 outWmsResultItemTable7, 
                                 outWmsResultItemTable8,
                                 outWmsResultItemTable9,
                                 outWmsResultItemTable10 });

  } catch (error) {
    logger.error(error);

    try {
    } catch (rollbackError) {
      logger.error('Transaction rollback error : ' + rollbackError);
    }
    
    msgDesc = 'WMS 메세지 : ' + '시스템 오류가 발생했습니다. 입력값 혹은 서버 상태를 확인해 주세요.';
    
    // 시스템적 에러: 사용자가 이해할 수 있는 안내 메시지로 통일
    return res.status(500).json({
      outResult: {
        OT_nWmsCd: -9999,
        OT_vWmsMsg: msgDesc,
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

router.post('/USP_tWmsSKUInfo_Measurement_U', verifyToken, async (req, res, next) => {
  const { inputData, logInfo } = req.body;

  try {
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));
    
    const { wms_pool } = getPools();
    const request = wms_pool.request();

    // 올바른 input/output 파라미터 전달
    request.input('GOODS_SEQ', sql.BigInt, parseInt(inputData.GOODS_SEQ));
    request.input('GDEI01_VALUE', sql.NVarChar, inputData.GDEI01_VALUE); // 가로
    request.input('GDEI02_VALUE', sql.NVarChar, inputData.GDEI02_VALUE); // 세로
    request.input('GDEI03_VALUE', sql.NVarChar, inputData.GDEI03_VALUE); // 높이
    request.input('GDEI04_VALUE', sql.NVarChar, inputData.GDEI04_VALUE); // 무게
    request.input('WMS_AUTO_CODE', sql.VarChar, inputData.WMS_AUTO_CODE); // 출고분배구분 코드 값
    request.output('OT_nWmsCd', sql.Int);
    request.output('OT_nWmsMsg', sql.NVarChar);
    
    // WMS ISBN 입고 위치 확인을 위한 I/F
    const result = await request.execute('dbo.USP_tWmsSKUInfo_Measurement_U');

    const outResult = result.output;                    // Procedure Output Value all
    const outWmsResultItemTable = result.recordsets[0]; // Procedure Return Table
    const outResultValue = result.output.OT_nWmsCd;
    const outResultMessage = result.output.OT_nWmsMsg;

    // msgDesc = 'WMS SKU Info 받아오기 성공. [SKU : ' + inputData.GOODS_SEQ +']';
    msgDesc = 'WMS 메세지 : ' + outResultMessage;
    
    logger.info(outResult );
    logger.info(outWmsResultItemTable);

    // 프로시저 처리 오류
    if (outResultValue !== 1) {
      logger.error(msgDesc);

      return res.status(400).json({ outResult });
    }

    // 응답
    return res.json({ outResult });

  } catch (error) {
    logger.error(error);

    try {
      await transaction.rollback(); // 트랜잭션 롤백
    } catch (rollbackError) {
      logger.error('Transaction rollback error : ' + rollbackError);
    }
    
    msgDesc = 'WMS 메세지 : ' + '시스템 오류가 발생했습니다. 입력값 혹은 서버 상태를 확인해 주세요.';
    
    // 시스템적 에러: 사용자가 이해할 수 있는 안내 메시지로 통일
    return res.status(500).json({
      outResult: {
        OT_nWmsCd: -9999,
        OT_vWmsMsg: msgDesc,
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
