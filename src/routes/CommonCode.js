// Express 모듈을 불러옵니다. (웹 서버를 쉽게 만들 수 있게 해주는 프레임워크입니다.)
const express = require('express');

// 데이터베이스 연결과 관련된 객체와 SQL 타입을 불러옵니다.
// (../middleware/db.js 파일에 정의되어 있음)
const { getPools, sql } = require('../infrastructure/db');

// 로그를 기록하는 모듈을 불러옵니다. (서버에서 일어나는 일을 기록해서 추후에 확인할 수 있습니다.)
const logger = require('../middleware/logger.js');

const verifyToken = require('../middleware/jwt.js'); //토큰 검증

// 라우터 객체를 만듭니다. (각각의 URL 별로 처리할 기능을 따로 관리할 수 있게 해줍니다.)
const router = express.Router();

// '/getCommonCode'라는 주소로 POST 방식 요청이 들어왔을 때 실행되는 코드입니다.
router.post('/getCommonCode', verifyToken, async (req, res, next) => {
  // 요청한 사람(body)에 포함된 commonCode 값을 꺼냅니다.
  const { commonCode } = req.body;

  try {
    // 요청 URL과 요청 내용을 로그로 남깁니다.
    logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));

    // 데이터베이스에 요청을 보낼 준비를 합니다.
    const { wcs_pool } = getPools();
    const request = wcs_pool.request();

    // 데이터베이스 프로시저에 전달할 입력값과 출력값을 설정합니다.
    // input: 프로시저에 전달할 값(여기선 commonCode)
    request.input('IN_vCDX_CD', sql.NVarChar, commonCode);
    // output: 프로시저가 실행된 후 돌려줄 값(아래 4개)
    request.output('OT_nWmsCd', sql.Numeric);
    request.output('OT_vWmsMsg', sql.NVarChar);
    request.output('OT_nSqlCd', sql.Numeric);
    request.output('OT_vSqlMsg', sql.NVarChar);

    // 데이터베이스에 저장된 프로시저(dbo.PDA_SP_GET_COMMON_CODE)를 실행합니다.
    const result = await request.execute('dbo.PDA_SP_GET_COMMON_CODE');

    // 프로시저가 실행된 후 반환된 결과입니다.
    const outResult = result.output;                   // 프로시저에서 반환된 출력값(객체)
    const outResultCommonTable = result.recordsets[0]; // 프로시저에서 반환된 표 형태의 데이터
    const outResultValue = result.output.OT_nWmsCd;    // 출력값 중 오류 코드
    const outResultMessage = result.output.OT_vWmsMsg; // 출력값 중 메시지

    // 만약 프로시저 처리 중 오류가 생기면, 에러 로그를 남기고 400번(잘못된 요청) 상태로 응답합니다.
    if (outResultValue == -1) {
      logger.error(outResultMessage);
      return res.status(400).json({ outResult });
    }

    // 정상적인 경우, 결과 데이터를 클라이언트에게 JSON 형식으로 돌려줍니다.
    return res.json({ outResult, outResultCommonTable });

  } catch (error) {
    // 코드 실행 중 에러가 발생하면, 에러 로그를 남기고 500번(서버 오류) 상태로 응답합니다.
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

// 이 파일을 다른 곳에서 사용할 수 있도록 내보냅니다.
module.exports = router;
