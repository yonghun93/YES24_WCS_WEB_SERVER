const path = require('path');
const Service = require('node-windows').Service;

const rootDir = path.join(__dirname, '..', '..');

// 서비스 객체를 생성합니다.
var svc = new Service({
    name: 'TASK_PDA_SERVER',    // 서비스의 이름
    description: 'PDA Web Server 서비스',    // 서비스의 설명
    script: path.join(rootDir, 'server.js'),         // 루트 기준 server.js
});

// 서비스가 제거된 후에 'uninstall' 이벤트가 발생합니다.
svc.on('uninstall',function(){
    console.log('Uninstall complete.');
    console.log('The service exists: ',svc.exists);
});

// 서비스를 제거합니다.
svc.uninstall();