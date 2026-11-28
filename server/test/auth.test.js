const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const bcrypt = require('bcrypt')
const express = require('express')
const jwt = require('jsonwebtoken')
const createAuthRateLimiter = require('../middleware/authRateLimit')
const User = require('../models/User')

const testSecret = 'test-only-secret-that-is-not-used-by-the-server'
process.env.JWT_SECRET = testSecret

const authRoutes = require('../routes/authRoutes')
const requireAuth = require('../middleware/requireAuth')

const app = express()
app.use(express.json())
app.use('/api/auth', authRoutes)
app.get('/api/protected-test', requireAuth, (request, response) => {
  response.json({ userId: request.userId })
})
app.post(
  '/api/auth-rate-limit-test',
  createAuthRateLimiter({ windowMs: 60_000, limit: 2 }),
  (request, response) => response.status(401).json({ message: 'Authentication failed.' }),
)
app.use((error, request, response, next) => {
  if (error && error.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Request body must be valid JSON.' })
  }
  return next(error)
})

let server
let baseUrl

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('signup rejects invalid input before accessing the database', async () => {
  const response = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: '',
      email: 'not-an-email',
      password: 'short',
    }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.message, 'Please check the submitted details.')
  assert.ok(body.errors.some((error) => error.field === 'name'))
  assert.ok(body.errors.some((error) => error.field === 'email'))
  assert.ok(body.errors.some((error) => error.field === 'password'))
})

test('login rejects invalid input before accessing the database', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: '' }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.message, 'Please check the submitted details.')
  assert.ok(body.errors.length > 0)
})

test('signup and login reject requests with missing required fields', async () => {
  const signup = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  })
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'student@example.com' }),
  })

  assert.equal(signup.status, 400)
  assert.equal(login.status, 400)
  assert.equal((await signup.json()).message, 'Please check the submitted details.')
  assert.equal((await login.json()).message, 'Please check the submitted details.')
})

test('authentication endpoints reject malformed JSON', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"email":',
  })

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { message: 'Request body must be valid JSON.' })
})

test('signup returns a conflict for an email that already exists', async () => {
  const originalFindOne = User.findOne
  User.findOne = async () => ({ id: 'existing-user' })

  try {
    const response = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Student',
        email: 'student@example.com',
        password: 'example-password',
      }),
    })
    const body = await response.json()

    assert.equal(response.status, 409)
    assert.equal(body.message, 'An account with this email already exists.')
  } finally {
    User.findOne = originalFindOne
  }
})

test('signup hashes the password and returns a signed expiring token without private fields', async () => {
  const originalFindOne = User.findOne
  const originalCreate = User.create
  let createdData
  User.findOne = async () => null
  User.create = async (data) => {
    createdData = data
    return {
      id: '507f1f77bcf86cd799439041',
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
    }
  }

  try {
    const response = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'New Student',
        email: 'new.student@example.com',
        password: 'secure-example-password',
      }),
    })
    const body = await response.json()
    const payload = jwt.verify(body.token, testSecret, {
      algorithms: ['HS256'],
      issuer: 'careerpilot-api',
    })

    assert.equal(response.status, 201)
    assert.equal(createdData.password, undefined)
    assert.notEqual(createdData.passwordHash, 'secure-example-password')
    assert.equal(await bcrypt.compare('secure-example-password', createdData.passwordHash), true)
    assert.equal(body.user.passwordHash, undefined)
    assert.equal(body.user.id, '507f1f77bcf86cd799439041')
    assert.equal(payload.sub, body.user.id)
    assert.ok(payload.exp > payload.iat)
  } finally {
    User.findOne = originalFindOne
    User.create = originalCreate
  }
})

test('login verifies a hashed password and returns a signed token', async () => {
  const originalFindOne = User.findOne
  const passwordHash = await bcrypt.hash('correct-password', 4)
  let selectedFields
  User.findOne = () => ({
    select: async (fields) => {
      selectedFields = fields
      return {
        id: '507f1f77bcf86cd799439042',
        name: 'Student',
        email: 'student@example.com',
        passwordHash,
      }
    },
  })

  try {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'student@example.com',
        password: 'correct-password',
      }),
    })
    const body = await response.json()
    const payload = jwt.verify(body.token, testSecret, {
      algorithms: ['HS256'],
      issuer: 'careerpilot-api',
    })

    assert.equal(response.status, 200)
    assert.equal(selectedFields, '+passwordHash')
    assert.equal(payload.sub, body.user.id)
    assert.equal(body.user.passwordHash, undefined)
  } finally {
    User.findOne = originalFindOne
  }
})

test('login rejects an unknown account and an incorrect password with the same response', async () => {
  const originalFindOne = User.findOne
  const passwordHash = await bcrypt.hash('correct-password', 4)
  User.findOne = (query) => ({
    select: async () => query.email === 'unknown@example.com'
      ? null
      : {
        id: '507f1f77bcf86cd799439043',
        name: 'Student',
        email: 'student@example.com',
        passwordHash,
      },
  })

  try {
    const responses = await Promise.all([
      fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'unknown@example.com', password: 'wrong-password' }),
      }),
      fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'student@example.com', password: 'wrong-password' }),
      }),
    ])
    const bodies = await Promise.all(responses.map((response) => response.json()))

    assert.deepEqual(responses.map((response) => response.status), [401, 401])
    assert.equal(bodies[0].message, bodies[1].message)
    assert.equal(bodies[0].token, undefined)
  } finally {
    User.findOne = originalFindOne
  }
})

test('signup handles a duplicate-email database race safely', async () => {
  const originalFindOne = User.findOne
  const originalCreate = User.create
  User.findOne = async () => null
  User.create = async () => {
    const error = new Error('Duplicate key')
    error.code = 11000
    throw error
  }

  try {
    const response = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Student',
        email: 'student@example.com',
        password: 'example-password',
      }),
    })

    const body = await response.json()

    assert.equal(response.status, 409)
    assert.equal(body.message, 'An account with this email already exists.')
  } finally {
    User.findOne = originalFindOne
    User.create = originalCreate
  }
})

test('authentication rate limiter returns 429 after the configured failed attempts', async () => {
  const statuses = []
  for (let index = 0; index < 3; index += 1) {
    const response = await fetch(`${baseUrl}/api/auth-rate-limit-test`, { method: 'POST' })
    statuses.push(response.status)
  }

  assert.deepEqual(statuses, [401, 401, 429])
})

test('authentication middleware rejects a missing token', async () => {
  const response = await fetch(`${baseUrl}/api/protected-test`)

  assert.equal(response.status, 401)
})

test('current-user route rejects a missing token', async () => {
  const response = await fetch(`${baseUrl}/api/auth/me`)

  assert.equal(response.status, 401)
})

test('current-user route rejects invalid and expired tokens', async () => {
  const expiredToken = jwt.sign({}, testSecret, {
    algorithm: 'HS256',
    subject: '507f1f77bcf86cd799439011',
    expiresIn: -1,
    issuer: 'careerpilot-api',
  })

  for (const token of ['not-a-valid-token', expiredToken]) {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    })

    assert.equal(response.status, 401)
  }
})

test('current-user route returns only the authenticated user profile', async () => {
  const userId = '507f1f77bcf86cd799439011'
  const token = jwt.sign({}, testSecret, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: '1h',
    issuer: 'careerpilot-api',
  })
  const originalFindById = User.findById
  User.findById = async (id) => ({
    id,
    name: 'Student',
    email: 'student@example.com',
    passwordHash: 'must-not-be-returned',
  })

  try {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    })

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      user: {
        id: userId,
        name: 'Student',
        email: 'student@example.com',
      },
    })
  } finally {
    User.findById = originalFindById
  }
})

test('authentication middleware accepts a valid token and exposes its subject', async () => {
  const userId = '507f1f77bcf86cd799439011'
  const token = jwt.sign({}, testSecret, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: '1h',
    issuer: 'careerpilot-api',
  })
  const response = await fetch(`${baseUrl}/api/protected-test`, {
    headers: { authorization: `Bearer ${token}` },
  })

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { userId })
})

test('authentication middleware fails closed when the server JWT secret is missing or weak', async () => {
  const configuredSecret = process.env.JWT_SECRET
  try {
    for (const secret of [undefined, 'too-short']) {
      if (secret === undefined) {
        delete process.env.JWT_SECRET
      } else {
        process.env.JWT_SECRET = secret
      }

      const response = await fetch(`${baseUrl}/api/protected-test`, {
        headers: { authorization: `Bearer ${jwt.sign({}, testSecret, {
          algorithm: 'HS256',
          subject: '507f1f77bcf86cd799439044',
          expiresIn: '1h',
          issuer: 'careerpilot-api',
        })}` },
      })
      const body = await response.json()

      assert.equal(response.status, 500)
      assert.equal(body.message, 'Authentication service is not configured.')
      assert.equal(JSON.stringify(body).includes(testSecret), false)
    }
  } finally {
    process.env.JWT_SECRET = configuredSecret
  }
})
