const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const config = require('../config');
const { randomToken, safeCompare } = require('../utils/security');

const router = express.Router();
const ADMIN_COOKIE = 'admin_pirotecnia_cero';
const CSRF_COOKIE = 'admin_csrf_pirotecnia_cero';

const loginLimiter = rateLimit({
  windowMs: 1000 * 60 * 10,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: 'Demasiados intentos. Probá nuevamente en unos minutos.'
});

function cookieOptions(maxAge) {
  return {
    signed: true,
    httpOnly: true,
    sameSite: 'lax',
    secure: config.secureCookies,
    path: '/admin',
    maxAge
  };
}

function publicVoteUrl() {
  return `${config.baseUrl}/votar`;
}

function encodeSession(payload) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeSession(raw) {
  try {
    return JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function readAdminSession(req) {
  const raw = req.signedCookies[ADMIN_COOKIE];
  if (!raw) return null;

  const session = decodeSession(raw);
  if (!session || !session.user || !session.issuedAt) return null;

  const issuedAt = Number(session.issuedAt);
  if (!Number.isFinite(issuedAt)) return null;
  if (Date.now() - issuedAt > config.adminSessionMaxAgeMs) return null;
  if (!safeCompare(session.user, config.adminUser)) return null;

  return session;
}

function setAdminSession(res) {
  res.cookie(
    ADMIN_COOKIE,
    encodeSession({ user: config.adminUser, issuedAt: Date.now() }),
    cookieOptions(config.adminSessionMaxAgeMs)
  );
}

function clearAdminCookies(res) {
  const base = {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.secureCookies,
    path: '/admin'
  };
  res.clearCookie(ADMIN_COOKIE, base);
  res.clearCookie(CSRF_COOKIE, base);
}

function issueCsrfToken(res) {
  const token = randomToken();
  res.cookie(CSRF_COOKIE, token, cookieOptions(config.adminSessionMaxAgeMs));
  return token;
}

function validateCsrf(req, res, next) {
  const cookieToken = req.signedCookies[CSRF_COOKIE];
  const bodyToken = req.body?._csrf;
  if (!cookieToken || !bodyToken || !safeCompare(cookieToken, bodyToken)) {
    return res.status(403).render('error', {
      title: 'Solicitud no válida',
      message: 'No se pudo validar el formulario. Volvé a intentarlo desde la página correspondiente.'
    });
  }
  return next();
}

function requireAdmin(req, res, next) {
  const session = readAdminSession(req);
  if (!session) {
    clearAdminCookies(res);
    return res.redirect('/admin');
  }

  res.locals.adminUser = session.user;
  return next();
}

function renderLogin(req, res, options = {}) {
  res.render('admin-login', {
    csrfToken: issueCsrfToken(res),
    error: options.error || null,
    publicUrl: publicVoteUrl()
  });
}

function noticeFromQuery(req) {
  const notices = {
    activated: 'La votación está activa.',
    closed: 'La votación fue cerrada.',
    reset: 'Todos los votos fueron borrados.',
    reset_required: 'Para reiniciar votos escribí BORRAR exactamente.'
  };
  return notices[String(req.query.notice || '')] || null;
}

function renderDashboard(req, res) {
  const settings = db.getSettings();
  const results = db.getResults();

  res.render('admin-dashboard', {
    csrfToken: issueCsrfToken(res),
    settings,
    results,
    publicUrl: publicVoteUrl(),
    notice: noticeFromQuery(req)
  });
}

router.get('/', (req, res) => {
  if (readAdminSession(req)) {
    return renderDashboard(req, res);
  }
  return renderLogin(req, res);
});

router.post('/login', loginLimiter, validateCsrf, (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  if (safeCompare(username, config.adminUser) && safeCompare(password, config.adminPassword)) {
    setAdminSession(res);
    return res.redirect('/admin');
  }

  return renderLogin(req, res, { error: 'Usuario o contraseña incorrectos.' });
});

router.post('/status', requireAdmin, validateCsrf, (req, res) => {
  const action = String(req.body.action || '');
  if (action === 'activate') {
    db.setVotingActive(true);
    return res.redirect('/admin?notice=activated');
  }
  if (action === 'close') {
    db.setVotingActive(false);
    return res.redirect('/admin?notice=closed');
  }
  return res.redirect('/admin');
});

router.post('/reset', requireAdmin, validateCsrf, (req, res) => {
  if (String(req.body.confirm_reset || '').trim() !== 'BORRAR') {
    return res.redirect('/admin?notice=reset_required');
  }
  db.resetVotes();
  return res.redirect('/admin?notice=reset');
});

router.post('/logout', requireAdmin, validateCsrf, (req, res) => {
  clearAdminCookies(res);
  return res.redirect('/admin');
});

module.exports = router;
