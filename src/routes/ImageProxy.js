const express = require('express');
const router = express.Router();
const axios = require('axios');
const logger = require('../middleware/logger');
const dns = require('dns').promises;
const http = require('http');
const https = require('https');

// ✅ ImageProxy에서만 KT DNS 사용
dns.setServers(['168.126.63.1', '168.126.63.2']);
logger.info('✅ ImageProxy DNS 설정:', dns.getServers());

// DNS 해결을 위한 커스텀 에이전트 생성
const createCustomAgent = (protocol) => {
  const Agent = protocol === 'https:' ? https.Agent : http.Agent;
  return new Agent({
    keepAlive: true,
    family: 4, // IPv4 강제
    lookup: (hostname, options, callback) => {
      // dns.resolve4를 사용하여 DNS 조회
      dns.resolve4(hostname)
        .then(addresses => {
          callback(null, addresses[0], 4);
        })
        .catch(err => {
          callback(err);
        });
    }
  });
};

router.get('/', async (req, res) => {
  try {
    const imageUrl = req.query.url;

    logger.info('=== 이미지 프록시 요청 시작 ===');
    logger.info(`📥 요청 URL: ${imageUrl}`);

    // URL 파라미터 검증
    if (!imageUrl) {
      logger.warn('이미지 프록시: URL 파라미터 누락');
      return res.status(400).json({
        error: 'URL 파라미터가 필요합니다.',
        usage: '/imageProxy?url=http://example.com/image.jpg'
      });
    }

    // HTTP/HTTPS 프로토콜 확인
    if (!imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
      logger.warn(`이미지 프록시: 잘못된 URL 형식 - ${imageUrl}`);
      return res.status(400).json({
        error: '유효하지 않은 URL입니다. http:// 또는 https://로 시작해야 합니다.'
      });
    }

    // URL 파싱
    const urlObj = new URL(imageUrl);
    const hostname = urlObj.hostname;
    const protocol = urlObj.protocol;

    logger.info(`🔍 호스트명: ${hostname}`);
    logger.info(`🔍 프로토콜: ${protocol}`);

    // DNS 조회 시도
    let ipAddress;
    try {
      const addresses = await dns.resolve4(hostname);
      ipAddress = addresses[0];
      logger.info(`✅ DNS 조회 성공: ${ipAddress}`);
    } catch (dnsError) {
      logger.error(`❌ DNS 조회 실패: ${hostname} - ${dnsError.message}`);

      return res.status(502).json({
        error: 'DNS 조회 실패',
        message: `도메인을 찾을 수 없습니다: ${hostname}`,
        hint: '서버의 DNS 설정을 확인하세요.'
      });
    }

    logger.info(`이미지 프록시 요청: ${imageUrl}`);
    logger.info('🔄 axios 요청 시작...');

    // 커스텀 에이전트 사용하여 요청
    const response = await axios({
      method: 'GET',
      url: imageUrl,
      responseType: 'arraybuffer',
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'image/*',
        'Connection': 'keep-alive'
      },
      // 커스텀 에이전트 적용
      httpAgent: createCustomAgent('http:'),
      httpsAgent: createCustomAgent('https:'),
    });

    logger.info('✅ axios 요청 성공');
    logger.info(`📦 Status: ${response.status}`);
    logger.info(`📦 Content-Type: ${response.headers['content-type']}`);
    logger.info(`📦 Content-Length: ${response.headers['content-length']}`);

    // Content-Type 설정 (이미지 타입 자동 감지)
    const contentType = response.headers['content-type'] || 'image/jpeg';

    // 캐시 설정 (24시간)
    res.set('Content-Type', contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    res.set('Access-Control-Allow-Origin', '*');

    // 이미지 데이터 전송
    res.send(response.data);

    logger.info(`이미지 프록시 성공: ${imageUrl}`);
    logger.info('=== 이미지 프록시 요청 완료 ===');

  } catch (error) {
    logger.error('❌ 에러 발생:', {
      message: error.message,
      code: error.code,
      hostname: error.hostname,
      url: req.query.url
    });

    logger.error(`이미지 프록시 에러: ${error.message}`, {
      url: req.query.url,
      error: error.toString()
    });

    // 에러 응답
    if (error.code === 'ECONNABORTED') {
      return res.status(504).json({
        error: '이미지 로드 시간 초과',
        message: '이미지 서버 응답이 너무 느립니다.'
      });
    }

    if (error.code === 'ENOTFOUND') {
      return res.status(502).json({
        error: 'DNS 조회 실패',
        message: `도메인을 찾을 수 없습니다: ${error.hostname}`,
        hint: '서버의 인터넷 연결 및 DNS 설정을 확인하세요.',
        requestedUrl: req.query.url
      });
    }

    if (error.response) {
      return res.status(error.response.status).json({
        error: '이미지를 불러올 수 없습니다.',
        statusCode: error.response.status,
        message: error.message
      });
    }

    res.status(500).json({
      error: '이미지 프록시 서버 오류',
      message: error.message,
      code: error.code
    });
  }
});

module.exports = router;