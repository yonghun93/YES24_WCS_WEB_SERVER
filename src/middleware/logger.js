// path 모듈: 파일 경로와 폴더 위치를 다루는 데 사용하는 Node.js 내장 모듈입니다.
const path = require('path');

// winston 모듈: Node.js에서 다양한 방식으로 로그를 남길 수 있게 해주는 대표적인 라이브러리입니다.
const winston = require('winston');

// winston-daily-rotate-file 모듈: winston에 날짜별로 로그 파일을 자동 분리해 저장하는 기능을 추가합니다.
require('winston-daily-rotate-file');

// 로그 파일이 저장될 폴더 경로를 지정합니다.
// process.cwd(): 현재 Node.js 프로젝트의 최상위 폴더 경로
// logs 폴더가 없으면, winston이 자동으로 만들어줍니다.
const logDirectory = path.join(process.cwd(), 'logs');

// 로그를 저장할 방식을 담는 배열입니다.
// 기본적으로 '파일'에 로그를 저장하며, 개발환경에서는 '콘솔'에도 출력합니다.
const transports = [
  // 파일에 로그를 저장(하루마다 새로운 파일)
  new winston.transports.DailyRotateFile({
    filename: path.join(logDirectory, '%DATE%.log'), // logs 폴더 내에 날짜별 파일 생성 (예: 2025-12-30.log)
    datePattern: 'YYYY-MM-DD',                       // 파일 이름에 날짜를 포함합니다.
    maxFiles: '30d'                                  // 최근 30일치 로그만 남기고, 이전 파일은 자동 삭제
  })
];

// 콘솔에도 로그를 출력하도록 설정합니다.
// stderrLevels: error, warn 레벨의 로그는 콘솔의 표준 에러(err.log)에 따로 기록됩니다.
// 일반적인 info 등은 표준 출력(stdout)에 남음
transports.push(
  new winston.transports.Console({
    level: 'error',                          // error 이상만 콘솔로 출력
    format: winston.format.simple(),         // 콘솔에서는 사람이 읽기 쉬운 단순 문자열 형식
    stderrLevels: ['error', 'warn']          // error, warn 레벨만 stderr(에러 로그)로 출력
  })
);


/**
 * logger 객체 생성
 * - level: 기록할 로그의 최소 중요도(여기서는 'info' 이상만 기록)
 * - format: 로그 기록 형식(날짜와 시간, JSON 형식)
 * - transports: 로그를 저장할 방법(파일, 콘솔 등)
 */
const logger = winston.createLogger({
  level: 'info', // info, warn, error 등등. info보다 낮은 debug 등은 기록하지 않음
  format: winston.format.combine(
    winston.format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss' // 로그에 날짜/시간 정보 포함
    }),
    winston.format.json() // 로그 내용을 JSON 형식(키:값)으로 저장
  ),
  transports: transports // 위에서 정의한 파일/콘솔 저장 방식 적용
});

// logger 객체를 외부(다른 파일)에서도 사용할 수 있게 내보냅니다.
// 예시: logger.info('서버 시작'), logger.error('DB 연결 실패')
module.exports = logger;
