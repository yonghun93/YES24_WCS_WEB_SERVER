
// fs: 파일을 읽고 쓰거나, 인증서 등 바이너리 파일을 다루는 데 사용하는 내장 모듈입니다.
const fs = require('fs');
// path: 파일, 폴더, 환경설정 파일 등의 경로를 운영체제별로 편리하게 조작할 수 있게 해주는 내장 모듈입니다.
const path = require('path');

// 안전한(암호화된) HTTPS 통신을 위해, 서버의 비밀키, 인증서, CA 인증서를 파일에서 읽어옵니다.
// - key: 서버만 알고 있는 비밀키(외부 노출 금지)
// - cert: 서버의 공식 인증서(주로 인증기관에서 발급받음)
// - ca: 인증서 발급기관의 인증서(여기서는 서버 인증서와 동일하게 사용)
module.exports = {
    key: fs.readFileSync(path.join(__dirname, '../../ssl/server.key')),
    cert: fs.readFileSync(path.join(__dirname, '../../ssl/server.crt')),
    ca: fs.readFileSync(path.join(__dirname, '../../ssl/server.crt'))
};