// mssql: MS SQL 서버와 연결 및 쿼리 실행을 위한 Node.js용 라이브러리입니다.
const sql = require('mssql');

// logger: 시스템 주요 이벤트(에러, 연결, 설정 등)를 기록하는 커스텀 로깅 모듈입니다.
const logger = require('../middleware/logger.js');

// decrypt: 환경변수, DB 정보 등 민감한 값을 암호화/복호화하는 유틸리티입니다.
const decrypt = require('../utils/decrypt.js');

// DB 연결 설정 객체(각 DB별로 별도 생성)
let wcs_Config, wms_Config;

/**
 * [DB 환경설정 객체 생성 함수]
 * - 운영 모드(DEV/운영)에 따라 환경변수를 복호화하여 DB 접속정보를 설정합니다.
 * - DEV/운영 모드별 환경변수명이 다르므로 조건 분기합니다.
 * - 설정값은 암호화되어 관리되며, decrypt.aesDecrypt로 복호화해서 사용합니다.
 * - 생성된 설정 객체를 로그로 남기고 반환합니다.
 */
function getDbConfig() {
    if (process.env.SERVER_MODE === 'DEV') {
        // 개발 환경(DB 접속 정보 복호화)
        wcs_Config = {
            port: parseInt(decrypt.aesDecrypt(process.env.WCS_DEV_DB_PORT, process.env.KEY)),
            server: decrypt.aesDecrypt(process.env.WCS_DEV_DB_SERVER, process.env.KEY),
            database: decrypt.aesDecrypt(process.env.WCS_DEV_DB_DATABASE, process.env.KEY),
            user: decrypt.aesDecrypt(process.env.WCS_DEV_DB_USERNAME, process.env.KEY),
            password: decrypt.aesDecrypt(process.env.WCS_DEV_DB_PASSWORD, process.env.KEY),
            options: { encrypt: false, trustServerCertificate: true } // 인증서 관련 옵션
        };
        wms_Config = {
            port: parseInt(decrypt.aesDecrypt(process.env.WMS_DEV_DB_PORT, process.env.KEY)),
            server: decrypt.aesDecrypt(process.env.WMS_DEV_DB_SERVER, process.env.KEY),
            database: decrypt.aesDecrypt(process.env.WMS_DEV_DB_DATABASE, process.env.KEY),
            user: decrypt.aesDecrypt(process.env.WMS_DEV_DB_USERNAME, process.env.KEY),
            password: decrypt.aesDecrypt(process.env.WMS_DEV_DB_PASSWORD, process.env.KEY),
            options: { encrypt: false, trustServerCertificate: true }
        };
    } else {
        // 운영 환경(DB 접속 정보 복호화)
        wcs_Config = {
            port: parseInt(decrypt.aesDecrypt(process.env.WCS_DB_PORT, process.env.KEY)),
            server: decrypt.aesDecrypt(process.env.WCS_DB_SERVER, process.env.KEY),
            database: decrypt.aesDecrypt(process.env.WCS_DB_DATABASE, process.env.KEY),
            user: decrypt.aesDecrypt(process.env.WCS_DB_USERNAME, process.env.KEY),
            password: decrypt.aesDecrypt(process.env.WCS_DB_PASSWORD, process.env.KEY),
            options: { encrypt: false, trustServerCertificate: true }
        };
        wms_Config = {
            port: parseInt(decrypt.aesDecrypt(process.env.WMS_DB_PORT, process.env.KEY)),
            server: decrypt.aesDecrypt(process.env.WMS_DB_SERVER, process.env.KEY),
            database: decrypt.aesDecrypt(process.env.WMS_DB_DATABASE, process.env.KEY),
            user: decrypt.aesDecrypt(process.env.WMS_DB_USERNAME, process.env.KEY),
            password: decrypt.aesDecrypt(process.env.WMS_DB_PASSWORD, process.env.KEY),
            options: { encrypt: false, trustServerCertificate: true }
        };
    }
    // 각 DB 설정 객체를 로그로 남깁니다(보안 감사 및 장애 추적용)
    logger.info(wcs_Config);
    logger.info(wms_Config);

    // 설정 객체 반환
    return { wcs_Config, wms_Config };
}

// DB 커넥션 풀 및 클라이언트/상태 관리 변수
let wcs_pool = null;        // WCS DB 커넥션 풀 객체
let wms_pool = null;        // WMS DB 커넥션 풀 객체
let wcsIsConnected = false; // WCS 연결 여부
let wmsIsConnected = false; // WMS 연결 여부
let wcsClient = null;       // WCS DB 클라이언트 객체
let wmsClient = null;       // WMS DB 클라이언트 객체
let isConnecting = false;   // 중복 연결 방지 플래그

/**
 * [커넥션 풀 객체 생성 함수] (비동기, error 리스너 포함)
 * - 주어진 DB 설정(config)으로 커넥션 풀을 생성합니다.
 * - 풀에서 에러 발생 시 자동으로 풀을 재생성하고, DB 연결도 재시도합니다.
 * - DB 장애 발생 시 서비스가 끊기지 않도록 설계된 구조입니다.
 * - 비동기 재연결: 반드시 외부에서 recreatePools().then(connectToDatabase) 형태로 사용!
 *
 * @param {Object} config - DB 연결 설정 객체
 * @param {string} name - 풀 이름(WCS/WMS)
 * @returns {ConnectionPool} - 생성된 커넥션 풀 객체
 */
function createPool(config, name) {
    const pool = new sql.ConnectionPool(config);
    // 에러 발생 리스너 등록(풀 장애 시 자동 복구)
    pool.on('error', err => {
        logger.error(`[${name}] DB Pool error:`, err);
        // 장애 발생 시 풀 전체 재생성 후 DB 자동 재연결
        recreatePools().then(connectToDatabase);
    });
    return pool;
}

/**
 * [커넥션 풀 전체 재생성 함수] (비동기)
 * - DB 환경설정(getDbConfig)로부터 최신 설정을 받아와서
 * - WCS/WMS 커넥션 풀을 모두 새로 생성합니다.
 * - 장애 상황, 환경설정 변경시 안전하게 재생성할 수 있습니다.
 * - pool/상태/클라이언트 모두 초기화
 */
async function recreatePools() {
    const { wcs_Config, wms_Config } = getDbConfig();
    if (process.env.SERVER_MODE === 'DEV') {
		wcs_pool = await createPool(wcs_Config, 'WCS');
		wcsIsConnected = false;
		wcsClient = null;
    }
    else {
		wcs_pool = await createPool(wcs_Config, 'WCS');
		wms_pool = await createPool(wms_Config, 'WMS');
		wcsIsConnected = false;
		wmsIsConnected = false;
		wcsClient = null;
		wmsClient = null;
    }
}

/**
 * [DB 연결 함수] (비동기, 장애시 자동 재시도)
 * - WCS/WMS DB에 연결을 시도하며, 실패 시 5초마다 재시도합니다.
 * - 연결 성공 시 상태 플래그를 true로 바꾸고, 클라이언트 객체를 저장합니다.
 * - isConnecting 플래그로 동시 연결 시도를 방지하여 안전성을 보장합니다.
 * - 연결이 불안정할 경우에도 자동 복구를 시도할 수 있습니다.
 */
async function connectToDatabase() {
    if (isConnecting) return; // 중복 연결 방지
    isConnecting = true;

    if (process.env.SERVER_MODE === 'DEV') {
		// WCS DB 연결 시도 (연결될 때까지 반복)
		while (!wcsIsConnected) {
			try {
				wcsClient = await wcs_pool.connect();
				wcsIsConnected = true;
				logger.info('WCS DB 연결됨');
			} catch (err) {
				logger.error('WCS DB 연결 실패:', err);
				await new Promise(res => setTimeout(res, 5000)); // 5초 대기 후 재시도
			}
		}
    }
    else {
		// WCS DB 연결 시도 (연결될 때까지 반복)
		while (!wcsIsConnected) {
			try {
				wcsClient = await wcs_pool.connect();
				wcsIsConnected = true;
				logger.info('WCS DB 연결됨');
			} catch (err) {
				logger.error('WCS DB 연결 실패:', err);
				await new Promise(res => setTimeout(res, 5000)); // 5초 대기 후 재시도
			}
		}
		// WMS DB 연결 시도 (연결될 때까지 반복)
		while (!wmsIsConnected) {
			try {
				wmsClient = await wms_pool.connect();
				wmsIsConnected = true;
				logger.info('WMS DB 연결됨');
			} catch (err) {
				logger.error('WMS DB 연결 실패:', err);
				await new Promise(res => setTimeout(res, 5000));
			}
		}
    }
    
    isConnecting = false;
}

/**
 * [커넥션 풀/클라이언트/상태 반환 함수]
 * - 현재 생성된 WCS/WMS 커넥션 풀, 클라이언트, 연결 상태 플래그를 반환합니다.
 * - 외부에서 DB 상태 및 객체를 쉽게 조회/사용할 수 있도록 설계되었습니다.
 */
function getPools() {
    return { wcs_pool, wms_pool, wcsClient, wmsClient, wcsIsConnected, wmsIsConnected };
}

/**
 * [DB 연결상태 체크 함수]
 * - DB 클라이언트와 연결이 살아있는지 간단 쿼리(SQL)로 확인합니다.
 * - 연결이 끊어졌을 경우 false를 반환하여 자동 복구 로직에 활용됩니다.
 *
 * @param {Object} client - DB 클라이언트 객체
 * @param {string} dbName - DB 이름(WCS/WMS)
 * @returns {boolean} - 연결 성공/실패 여부
 */
async function checkDbConnection(client, dbName) {
    try {
        if (!client) return false;
        await client.request().query('SELECT 1'); // 간단 쿼리로 연결 상태 확인
        return true;
    } catch (error) {
        logger.error(`[${dbName}] 연결 체크 실패: ${error}`);
        return false;
    }
}

// 최초 Pool 생성 및 에러 리스너 등록(시작 시점에 안전하게 초기화)
recreatePools();

// 외부에서 사용할 수 있도록 주요 함수/객체를 모듈로 내보냅니다
module.exports = {
    sql,
    recreatePools,
    getPools,
    connectToDatabase,
    checkDbConnection,
};
