// JWT 토큰을 생성하고 해석할 때 사용하는 라이브러리입니다.
const jwt = require('jsonwebtoken');

// 로그인한 사용자별로 토큰 정보를 저장하는 객체입니다.
// 구조 예시: { userId1: Set(토큰1, 토큰2, ...), userId2: Set(토큰3, ...) }
const sessions = require('../config/sessions.js');

/**
 * 이 함수는 서버 메모리(sessions)에 저장된 모든 사용자 토큰 중
 * 만료된 토큰을 찾아서 자동으로 삭제합니다.
 * 즉, 오래된 토큰이 쌓여 메모리가 낭비되는 것을 방지합니다.
 */
function cleanUpExpiredTokens() {
    // 현재 시간(초 단위)을 구합니다.
    const now = Math.floor(Date.now() / 1000);

    // 모든 사용자(userId)별로 반복합니다.
    for (const userId in sessions) {
        const tokensToDelete = []; // 삭제할 토큰 목록을 담을 배열

        // 해당 사용자의 모든 토큰을 하나씩 검사합니다.
        sessions[userId].forEach(token => {
            try {
                // 토큰의 내부 정보를 꺼냅니다.
                const payload = jwt.decode(token);
                // payload가 없거나, 만료(exp) 정보가 없거나, 이미 만료(exp < 현재시간)이면 삭제 대상에 추가
                if (!payload || !payload.exp || payload.exp < now) {
                    tokensToDelete.push(token);
                }
            } catch {
                // 토큰 해석 중 에러가 나면(잘못된 토큰), 삭제 대상에 추가
                tokensToDelete.push(token);
            }
        });

        // 삭제할 토큰들을 세션에서 제거합니다.
        tokensToDelete.forEach(token => {
            if (sessions[userId]) {
                sessions[userId].delete(token);
            }
        });

        // 만약 해당 사용자의 토큰이 모두 삭제되어 Set이 비었다면, 사용자 자체도 세션에서 제거합니다.
        if (sessions[userId].size === 0) {
            delete sessions[userId];
        }
    }
}

// 이 함수를 다른 파일에서도 사용할 수 있도록 내보냅니다.
module.exports = {
    cleanUpExpiredTokens
};
