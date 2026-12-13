const rateLimit = require('express-rate-limit');

function rateLimitExceededHandler(req, res, next) {
  const err = new Error('Quá nhiều yêu cầu từ thiết bị này. Vui lòng thử lại sau ít phút.');
  err.status = 429;
  return next(err);
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitExceededHandler
});

const apiReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitExceededHandler
});

const searchSuggestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitExceededHandler
});

module.exports = {
  authLimiter,
  apiReadLimiter,
  searchSuggestLimiter,
  rateLimitExceededHandler
};
