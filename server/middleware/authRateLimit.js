const { rateLimit } = require('express-rate-limit')

function createAuthRateLimiter({
  windowMs = 15 * 60 * 1000,
  limit = 10,
  skipSuccessfulRequests = false,
} = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests,
    handler(request, response) {
      return response.status(429).json({
        message: 'Too many authentication attempts. Please try again later.',
      })
    },
  })
}

module.exports = createAuthRateLimiter
