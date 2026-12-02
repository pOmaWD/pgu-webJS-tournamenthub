const crypto = require('node:crypto');
const express = require('express');
const { ValidationError, summarize, validateFacts } = require('./summary');

function keysEqual(provided, expected) {
  const a = Buffer.from(String(provided || ''));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createApp({ internalKey }) {
  if (!internalKey) throw new Error('REPORT_SERVICE_KEY не задан');
  const app = express();
  app.disable('x-powered-by');

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/summary', express.json({ limit: '1mb' }), (req, res) => {
    res.json({ items: summarize(validateFacts(req.body)) });
  });

  app.use((req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Маршрут не найден' } });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: { code: err.code, message: err.message } });
    }
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
      return res
        .status(err.status || 400)
        .json({ error: { code: 'VALIDATION_ERROR', message: 'Некорректное тело запроса' } });
    }
    console.error(err);
    return res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Внутренняя ошибка сервиса' } });
  });

  const guarded = express();
  guarded.disable('x-powered-by');
  guarded.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });
  guarded.use((req, res, next) => {
    if (!keysEqual(req.get('x-internal-key'), internalKey)) {
      return res
        .status(401)
        .json({ error: { code: 'UNAUTHORIZED', message: 'Неверный внутренний ключ' } });
    }
    return next();
  });
  guarded.use(app);
  return guarded;
}

module.exports = { createApp };
