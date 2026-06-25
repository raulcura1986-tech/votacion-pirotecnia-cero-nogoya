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

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const cost = 16384;
  const blockSize = 8;
  const parallelization = 1;
  const keyLength = 64;
  const hash = crypto
    .scryptSync(String(password), salt, keyLength, { N: cost, r: blockSize, p: parallelization })
    .toString('hex');

  return `scrypt$${cost}$${blockSize}$${parallelization}$${salt}$${hash}`;
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, costText, blockSizeText, parallelizationText, salt, expectedHash] = parts;
  const cost = Number.parseInt(costText, 10);
  const blockSize = Number.parseInt(blockSizeText, 10);
  const parallelization = Number.parseInt(parallelizationText, 10);
  const expected = Buffer.from(expectedHash, 'hex');

  if (!Number.isInteger(cost) || !Number.isInteger(blockSize) || !Number.isInteger(parallelization)) {
    return false;
  }

  const actual = crypto.scryptSync(String(password), salt, expected.length, {
    N: cost,
    r: blockSize,
    p: parallelization
  });

  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function randomToken() {
  return crypto.randomBytes(32).toString('hex');
}

module.exports = {
  getClientIp,
  getVoteHashes,
  hashPassword,
  hashValue,
  randomToken,
  safeCompare,
  verifyPassword
};
