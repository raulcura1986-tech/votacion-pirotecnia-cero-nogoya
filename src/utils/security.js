const crypto = require('node:crypto');

function getClientIp(req) {
  const rawIp = req.ip || req.socket?.remoteAddress || 'unknown';
  return String(rawIp).split(',')[0].trim() || 'unknown';
}

function hashValue(value, salt) {
  return crypto
    .createHash('sha256')
    .update(`${salt}:${value || 'unknown'}`, 'utf8')
    .digest('hex');
}

function getVoteHashes(req, salt) {
  return {
    ipHash: hashValue(getClientIp(req), salt),
    userAgentHash: hashValue(req.get('user-agent') || 'unknown', salt)
  };
}

function safeCompare(left, right) {
  const leftText = String(left || '');
  const rightText = String(right || '');
  const leftHash = crypto.createHash('sha256').update(leftText, 'utf8').digest();
  const rightHash = crypto.createHash('sha256').update(rightText, 'utf8').digest();
  return crypto.timingSafeEqual(leftHash, rightHash) && leftText === rightText;
}

function randomToken() {
  return crypto.randomBytes(32).toString('hex');
}

module.exports = {
  getClientIp,
  getVoteHashes,
  hashValue,
  randomToken,
  safeCompare
};
