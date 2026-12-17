// fs: 파일을 읽고 쓰거나, 인증서 등 바이너리 파일을 다루는 데 사용하는 내장 모듈입니다.
const fs = require('fs');

// path: 파일, 폴더, 환경설정 파일 등의 경로를 운영체제별로 편리하게 조작할 수 있게 해주는 내장 모듈입니다.
const path = require('path');

// 공식 인증서(*.yes24.com 와일드카드 인증서)를 도메인/IP 접속 구분 없이 모든 접속에 사용합니다.
// ※ IP로 접속하면 인증서 이름(*.yes24.com)과 주소가 달라 브라우저 경고가 표시될 수 있습니다.
// ※ 이전(SNI로 도메인/IP별 인증서 분기) 버전: sslOptions_SNI_BK.js
module.exports = {
    key: fs.readFileSync(path.join(__dirname, '../../ssl/STAR.yes24.com.key')),
    cert: fs.readFileSync(path.join(__dirname, '../../ssl/STAR.yes24.com.crt')),
    ca: fs.readFileSync(path.join(__dirname, '../../ssl/ca-bundle.crt')),
};

