// ── 주요 라이브러리 및 모듈 불러오기 ──

// Express: Node.js에서 가장 많이 쓰이는 웹 서버 프레임워크입니다. 빠른 라우팅과 미들웨어 활용이 장점입니다.
const express = require('express');

// cors: 웹 브라우저에서 다른 서버로 요청할 때 보안 정책(CORS)을 쉽게 허용하는 미들웨어입니다. 외부 서비스와 연동할 때 필수.
const cors = require('cors');

// compression: 서버가 응답할 때 데이터를 압축해서(용량을 줄여) 빠르게 전송할 수 있게 해주는 미들웨어입니다.
const compression = require('compression');

// apiRouter: API 주소(/api)로 들어오는 요청을 따로 관리하기 위한 라우터 객체입니다. 모듈화, 확장성에 유리.
const apiRouter = express.Router();

// body-parser: 클라이언트가 보낸 요청의 내용을(예: JSON, 폼 데이터) 쉽게 읽어올 수 있게 해주는 미들웨어입니다.
const bodyParser = require('body-parser');

// path: 파일의 위치나 경로를 편리하게 다루기 위한 Node.js 내장 모듈입니다. 운영체제별 경로 차이 해결.
const path = require('path');

// logger: 서버에서 일어나는 여러 가지 작업(요청, 오류 등)을 기록(logging)하는 커스텀 모듈입니다. 장애 추적에 필수.
const logger = require('./middleware/logger.js');

// ── 각종 기능별 라우터(컨트롤러) 불러오기 ──
// 서버에서 다양한 기능을 제공하기 위해, 주소별로 파일을 분리해서 관리합니다.
// 각각의 라우터는 해당 기능에 대한 요청만 집중적으로 처리할 수 있습니다.
const commonCode = require('./routes/CommonCode.js');
const loginController = require('./routes/LoginController.js');
const menuList = require('./routes/MenuList.js');
const movePage = require('./routes/MovePage.js');
const pa1_010A = require('./routes/PA1_010A.js');
const PA1_011A = require('./routes/PA1_011A.js'); //추가
const pa1_020A = require('./routes/PA1_020A.js');
const pa1_030A = require('./routes/PA1_030A.js');
const pa1_040A = require('./routes/PA1_040A.js');
const pk1_010A = require('./routes/PK1_010A.js');
const pk1_020A = require('./routes/PK1_020A.js');
const mv1_010A = require('./routes/MV1_010A.js');
const mv1_030A = require('./routes/MV1_030A.js');
const mv1_040A = require('./routes/MV1_040A.js');
const mv1_050A = require('./routes/MV1_050A.js');
const mv2_070A = require('./routes/MV2_070A.js');
const mv2_080A = require('./routes/MV2_080A.js');
const pk2_070A = require('./routes/PK2_070A.js');

// ✅ 이미지 프록시 라우터 추가
const imageProxy = require('./routes/ImageProxy.js');

const checkDbReady = require('./middleware/checkDbReady');

// ── Express 웹 서버 인스턴스 생성 ──
// 이제부터 app 객체를 통해 서버 설정을 할 수 있습니다.
const app = express();

// ── 모든 요청에 대해 로그를 남기는 미들웨어입니다.
// 사용자가 서버에 요청을 보내면, 요청 방법(GET/POST 등)과 주소(URL)을 기록합니다.
app.use((req, res, next) => {
    logger.info(`${req.method} 요청: ${req.originalUrl}`);
    next();
});

// ── 외부 사이트 또는 앱에서 API를 사용할 수 있도록 cors 미들웨어를 적용합니다.
app.use(cors());

// ── 서버의 응답 데이터를 gzip 방식 등으로 압축해서 전송하도록 compression 미들웨어를 적용합니다.
// 주의: 정적 파일 서비스(express.static)보다 먼저 적용해야 압축이 제대로 동작합니다.
app.use(compression());

// ── 클라이언트가 보낸 데이터를 쉽게 읽을 수 있도록 body-parser 미들웨어를 적용합니다.
// JSON 형식과 URL-encoded 형식(폼 데이터)을 모두 지원합니다.
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ── 모든 API 요청 전에 DB 연결 상태를 체크하는 미들웨어입니다.
// DB 연결이 안 되어 있다면 503 에러와 안내 메시지를 반환합니다.
app.use(checkDbReady);

// ── '/api'로 시작하는 주소에 대해 apiRouter를 적용합니다.
// 예시: /api/~~로 들어온 요청을 apiRouter에서 따로 처리할 수 있습니다.
app.use('/api', apiRouter);

// ── 웹 프론트엔드(HTML, CSS, JS 등 정적 파일)를 서비스합니다.
// express.static을 이용해 'web' 폴더 내 파일을 웹에서 직접 접근할 수 있습니다.
// 캐시 최대 1년(maxAge: '1y')까지 사용하도록 설정합니다.
app.use(express.static(path.join(__dirname, '..', 'web'), {
    maxAge: '1y'
}));

// ── 각 기능별 라우트(주소)와 컨트롤러를 연결합니다.
// 예시: /commonCode로 들어온 요청은 commonCode.js에서 처리됩니다.
app.use('/commonCode', commonCode);
app.use('/loginController', loginController);
app.use('/menuList', menuList);
app.use('/movePage', movePage);
app.use('/PA1_010A', pa1_010A);
app.use('/PA1_011A', PA1_011A); // 추가
app.use('/PA1_020A', pa1_020A);
app.use('/PA1_030A', pa1_030A);
app.use('/PA1_040A', pa1_040A);
app.use('/PK1_010A', pk1_010A);
app.use('/PK1_020A', pk1_020A);
app.use('/MV1_010A', mv1_010A);
app.use('/MV1_030A', mv1_030A);
app.use('/MV1_040A', mv1_040A);
app.use('/MV1_050A', mv1_050A);
app.use('/MV2_070A', mv2_070A);
app.use('/MV2_080A', mv2_080A);
app.use('/PK2_070A', pk2_070A);

// ✅ 이미지 프록시 엔드포인트 등록
app.use('/imageProxy', imageProxy);

// ── 서버가 정상적으로 동작 중인지 확인할 수 있는 간단한 API를 만듭니다.
// 웹 브라우저에서 /check 주소로 접속하면 'Server is running' 문구를 확인할 수 있습니다.
app.get("/check", (req, res) => {
    res.status(200).send('Server is running');
});

// ── 웹사이트의 메인 페이지(index.html)를 제공하는 엔드포인트입니다.
// 사용자가 '/'(루트) 주소로 접속하면 index.html 파일을 보여줍니다.
// 실제 운영에서는 SPA 프론트엔드 엔트리로 활용할 수 있습니다.
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'web', 'index.html'));
});

// ── 서버 내부에서 오류가 발생했을 때 처리하는 미들웨어입니다.
// 에러가 발생하면 에러 내용을 로그로 남기고, 사용자에게 500 에러 메시지를 보여줍니다.
// 실제 운영에서는 에러 상세정보 노출을 제한하는 것이 보안에 좋습니다.
app.use((err, req, res, next) => {
    logger.error('오류 발생 : ' + err);
    res.status(500).send('서버 내부 오류가 발생했습니다.');
});

// ── 사용자가 존재하지 않는 주소로 요청했을 때(404 Not Found) 처리하는 미들웨어입니다.
// 없는 주소로 들어온 요청을 기록하고, 사용자에게 404 에러 메시지를 보여줍니다.
// 사용자 경험과 장애 추적에 도움이 됩니다.
app.use((req, res, next) => {
    logger.error('404 error, URL: ' + req.url);
    return res.status(404).send({ error: 'Not found' });
});

// ── 서버 설정(app 객체)을 외부에서 사용할 수 있도록 내보냅니다.
// 다른 파일에서 require하여 app을 불러올 수 있습니다.
module.exports = app;
