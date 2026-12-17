// ── 주요 인프라 모듈 및 환경설정 로드 ──

// path: 파일, 폴더, 환경설정 파일 등의 경로를 운영체제별로 편리하게 조작할 수 있게 해주는 Node.js 내장 모듈입니다.
const path = require('path');

// dotenv: .env 파일에 저장된 환경변수(예: DB 주소, 비밀번호, 서버 모드 등)를 process.env에 자동으로 불러오는 라이브러리입니다.
// 여러 환경설정 파일을 순서대로 로드하여, 운영/개발/보안 관련 설정을 모두 process.env에 등록합니다.
const dotenv = require('dotenv');
dotenv.config({ path: path.resolve(process.cwd(), '.env') });                  // 기본 환경설정
dotenv.config({ path: path.resolve(process.cwd(), 'src/config/.env.db') });    // DB 관련 환경설정
dotenv.config({ path: path.resolve(process.cwd(), 'src/config/.env.jwt') });   // JWT 관련 환경설정

// https: 암호화된 안전한 통신(HTTPS 서버)을 만들기 위한 Node.js 내장 모듈입니다.
const https = require('https');

// decrypt: 환경 변수 등 민감한 값(포트번호, DB 정보 등)을 암호화/복호화하는 유틸리티 함수입니다.
const decrypt = require('./src/utils/decrypt');

// app: Express 프레임워크 기반으로 만든 서버의 핵심 라우팅, 미들웨어 객체입니다.
// 아래에서 HTTPS 서버를 만들 때 이 app을 넘겨줍니다.
const app = require('./src/app');

// sslOptions: 서버의 SSL 인증서, 비밀키 등 옵션 객체입니다. 안전한 HTTPS 통신을 위해 사용합니다.
const sslOptions = require('./src/infrastructure/sslOptions');

// recreatePools/connectToDatabase: DB 커넥션 풀 생성 및 장애 복구를 담당하는 함수입니다.
// - recreatePools: 환경설정 변경 시 커넥션 풀 전체 재생성
// - connectToDatabase: DB 연결 및 장애 복구 자동화
const { recreatePools, connectToDatabase } = require('./src/infrastructure/db');

// startDbConnectionMonitor: DB 연결 상태를 주기적으로 모니터링하고 자동 복구를 시도하는 함수입니다.
const { startDbConnectionMonitor } = require('./src/infrastructure/dbConnectionChecker');

// scheduleUpdateJwtSecret: JWT 비밀키를 주기적으로 갱신하여 토큰 위변조, 장기 노출 등 보안 리스크를 줄입니다.
const { scheduleUpdateJwtSecret } = require('./src/middleware/jwtKeyUpdater');

// cleanUpExpiredTokens: 만료된 세션(토큰)을 주기적으로 정리하여 메모리/보안을 효율적으로 관리합니다.
const { cleanUpExpiredTokens } = require('./src/middleware/sessionCleanup');

// logger: 서버 주요 이벤트(시작, 종료, 에러, 요청 등)를 기록하는 커스텀 로깅 모듈입니다. 장애 추적에 필수.
const logger = require('./src/middleware/logger');

// 환경변수에서 암호화된 포트 번호를 복호화하여 HTTPS 서버 실행에 사용합니다.
const httpsPort = decrypt.aesDecrypt(process.env.SERVER_PORT, process.env.KEY);

/**
 * [서버 시작 함수]
 * - 지정한 포트(port)에서 HTTPS 서버를 실행합니다.
 * - 서버 실행이 성공하면 Promise를 resolve(완료)하여 이후 동작이 이어집니다.
 * - 서버 시작 시 로그를 남깁니다.
 */
function startServer(port, handler = app) {
    return new Promise((resolve, reject) => {
        // SSL 옵션과 app(Express 인스턴스)를 이용해 HTTPS 서버를 생성 및 실행
        const server = https.createServer(sslOptions, handler);
        const onError = err => reject(err);
        server.once('error', onError);
        server.listen(port, () => {
            server.removeListener('error', onError);
            logger.info(`HTTPS 서버가 ${port}번 포트에서 실행 중입니다`);
            resolve(server);
        });
    });
}

function redirectToHttps(req, res) {
    let target;
    try {
        if (!req.headers.host || !req.url.startsWith('/')) {
            throw new TypeError('Invalid request host or path');
        }
        target = new URL(`https://${req.headers.host}`);
        if (target.username || target.password || target.pathname !== '/' || target.search || target.hash) {
            throw new TypeError('Invalid request host');
        }
    } catch (error) {
        logger.warn(`HTTPS 리다이렉트 요청 오류: ${error.message}`);
        res.writeHead(400);
        res.end('Invalid request');
        return;
    }

    target.port = '';
    res.writeHead(307, { Location: target.origin + req.url });
    res.end();
}

/**
 * [서버 안전 종료 함수 (graceful shutdown)]
 * - 운영체제에서 서버 종료 신호(SIGTERM, SIGINT 등)를 받으면 호출됨
 * - 서버를 정상적으로 닫고, 종료 과정을 로그로 남깁니다.
 * - 만약 10초 내에 모든 종료가 완료되지 않으면 강제 종료(비정상 상황 대비)
 *
 * @param {object[]} servers - 종료할 서버 인스턴스 목록
 * @param {string} signal - 받은 종료 신호 (예: 'SIGTERM', 'SIGINT')
 */
function gracefulShutdown(servers, signal) {
    logger.info(`${signal} 신호를 받았습니다. 서버를 종료합니다...`);
    Promise.resolve()
        .then(() => Promise.all(servers.map(server => new Promise((resolve, reject) => {
            server.close(err => err ? reject(err) : resolve());
        }))))
        .then(() => logger.info('서버가 정상적으로 종료되었습니다.')) // 종료 성공 로그
        .then(() => process.exit(0))                             // 정상 종료 코드로 프로세스 종료
        .catch(err => {
            logger.error('서버 종료 실패:', err);                // 종료 실패 시 에러 로그
            process.exit(1);                                     // 비정상 종료 코드로 프로세스 종료
        });
    // 10초 내에 종료가 안 되면 강제 종료(비정상 상황 대비, 시스템 보호)
    setTimeout(() => {
        logger.error('서버 종료 시간 초과. 강제 종료합니다.');
        process.exit(1);
    }, 10000);
}

/**
 * [전체 서버 실행 프로세스]
 * - ① JWT 비밀키 갱신 스케줄러 실행 (보안 강화)
 * - ② DB 커넥션 풀 재생성 및 연결/장애 복구 로직 실행
 * - ③ DB 연결 상태 모니터링 시작 (장애 발생 시 자동 복구)
 * - ④ 1시간마다 만료된 세션(토큰) 정리(메모리 누수 및 보안 방지)
 * - ⑤ HTTPS 서버 실행 후 종료 신호(SIGTERM, SIGINT) 수신 시 안전하게 종료
 * - ⑥ 서버 시작에 실패하면 에러 로그를 남기고 비정상 종료 처리
 */
(async () => {
    try {
        // JWT 비밀키 자동 갱신(보안 강화)
        scheduleUpdateJwtSecret();

        // DB 커넥션 풀 전체 재생성(환경설정 변경, 장애 복구 등)
        await recreatePools();

        // DB 커넥션 풀 연결 및 장애 복구(끊어지면 자동 재시도)
        await connectToDatabase();

        // DB 연결 상태 모니터링 및 자동 복구(별도 스케줄러)
        startDbConnectionMonitor();

        // 만료된 JWT 토큰 및 세션을 1시간마다 주기적으로 정리
        setInterval(cleanUpExpiredTokens, 60 * 60 * 1000);

        // 443번 포트에서 앱을 실행하고 기존 포트는 443으로 리다이렉트
        const servers = [await startServer(443)];
        if (Number(httpsPort) !== 443) {
            servers.push(await startServer(httpsPort, redirectToHttps));
        }

        // 서버 종료 신호(SIGTERM, SIGINT) 수신 시 안전하게 종료
        process.on('SIGTERM', () => gracefulShutdown(servers, 'SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown(servers, 'SIGINT'));

    } catch (error) {
        // 서버 시작 중 에러 발생 시 로그 남기고 비정상 종료
        logger.error('서버 시작 중 오류 발생 : ' + error);
        process.exit(1);
    }
})();
