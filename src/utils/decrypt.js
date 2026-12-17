// Node.js 내장 crypto 모듈: 암호화/복호화 관련 기능 제공
const crypto = require('crypto');

// Node.js 내장 readline 모듈: 콘솔에서 사용자 입력 처리
const readline = require('readline');

// ── 암호화 파라미터 상수 정의 ──
const SALT = Buffer.from('S@ltValue12345', 'utf8'); // 키 파생에 사용할 소금값(Salt)
const ITERATIONS = 10000;    // PBKDF2 반복 횟수
const KEYLEN = 32;           // 암호화 키 길이 (32바이트)
const IVLEN = 16;            // IV(초기화 벡터) 길이 (16바이트)

// ── AES-256-CBC 방식으로 base64 인코딩된 문자열 복호화 함수 ──
function aesDecrypt(base64Input, keyStr) {
  // 입력된 base64 문자열을 Buffer로 변환
  const fullCipher = Buffer.from(base64Input, 'base64');

  // 키 스트링과 SALT로 PBKDF2 방식의 암호화 키 생성
  const key = crypto.pbkdf2Sync(keyStr, SALT, ITERATIONS, KEYLEN, 'sha1');

  // 암호문 Buffer에서 앞부분 16바이트(IV)를 추출
  const iv = fullCipher.slice(0, IVLEN);

  // 나머지 부분은 실제 암호화된 데이터(암호문)
  const cipherBytes = fullCipher.slice(IVLEN);

  // AES-256-CBC 방식의 복호화 객체 생성
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);

  // 복호화 수행
  let decrypted = decipher.update(cipherBytes);
  decrypted = Buffer.concat([decrypted, decipher.final()]);

  // 복호화된 결과를 UTF-8 문자열로 반환
  return decrypted.toString('utf8');
}

// ── 콘솔 입력을 받을 수 있는 readline 인터페이스 생성 ──
const rl = readline.createInterface({
  input: process.stdin,  // 표준 입력(키보드)
  output: process.stdout // 표준 출력(콘솔)
});

// ── 복호화 함수 모듈로 외부에 내보내기 ──
module.exports = {
  aesDecrypt
};
