const bcrypt = require('bcrypt')
const { body, validationResult } = require('express-validator')
const express = require('express')
const jwt = require('jsonwebtoken')
const createAuthRateLimiter = require('../middleware/authRateLimit')
const requireAuth = require('../middleware/requireAuth')
const { getJwtSecret } = require('../lib/jwt')
const User = require('../models/User')

const router = express.Router()
const PASSWORD_SALT_ROUNDS = 12
const signupRateLimiter = createAuthRateLimiter()
const loginRateLimiter = createAuthRateLimiter({ skipSuccessfulRequests: true })

const validateSignup = [
  body('name')
    .isString().withMessage('Name must be text.')
    .bail()
    .trim()
    .notEmpty().withMessage('Name is required.')
    .isLength({ max: 100 }).withMessage('Name must be 100 characters or fewer.'),
  body('email')
    .isString().withMessage('Email must be text.')
    .bail()
    .trim()
    .isEmail().withMessage('Enter a valid email address.')
    .normalizeEmail(),
  body('password')
    .isString().withMessage('Password must be text.')
    .bail()
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
    .custom((password) => Buffer.byteLength(password, 'utf8') <= 72)
    .withMessage('Password must be no more than 72 bytes.'),
]

const validateLogin = [
  body('email')
    .isString().withMessage('Email must be text.')
    .bail()
    .trim()
    .isEmail().withMessage('Enter a valid email address.')
    .normalizeEmail(),
  body('password')
    .isString().withMessage('Password must be text.')
    .bail()
    .notEmpty().withMessage('Password is required.')
    .custom((password) => Buffer.byteLength(password, 'utf8') <= 72)
    .withMessage('Password must be no more than 72 bytes.'),
]

function sendValidationErrors(request, response) {
  const errors = validationResult(request)
  if (errors.isEmpty()) {
    return false
  }

  response.status(400).json({
    message: 'Please check the submitted details.',
    errors: errors.array().map(({ path, msg }) => ({ field: path, message: msg })),
  })
  return true
}

function createToken(userId) {
  return jwt.sign({}, getJwtSecret(), {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: '1h',
    issuer: 'careerpilot-api',
  })
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  }
}

function logAuthError(action, error) {
  console.error(`${action} request failed.`, {
    name: error instanceof Error ? error.name : 'UnknownError',
    code: error && typeof error === 'object' ? error.code : undefined,
  })
}

router.get('/me', requireAuth, async (request, response) => {
  try {
    const user = await User.findById(request.userId)
    if (!user) {
      return response.status(404).json({ message: 'User account was not found.' })
    }

    return response.status(200).json({ user: publicUser(user) })
  } catch (error) {
    logAuthError('Current user', error)
    return response.status(500).json({ message: 'Unable to load your account right now.' })
  }
})

router.post('/signup', signupRateLimiter, validateSignup, async (request, response) => {
  if (sendValidationErrors(request, response)) {
    return
  }

  const { name, email, password } = request.body

  try {
    const existingUser = await User.findOne({ email })
    if (existingUser) {
      return response.status(409).json({ message: 'An account with this email already exists.' })
    }

    const passwordHash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS)
    const user = await User.create({ name, email, passwordHash })

    return response.status(201).json({
      message: 'Account created successfully.',
      user: publicUser(user),
      token: createToken(user.id),
    })
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 11000) {
      return response.status(409).json({ message: 'An account with this email already exists.' })
    }

    logAuthError('Signup', error)
    return response.status(500).json({ message: 'Unable to create your account right now.' })
  }
})

router.post('/login', loginRateLimiter, validateLogin, async (request, response) => {
  if (sendValidationErrors(request, response)) {
    return
  }

  const { email, password } = request.body

  try {
    const user = await User.findOne({ email }).select('+passwordHash')
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return response.status(401).json({ message: 'Email or password is incorrect.' })
    }

    return response.status(200).json({
      message: 'Login successful.',
      user: publicUser(user),
      token: createToken(user.id),
    })
  } catch (error) {
    logAuthError('Login', error)
    return response.status(500).json({ message: 'Unable to log in right now.' })
  }
})

module.exports = router
