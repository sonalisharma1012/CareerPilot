const jwt = require('jsonwebtoken')
const { getJwtSecret } = require('../lib/jwt')

function requireAuth(request, response, next) {
  const authorization = request.get('authorization')
  const [scheme, token, extra] = authorization ? authorization.split(' ') : []

  if (scheme !== 'Bearer' || !token || extra !== undefined) {
    return response.status(401).json({ message: 'A valid bearer token is required.' })
  }

  let secret
  try {
    secret = getJwtSecret()
  } catch {
    return response.status(500).json({ message: 'Authentication service is not configured.' })
  }

  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: 'careerpilot-api',
    })

    if (typeof payload === 'string' || typeof payload.sub !== 'string') {
      return response.status(401).json({ message: 'The token is invalid or expired.' })
    }

    request.userId = payload.sub
    return next()
  } catch {
    return response.status(401).json({ message: 'The token is invalid or expired.' })
  }
}

module.exports = requireAuth
