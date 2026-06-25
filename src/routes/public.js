const express = require('express');
const db = require('../db');
const config = require('../config');
const { getVoteHashes, safeCompare } = require('../utils/security');

const router = express.Router();
const VOTE_COOKIE = 'voto_pirotecnia_cero_nogoya';

function publicVoteUrl() {
  return `${config.baseUrl}/votar`;
}

function shareText(url) {
  return `Participá de la votación sobre Pirotecnia Cero en Nogoyá: ${url}`;
}

function storageKey(settings) {
  return `pirotecnia-cero-nogoya-voted:${settings.vote_round}`;
}

function hasCurrentVoteCookie(req, settings) {
  const cookieValue = req.signedCookies[VOTE_COOKIE];
  return Boolean(cookieValue && safeCompare(cookieValue, settings.vote_round));
}

function renderVotingPage(req, res, extra = {}) {
  const settings = db.getSettings();
  const options = db.getOptions();
  const { ipHash, userAgentHash } = getVoteHashes(req, config.voteHashSalt);
  const duplicateByCookie = hasCurrentVoteCookie(req, settings);
  const duplicateByHash = db.hasVote(ipHash, userAgentHash);
  const success = req.query.gracias === '1' || extra.success === true;
  const repeated = !success && (req.query.estado === 'repetido' || duplicateByCookie || duplicateByHash);
  const closed = Number(settings.is_active) !== 1;
  const optionError = req.query.error === 'opcion' || extra.optionError === true;
  const url = publicVoteUrl();
  const text = shareText(url);

  res.render('vote', {
    settings,
    options,
    closed,
    success,
    repeated,
    optionError,
    shareUrl: url,
    shareText: text,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(text)}`,
    facebookUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`,
    storageKey: storageKey(settings)
  });
}

router.get('/', renderVotingPage);
router.get('/votar', renderVotingPage);

router.post('/votar', (req, res, next) => {
  try {
    const settings = db.getSettings();
    if (Number(settings.is_active) !== 1) {
      return res.redirect('/votar?estado=cerrada');
    }

    const rawOptionId = Array.isArray(req.body.option_id) ? req.body.option_id[0] : req.body.option_id;
    const optionId = Number.parseInt(rawOptionId, 10);
    const clientAlreadyVoted = String(req.body.client_voted || '') === '1';
    const { ipHash, userAgentHash } = getVoteHashes(req, config.voteHashSalt);

    if (
      clientAlreadyVoted ||
      hasCurrentVoteCookie(req, settings) ||
      db.hasVote(ipHash, userAgentHash)
    ) {
      return res.redirect('/votar?estado=repetido');
    }

    if (!Number.isInteger(optionId) || !db.getOptionById(optionId)) {
      return res.redirect('/votar?error=opcion');
    }

    db.createVote(optionId, ipHash, userAgentHash);
    res.cookie(VOTE_COOKIE, settings.vote_round, {
      signed: true,
      httpOnly: true,
      sameSite: 'lax',
      secure: config.secureCookies,
      maxAge: 1000 * 60 * 60 * 24 * 365
    });

    return res.redirect('/votar?gracias=1');
  } catch (error) {
    if (error && String(error.code).startsWith('SQLITE_CONSTRAINT')) {
      return res.redirect('/votar?estado=repetido');
    }
    return next(error);
  }
});

module.exports = router;
