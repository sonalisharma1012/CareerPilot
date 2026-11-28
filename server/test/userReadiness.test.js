const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')
const DsaProgress = require('../models/DsaProgress')
const User = require('../models/User')
const readinessRoutes = require('../routes/readinessRoutes')
const skillsRoutes = require('../routes/skillsRoutes')
const userRoutes = require('../routes/userRoutes')

const testSecret = 'profile-readiness-test-secret-not-used-in-production'
process.env.JWT_SECRET = testSecret

const app = express()
app.use(express.json())
app.use('/api/users', userRoutes)
app.use('/api/skills', skillsRoutes)
app.use('/api/readiness', readinessRoutes)

const userA = '507f1f77bcf86cd799439031'
const userB = '507f1f77bcf86cd799439032'

let server
let baseUrl

function tokenFor(userId) {
  return jwt.sign({}, testSecret, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: '1h',
    issuer: 'careerpilot-api',
  })
}

function userRecord(overrides = {}) {
  return {
    id: userA,
    name: 'Student',
    email: 'student@example.com',
    skills: ['JavaScript'],
    targetRole: 'Backend Developer',
    preferredLocation: 'Remote',
    careerInterests: ['Web development'],
    university: 'Example University',
    degree: 'B.S. Computer Science',
    graduationYear: 2027,
    portfolioUrl: 'https://example.com',
    passwordHash: 'must-not-be-returned',
    role: 'admin',
    save: async function save() {},
    ...overrides,
  }
}

async function request(path, { method = 'GET', userId = userA, token, body } = {}) {
  const headers = {}
  if (token !== null) {
    headers.authorization = `Bearer ${token || tokenFor(userId)}`
  }
  if (body !== undefined) {
    headers['content-type'] = 'application/json'
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function withStubs(models, run) {
  const originals = new Map()
  for (const [model, stubs] of models) {
    originals.set(model, Object.fromEntries(Object.keys(stubs).map((key) => [key, model[key]])))
    Object.assign(model, stubs)
  }

  try {
    await run()
  } finally {
    for (const [model, methods] of originals) {
      Object.assign(model, methods)
    }
  }
}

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

test('profile, skills, and readiness endpoints reject missing and invalid tokens', async () => {
  const paths = ['/api/users/me', '/api/skills', '/api/readiness']
  for (const path of paths) {
    const missing = await request(path, { token: null })
    const invalid = await request(path, { token: 'invalid-token' })
    assert.equal(missing.status, 401, `${path} must reject missing tokens`)
    assert.equal(invalid.status, 401, `${path} must reject invalid tokens`)
  }
})

test('GET /api/users/me returns only the authenticated user safe profile', async () => {
  let requestedUserId
  await withStubs([[User, {
    findById: async (id) => {
      requestedUserId = id
      return userRecord({ id })
    },
  }]], async () => {
    const response = await request('/api/users/me', { userId: userB })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(requestedUserId, userB)
    assert.deepEqual(body.user, {
      id: userB,
      name: 'Student',
      email: 'student@example.com',
      skills: ['JavaScript'],
      targetRole: 'Backend Developer',
      preferredLocation: 'Remote',
      careerInterests: ['Web development'],
      university: 'Example University',
      degree: 'B.S. Computer Science',
      graduationYear: 2027,
      portfolioUrl: 'https://example.com',
    })
    assert.equal(JSON.stringify(body).includes('passwordHash'), false)
    assert.equal(JSON.stringify(body).includes('admin'), false)
  })
})

test('PUT /api/users/me updates allowed fields for only the authenticated user', async () => {
  let requestedUserId
  let saved = false
  await withStubs([[User, {
    findById: async (id) => {
      requestedUserId = id
      return userRecord({
        id,
        save: async function save() {
          saved = true
        },
      })
    },
  }]], async () => {
    const response = await request('/api/users/me', {
      method: 'PUT',
      userId: userB,
      body: {
        name: ' Updated Student ',
        targetRole: 'Software Engineer',
        preferredLocation: 'Toronto',
        careerInterests: ['Systems', 'systems', 'Cloud'],
        university: ' Example University ',
        degree: 'B.S. Computer Science',
        graduationYear: 2028,
        portfolioUrl: 'https://portfolio.example',
      },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(requestedUserId, userB)
    assert.equal(saved, true)
    assert.equal(body.user.name, 'Updated Student')
    assert.deepEqual(body.user.careerInterests, ['Systems', 'Cloud'])
    assert.equal(body.user.university, 'Example University')
    assert.equal(body.user.graduationYear, 2028)
    assert.equal(body.user.portfolioUrl, 'https://portfolio.example/')
    assert.equal(body.user.role, undefined)
    assert.equal(body.user.passwordHash, undefined)
  })
})

test('PUT /api/users/me rejects privileged, unsupported, and invalid profile fields', async () => {
  let lookupCalled = false
  await withStubs([[User, {
    findById: async () => {
      lookupCalled = true
      return userRecord()
    },
  }]], async () => {
    const privileged = await request('/api/users/me', {
      method: 'PUT',
      body: { role: 'admin' },
    })
    const crossUser = await request('/api/users/me', {
      method: 'PUT',
      body: { userId: userA, name: 'Other account' },
    })
    const unsupported = await request('/api/users/me', {
      method: 'PUT',
      body: { email: 'attacker@example.com' },
    })
    const invalidSkills = await request('/api/users/me', {
      method: 'PUT',
      body: { skills: ['JavaScript', 5] },
    })
    const invalidYear = await request('/api/users/me', {
      method: 'PUT',
      body: { graduationYear: 'next year' },
    })
    const invalidPortfolio = await request('/api/users/me', {
      method: 'PUT',
      body: { portfolioUrl: 'javascript:alert(1)' },
    })
    const empty = await request('/api/users/me', { method: 'PUT', body: {} })

    assert.equal(privileged.status, 400)
    assert.equal(crossUser.status, 400)
    assert.equal(unsupported.status, 400)
    assert.equal(invalidSkills.status, 400)
    assert.equal(invalidYear.status, 400)
    assert.equal(invalidPortfolio.status, 400)
    assert.equal(empty.status, 400)
    assert.equal(lookupCalled, false)
  })
})

test('GET /api/skills returns the authenticated user skills only', async () => {
  let requestedUserId
  let selectedFields
  await withStubs([[User, {
    findById: (id) => {
      requestedUserId = id
      return {
        select: async (fields) => {
          selectedFields = fields
          return { skills: ['Go', 'MongoDB'] }
        },
      }
    },
  }]], async () => {
    const response = await request('/api/skills', { userId: userB })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(requestedUserId, userB)
    assert.equal(selectedFields, 'skills skillDetails')
    assert.deepEqual(body, {
      skills: [
        { name: 'Go', category: 'Other', proficiency: 'Not specified' },
        { name: 'MongoDB', category: 'Other', proficiency: 'Not specified' },
      ],
    })
  })
})

test('PUT /api/skills saves validated, deduplicated skills only to the current user', async () => {
  let requestedUserId
  let saved = false
  await withStubs([[User, {
    findById: async (id) => {
      requestedUserId = id
      return userRecord({
        id,
        save: async function save() {
          saved = true
        },
      })
    },
  }]], async () => {
    const response = await request('/api/skills', {
      method: 'PUT',
      userId: userB,
      body: { skills: [' Node.js ', 'node.js', 'SQL'] },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(requestedUserId, userB)
    assert.equal(saved, true)
    assert.deepEqual(body.skills, [
      { name: 'Node.js', category: 'Other', proficiency: 'Not specified' },
      { name: 'SQL', category: 'Other', proficiency: 'Not specified' },
    ])
    assert.deepEqual(userRecord({ skillDetails: body.skills }).skillDetails, body.skills)
  })
})

test('PUT /api/skills validates skill names, categories, proficiency and unsupported fields', async () => {
  const invalidValues = await request('/api/skills', {
    method: 'PUT',
    body: { skills: ['JavaScript', ''] },
  })
  const unsupportedField = await request('/api/skills', {
    method: 'PUT',
    body: { skills: [], role: 'admin' },
  })
  const crossUserField = await request('/api/skills', {
    method: 'PUT',
    body: { skills: [], userId: userA },
  })
  const nonArray = await request('/api/skills', {
    method: 'PUT',
    body: { skills: 'JavaScript' },
  })
  const invalidMetadata = await request('/api/skills', {
    method: 'PUT',
    body: { skills: [{ name: 'React', category: 'Unknown', proficiency: 'Expert' }] },
  })

  assert.equal(invalidValues.status, 400)
  assert.equal(unsupportedField.status, 400)
  assert.equal(crossUserField.status, 400)
  assert.equal(nonArray.status, 400)
  assert.equal(invalidMetadata.status, 400)
})

test('PUT /api/skills persists updates and removals for only the authenticated user', async () => {
  let requestedUserId
  let user
  await withStubs([[User, {
    findById: async (id) => {
      requestedUserId = id
      user = userRecord({
        id,
        skillDetails: [{ name: 'React', category: 'Technical', proficiency: 'Beginner' }],
        save: async function save() {},
      })
      return user
    },
  }]], async () => {
    const response = await request('/api/skills', {
      method: 'PUT',
      userId: userB,
      body: {
        skills: [{ name: 'React', category: 'Technical', proficiency: 'Advanced' }],
      },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(requestedUserId, userB)
    assert.deepEqual(user.skillDetails, [
      { name: 'React', category: 'Technical', proficiency: 'Advanced' },
    ])
    assert.deepEqual(user.skills, ['React'])
    assert.deepEqual(body.skills, user.skillDetails)
  })
})

test('GET /api/readiness calculates a transparent profile, skills, and DSA score for the authenticated user', async () => {
  let dsaFilter
  await withStubs([
    [User, { findById: async (id) => userRecord({
      id,
      skillDetails: [{ name: 'JavaScript' }, { name: 'Node.js' }, { name: 'MongoDB' }, { name: 'SQL' }, { name: 'React' }, { name: 'Duplicate', category: 'Other' }, { name: 'duplicate' }],
    }) }],
    [DsaProgress, {
      find: (filter) => {
        dsaFilter = filter
        return {
          select: () => ({
            lean: async () => [
              { solved: true, status: 'Solved' },
              { solved: true, status: 'Solved' },
              { solved: false, status: 'Attempted' },
            ],
          }),
        }
      },
    }],
  ], async () => {
    const response = await request('/api/readiness', { userId: userB })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.readiness.score, 76)
    assert.equal(body.readiness.maximumScore, 100)
    assert.match(body.readiness.scoreType, /estimate.*not a guarantee of placement/)
    assert.equal(body.readiness.formula, 'Profile details (up to 40) + saved skills (up to 30) + solved DSA problems (up to 30).')
    assert.deepEqual(body.readiness.factors.map((factor) => [factor.key, factor.earned, factor.maximum]), [
      ['profile', 40, 40],
      ['skills', 30, 30],
      ['dsa', 6, 30],
    ])
    assert.deepEqual(body.readiness.missingAreas, ['8 more solved DSA problem(s)'])
    assert.equal(body.readiness.recommendations.length, 1)
    assert.deepEqual(body.readiness.activity, {
      skills: 6,
      dsaTotal: 3,
      dsaSolved: 2,
    })
    assert.equal(dsaFilter.user, userB)
  })
})

test('GET /api/readiness scores partial data and recommends the missing profile, skill, and DSA areas', async () => {
  await withStubs([
    [User, { findById: async (id) => userRecord({
      id,
      targetRole: '',
      preferredLocation: '',
      skills: [],
    }) }],
    [DsaProgress, { find: () => ({ select: () => ({ lean: async () => [] }) }) }],
  ], async () => {
    const response = await request('/api/readiness')
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.readiness.score, 24)
    assert.deepEqual(body.readiness.activity, {
      skills: 0,
      dsaTotal: 0,
      dsaSolved: 0,
    })
    assert.deepEqual(body.readiness.factors.map((factor) => factor.earned), [24, 0, 0])
    assert.equal(body.readiness.recommendations.length, 3)
  })
})
