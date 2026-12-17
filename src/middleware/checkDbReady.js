// DB 연결 상태를 가져오는 함수(import)
// getPools: 현재 각 DB(WCS, WMS)의 연결 상태와 커넥션 풀 정보를 반환합니다.
const { getPools } = require('../infrastructure/db');

/**
 * [DB 연결상태 확인 미들웨어]
 * - 모든 API 요청 전에 WCS/WMS DB 연결 상태를 체크합니다.
 * - 둘 중 하나라도 연결이 안 되어 있으면 503(Service Unavailable) 에러와 안내 메시지를 반환합니다.
 * - 정상적으로 연결되어 있으면(모두 true) 다음 미들웨어 또는 라우터로 진행합니다.
 */
module.exports = function (req, res, next) {
    // 현재 WCS, WMS DB 연결 상태를 가져옴
    const { wcsIsConnected, wmsIsConnected } = getPools();

	if (process.env.SERVER_MODE === 'DEV') {
		// WCS 연결이 안 되어 있으면
		if (!wcsIsConnected) {
			// 503 에러와 안내 메시지 반환 (클라이언트에 장애 상황 알림)
			return res.status(503).json({ reason: "WCS 데이터베이스 연결 확인 중입니다." });
		}
	}
	else {
		// WCS 연결이 안 되어 있으면
		if (!wcsIsConnected) {
			// 503 에러와 안내 메시지 반환 (클라이언트에 장애 상황 알림)
			return res.status(503).json({ reason: "WCS 데이터베이스 연결 확인 중입니다." });
		}
		// WMS 연결이 안 되어 있으면
		if (!wmsIsConnected) {
			// 503 에러와 안내 메시지 반환 (클라이언트에 장애 상황 알림)
			return res.status(503).json({ reason: "WMS 데이터베이스 연결 확인 중입니다." });
		}
	}
    // 연결 이상 없음 → 다음 미들웨어/핸들러로 진행
    next();
};
