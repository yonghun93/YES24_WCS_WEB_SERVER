const express = require('express');
const logger = require('../middleware/logger.js'); // 로거 호출
const verifyToken = require('../middleware/jwt.js'); //토큰 검증
const router = express.Router();

router.post('/chkToken', verifyToken, async (req, res, next) => {
    try {
        logger.info(req.originalUrl + ' ' + JSON.stringify(req.body));

        return res.status(200).json({ reason: 'MovePage is Succeed' });
    } catch (error) {

        logger.error(error);
        // 에러가 발생하면 500 에러 반환 (또는 next(error)로 핸들러로 넘겨도 됨)
        return res.status(500).json({ reason: '서버 내부 오류가 발생했습니다.' });
    }
});

module.exports = router;