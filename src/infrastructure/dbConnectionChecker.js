// db 모듈에서 커넥션 풀과 연결 함수, 연결 체크 함수를 가져옵니다.
// - getPools: 현재 DB 커넥션 풀 및 연결 상태 반환
// - connectToDatabase: DB 연결 및 자동 복구 함수
// - checkDbConnection: DB 연결 상태를 쿼리로 확인하는 함수
const { getPools, connectToDatabase, checkDbConnection } = require('./db');

/**
 * [DB 연결 상태 모니터링 함수]
 * - WCS/WMS DB 연결 상태를 5초마다 점검합니다.
 * - 연결이 끊어졌거나 비정상일 경우 자동으로 재연결을 시도합니다.
 * - 지속적인 연결 유지와 장애 복구를 위한 핵심 로직입니다.
 */
function startDbConnectionMonitor() {
    // 5초마다 실행되는 타이머(주기적 점검)
    setInterval(async () => {
        // 현재 커넥션 풀 및 연결 상태, 클라이언트 객체를 가져옵니다
        const { wcsIsConnected, wcsClient, wmsIsConnected, wmsClient } = getPools();
		if (process.env.SERVER_MODE === 'DEV') {
			// WCS 연결 상태 점검
			if (wcsIsConnected && wcsClient) {
				// 연결이 살아있는지 쿼리로 확인
				const connected = await checkDbConnection(wcsClient, 'WCS');
				if (!connected) {
					// 연결이 끊어진 경우 상태값 false로 변경 후 재연결 시도
					getPools().wcsIsConnected = false;
					connectToDatabase();
				}
			} else if (!wcsIsConnected) {
				// 연결이 안 되어 있으면 재연결 시도
				connectToDatabase();
			}
	
		}
		else {
			// WCS 연결 상태 점검
			if (wcsIsConnected && wcsClient) {
				// 연결이 살아있는지 쿼리로 확인
				const connected = await checkDbConnection(wcsClient, 'WCS');
				if (!connected) {
					// 연결이 끊어진 경우 상태값 false로 변경 후 재연결 시도
					getPools().wcsIsConnected = false;
					connectToDatabase();
				}
			} else if (!wcsIsConnected) {
				// 연결이 안 되어 있으면 재연결 시도
				connectToDatabase();
			}
	
			// WMS 연결 상태 점검
			if (wmsIsConnected && wmsClient) {
				const connected = await checkDbConnection(wmsClient, 'WMS');
				if (!connected) {
					getPools().wmsIsConnected = false;
					connectToDatabase();
				}
			} else if (!wmsIsConnected) {
				connectToDatabase();
			}
		}
    }, 5000); // 5,000ms = 5초마다 실행
}

// 외부에서 사용할 수 있도록 모듈로 내보냅니다
module.exports = { startDbConnectionMonitor };
