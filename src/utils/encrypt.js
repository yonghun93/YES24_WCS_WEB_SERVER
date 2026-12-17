const crypto = require('crypto');
const readline = require('readline');
 
const SALT = Buffer.from('S@ltValue12345', 'utf8');
const ITERATIONS = 10000;
const KEYLEN = 32;
const IVLEN = 16;
 
function aesEncryptor(plainText, keyStr) {
  const key = crypto.pbkdf2Sync(keyStr, SALT, ITERATIONS, KEYLEN, 'sha1');
  const iv = crypto.randomBytes(IVLEN);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(plainText, 'utf8');
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  const result = Buffer.concat([iv, encrypted]);
  return result.toString('base64');
}
 
// 터미널 입력 받기 설정
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});
 
// 평문 입력 받기
rl.question('암호화할 평문을 입력하세요: ', (plainText) => {
  // 키 입력 받기
  rl.question('암호화 키를 입력하세요: ', (keyStr) => {
    const encrypted = aesEncryptor(plainText, keyStr);
    console.log('\n암호화된 결과 (Base64):');
    console.log(encrypted);
    rl.close();
  });
});