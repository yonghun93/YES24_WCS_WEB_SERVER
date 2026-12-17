
// os 모듈: 운영체제 관련 정보를 다루는 내장 모듈입니다.
const os = require('os');
const EOL = os.EOL; // 운영체제별 줄바꿈 문자

// JWT(토큰)를 생성하고 검증할 때 사용하는 라이브러리를 불러옵니다.
const jwt = require('jsonwebtoken');

// 로그인한 사용자의 세션 정보를 관리하는 객체를 불러옵니다.
// 구조 예시: { userId1: Set(토큰1, 토큰2, ...), userId2: Set(토큰3, ...) }
const sessions = require('../config/sessions.js');

/**
 * JWT 토큰 인증을 처리하는 미들웨어 함수입니다.
 * 웹 서버에서 사용자가 요청을 보낼 때마다,
 * - 토큰이 있는지 확인
 * - 토큰이 세션에 등록되어 있는지 확인
 * - 토큰이 변조되지 않았는지, 만료되지 않았는지 체크
 * - 필요한 경우 토큰 자동 갱신
 * - 문제가 없으면 이후 단계(라우터 등)로 진행합니다.
 */
function verifyToken(req, res, next) {
    // 1. 사용자가 보낸 요청 헤더(authorization)에 토큰이 포함되어 있는지 확인합니다.
    const authHeader = req.headers['authorization']; // 'authorization' 헤더에서 값을 꺼냅니다.

    // 만약 authorization 헤더가 없다면, 인증 실패(403) 응답을 보냅니다.
    if (!authHeader) {
        return res.status(403).json({ reason: 'Authorization 헤더가 없습니다.' });
    }

    // 2. Authorization 헤더에서 "Bearer " 접두어를 제거하고, 실제 토큰 값만 남깁니다.
    const token = authHeader.replace('Bearer ', '');

    // 토큰 값이 비어 있다면 인증 실패(403) 응답을 보냅니다.
    if (!token) {
        return res.status(403).json({ reason: '토큰 값이 없습니다.' });
    }

    // 3. 토큰 안에 담겨 있는 사용자 id 값을 꺼냅니다.
    // jwt.decode는 단순히 토큰 내부의 내용을 읽어오는 함수입니다.
    let userId;
    try {
        const payload = jwt.decode(token); // 토큰을 해석해서 payload(내용물)를 가져옵니다.
        userId = payload && payload.id;    // payload 객체가 있고, 그 안에 id가 있으면 꺼냅니다.
        // 만약 id 값이 없다면 오류를 발생시킵니다.
        if (!userId) throw new Error('토큰에 사용자 id가 없습니다.');
    } catch {
        // 토큰 형식이 잘못되었거나 id가 없으면 인증 실패(403) 응답을 보냅니다.
        return res.status(403).json({ reason: '토큰 형식이 올바르지 않습니다.' });
    }

    // 4. 서버에 저장된 세션 정보와 사용자가 보낸 토큰 값이 일치하는지 확인합니다.
    // (세션 값이 다르면, 다른 곳에서 로그인했거나 로그아웃된 상태일 수 있습니다.)
    // if(sessions[userId] !== token)- 중복 로그인 불가일경우
    if (!sessions[userId] || !sessions[userId].has(token)) {
        return res.status(403).json({ reason: '세션 정보가 일치하지 않습니다.'+ EOL + '다시 로그인 해주세요.' });
    }

    /**
     * 5. JWT 토큰을 검증합니다.
     * - jwt.verify는 토큰이 실제로 올바른지(변조되지 않았는지), 만료되지 않았는지 확인해줍니다.
     * - { ignoreExpiration: true } 옵션은 만료 여부를 무시하고 토큰을 검증합니다.
     *   (토큰 만료 여부는 아래에서 직접 체크합니다.)
     * - 검증 성공 시 decoded에 토큰 정보가 들어있고, 실패하면 err에 에러가 들어옵니다.
     */
    jwt.verify(token, process.env.JWT_SECRET, { ignoreExpiration: true }, (err, decoded) => {
        if (err) {
            // 검증 실패(변조, 서명키 변경 등)시 403 반환
            return res.status(403).json({ reason: '토큰 검증에 실패했습니다.'+ EOL + '다시 로그인 해주세요.' });
        }

        // 6. 토큰의 만료 시간을 직접 계산합니다.
        // 현재 시간(now), 만료 시간(exp), 남은 시간(timeToExpire) 계산
        const now = Math.floor(Date.now() / 1000); // 현재 시간(초 단위)
        const exp = decoded.exp;                   // 토큰에 저장된 만료 시간
        const timeToExpire = exp - now;            // 얼마나 남았는지(초)

        // 만약 토큰이 이미 만료되었다면, 세션에서 해당 사용자 정보를 삭제하고 인증 실패(403) 응답
        if (timeToExpire < -1) {
            // delete sessions[decoded.id];- 중복 로그인 불가일경우
            if (sessions[decoded.id]) {
                sessions[decoded.id].delete(token);
                if (sessions[decoded.id].size === 0) {
                    delete sessions[decoded.id];
                }
            }
            return res.status(403).json({ reason: '토큰이 만료되어 로그아웃되었습니다.'+ EOL + '다시 로그인 해주세요.' });
        }

        // 토큰 만료까지 10분 이하로 남았다면, 자동으로 새로운 토큰을 발급해줍니다.
        if (timeToExpire <= 10 * 60 && timeToExpire > 0) {
            // 새로운 토큰 생성 (8시간 유효)
            // const newToken = jwt.sign({ id: decoded.id }, process.env.JWT_SECRET, { expiresIn: '8h' });
            const newToken = jwt.sign({ id: decoded.id }, process.env.JWT_SECRET, { expiresIn: '4h' });
            // 응답 헤더에 새 토큰을 추가
            res.set('x-new-token', newToken);
            // 세션 정보도 갱신
            // sessions[decoded.id] = newToken;- 중복 로그인 불가일경우
            sessions[decoded.id].delete(token); // 기존 토큰 삭제
            sessions[decoded.id].add(newToken); // 새 토큰 추가
            // 사용자 id 정보를 요청 객체에 저장
            req.userId = decoded.id;
            // 다음 단계로 이동(라우터 또는 이후 미들웨어)
            return next();
        }

        // 토큰이 아직 충분히 유효하다면, 사용자 정보를 요청 객체에 저장하고 다음 단계로 이동
        if (timeToExpire > 0) {
            req.userId = decoded.id;
            return next();
        }

        // 기타 경우(토큰 만료 등), 인증 실패(403) 응답
        return res.status(403).json({ reason: '토큰이 만료되었습니다.'+ EOL + '다시 로그인 해주세요.' });
    });
}

// 이 미들웨어 함수를 다른 파일에서 사용할 수 있도록 내보냅니다.
module.exports = verifyToken;
