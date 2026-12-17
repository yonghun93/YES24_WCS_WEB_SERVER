const path = require('path');
const Service = require('node-windows').Service;

const rootDir = path.join(__dirname, '..', '..');

// 서비스 객체 생성
var svc = new Service({
    name: 'TASK_PDA_SERVER',             // 서비스의 이름
    description: 'PDA Web Server 서비스',      // 서비스의 설명
    script: path.join(rootDir, 'server.js'), // 루트 기준 server.js
    workingDirectory: rootDir,               // 항상 루트 폴더로 설정
});

// 서비스가 설치된 후에 'install' 이벤트가 발생합니다.
svc.on('install', function(){
    svc.start();    // 서비스를 시작합니다.
});

svc.install();    // 서비스를 설치합니다.
