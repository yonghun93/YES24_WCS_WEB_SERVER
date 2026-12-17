// fs: 파일을 읽고 쓰거나, 인증서 등 바이너리 파일을 다루는 데 사용하는 내장 모듈입니다.
const fs = require('fs');

// path: 파일, 폴더, 환경설정 파일 등의 경로를 운영체제별로 편리하게 조작할 수 있게 해주는 내장 모듈입니다.
const path = require('path');

// tls: SNI(접속 도메인)에 따라 인증서를 다르게 적용하기 위해 SecureContext를 생성하는 내장 모듈입니다.
const tls = require('tls');

// 무료 인증서(IP 주소로 접속할 때 사용하던 기존 인증서)
const freeCert = {
    key: fs.readFileSync(path.join(__dirname, '../../ssl/server.key')),
    cert: fs.readFileSync(path.join(__dirname, '../../ssl/server.crt')),
};

// 공식 인증서(wcs.yes24.com 등 *.yes24.com 도메인용 와일드카드 인증서)
// 중간 인증서(ca-bundle)를 cert 뒤에 이어 붙여야 브라우저에 체인이 전달됩니다.
const officialCert = {
    key: fs.readFileSync(path.join(__dirname, '../../ssl/YES24/STAR.yes24.com.key')),
    cert:
        fs.readFileSync(path.join(__dirname, '../../ssl/YES24/STAR.yes24.com.crt'), 'utf8').trim() + '\n' +
        fs.readFileSync(path.join(__dirname, '../../ssl/YES24/ca-bundle.crt'), 'utf8'),
};

// 매 요청마다 파일을 다시 읽지 않도록 미리 SecureContext로 생성해 둡니다.
const freeContext = tls.createSecureContext(freeCert);
const officialContext = tls.createSecureContext(officialCert);

module.exports = {
    // 기본값: SNI 값이 없거나 매칭되지 않을 때(예: IP 주소로 직접 접속) 사용됩니다.
    key: freeCert.key,
    cert: freeCert.cert,

    // 접속한 도메인(servername)에 따라 사용할 인증서를 선택합니다.
    SNICallback: (servername, cb) => {
        if (servername === 'wcs.yes24.com') {
            cb(null, officialContext); // 공식 인증서
        } else {
            cb(null, freeContext); // IP 접속 등 → 무료 인증서
        }
    },
};