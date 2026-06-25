const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const config = require('./config');
require('./db');

const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');

const app = express();
const cspDirectives = {
  'script-src': ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://unpkg.com'],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:'],
  'connect-src': ["'self'"],
  'frame-ancestors': ["'none'"]
};

if (!config.isProduction) {
  cspDirectives['upgrade-insecure-requests'] = null;
}

app.set('trust proxy', config.trustProxy ? 1 : false);
app.set('view engine', 'ejs');
app.set('views', path.join(process.cwd(), 'views'));

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: cspDirectives
  }
}));

app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser(config.sessionSecret));
app.use(express.static(path.join(process.cwd(), 'public'), {
  maxAge: config.isProduction ? '1d' : 0
}));

app.use(rateLimit({
  windowMs: 1000 * 60 * 15,
  limit: 150,
  standardHeaders: 'draft-8',
  legacyHeaders: false
}));

app.use('/', publicRoutes);
app.use('/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Página no encontrada',
    message: 'La página solicitada no existe.'
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error(error);
  return res.status(500).render('error', {
    title: 'Error del sistema',
    message: 'Ocurrió un problema inesperado. Intentá nuevamente en unos minutos.'
  });
});

app.listen(config.port, () => {
  console.log(`Votación disponible en ${config.baseUrl}/votar`);
  console.log(`Panel administrador en ${config.baseUrl}/admin`);
});
