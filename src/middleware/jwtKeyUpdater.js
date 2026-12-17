// 파일 시스템 및 경로 관련 내장 모듈 불러오기
const fs = require('fs');
const path = require('path');

/**
 * 지정한 길이의 랜덤 문자열을 생성하는 함수
 * - JWT 시크릿 등 보안 키 생성에 사용
 */
function generateRandomString(length) {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        // characters에서 랜덤하게 한 글자 선택하여 결과에 추가
        result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return result;
}

/**
 * .env 파일의 JWT_SECRET 값을 새로운 랜덤 값으로 변경하는 함수
 * - 파일에서 기존 키를 읽어와서 새로운 보안키로 치환
 * - 파일을 덮어쓰고, 프로세스 환경 변수도 즉시 반영
 */
function updateJwtSecret() {
    const envPath = path.join(__dirname, '..', '..', '.env'); // .env 파일 경로 설정
    const envFile = fs.readFileSync(envPath, 'utf8');         // 기존 .env 파일 읽기
    const newSecret = generateRandomString(32);               // 새로운 32자리 시크릿 생성

    // JWT_SECRET 값을 새 시크릿으로 치환
    const newEnvFile = envFile.replace(/(JWT_SECRET=).*/, `$1${newSecret}`);
    fs.writeFileSync(envPath, newEnvFile);                   // .env 파일 덮어쓰기

    process.env.JWT_SECRET = newSecret;                      // 현재 프로세스 환경 변수도 즉시 반영
}

/**
 * 매일 자정마다 JWT_SECRET을 자동으로 갱신하는 함수
 * - 자정까지 남은 시간 계산 후 setTimeout으로 갱신 예약
 * - 갱신 후 재귀적으로 다시 예약하여 매일 반복
 */
function scheduleUpdateJwtSecret() {
    const now = new Date();                                                  // 현재 시각
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1); // 다음 자정
    const timeToMidnight = tomorrow - now;                                   // 자정까지 남은 시간(ms)

    setTimeout(() => {
        updateJwtSecret();           // JWT 시크릿 갱신 실행
        scheduleUpdateJwtSecret();   // 다시 예약하여 매일 반복
    }, timeToMidnight);
}

// 외부에서 함수 사용 가능하도록 모듈 내보내기
module.exports = {
    scheduleUpdateJwtSecret
};
