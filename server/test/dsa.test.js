const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')
const DsaProgress = require('../models/DsaProgress')
const dsaRoutes = require('../routes/dsaRoutes')

const testSecret = 'dsa-test-secret-that-is-not-used-by-the-server'
process.env.JWT_SECRET = testSecret

const app = express()
app.use(express.json())
app.use('/api/dsa', dsaRoutes)

const userA = '507f1f77bcf86cd799439021'
const userB = '507f1f77bcf86cd799439022'
const entryId = '507f1f77bcf86cd799439023'
const validEntryInput = {
  problemTitle: 'Two Sum',
  platform: 'LeetCode',
  difficulty: 'Easy',
  topic: 'Arrays',
  solved: true,
  dateSolved: '2026-10-22T00:00:00.000Z',
  problemUrl: 'https://leetcode.com/problems/two-sum/',
  notes: 'Used a hash map.',
}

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

function entryRecord(overrides = {}) {
  return {
    id: entryId,
    ...validEntryInput,
    dateSolved: new Date(validEntryInput.dateSolved),
    createdAt: new Date('2026-10-22T00:00:00.000Z'),
    updatedAt: new Date('2026-10-22T00:00:00.000Z'),
    user: userA,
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

async function withDsaStubs(stubs, run) {
  const originals = Object.fromEntries(
    Object.keys(stubs).map((key) => [key, DsaProgress[key]]),
  )

  Object.assign(DsaProgress, stubs)
  try {
    await run()
  } finally {
    Object.assign(DsaProgress, originals)
  }
}

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}/api/dsa`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('DSA routes reject missing and invalid bearer tokens', async () => {
  const missingToken = await request('/', { token: null })
  const invalidToken = await request('/stats', { token: 'invalid-token' })

  assert.equal(missingToken.status, 401)
  assert.equal(invalidToken.status, 401)
})

test('POST /api/dsa creates progress for the authenticated user', async () => {
  let created
  await withDsaStubs({
    findOne: async () => null,
    create: async (data) => {
      created = data
      return entryRecord(data)
    },
  }, async () => {
    const response = await request('/', { method: 'POST', body: validEntryInput })
    const body = await response.json()

    assert.equal(response.status, 201)
    assert.equal(created.user, userA)
    assert.equal(created.status, 'Solved')
    assert.equal(body.entry.problemTitle, 'Two Sum')
    assert.equal(body.entry.status, 'Solved')
    assert.equal(body.entry.user, undefined)
    assert.equal(body.entry.passwordHash, undefined)
  })
})

test('POST /api/dsa rejects a duplicate problem for the same user, platform and title', async () => {
  let createCalled = false
  let duplicateQuery
  await withDsaStubs({
    findOne: async (query) => {
      duplicateQuery = query
      return entryRecord()
    },
    create: async () => {
      createCalled = true
      return entryRecord()
    },
  }, async () => {
    const response = await request('/', {
      method: 'POST',
      body: { ...validEntryInput, problemTitle: ' two sum ', platform: 'leetcode' },
    })
    const body = await response.json()

    assert.equal(response.status, 409)
    assert.equal(createCalled, false)
    assert.deepEqual(duplicateQuery, {
      user: userA,
      problemTitle: /^two sum$/i,
      platform: /^leetcode$/i,
    })
    assert.match(body.message, /already in your progress list/)
  })
})

test('POST /api/dsa rejects missing required fields, invalid difficulty, and invalid types', async () => {
  let createCalled = false
  await withDsaStubs({
    create: async () => {
      createCalled = true
      return entryRecord()
    },
  }, async () => {
    const missingFields = await request('/', {
      method: 'POST',
      body: { problemTitle: 'Two Sum' },
    })
    const invalidDifficulty = await request('/', {
      method: 'POST',
      body: { ...validEntryInput, difficulty: 'Very Easy' },
    })
    const invalidSolved = await request('/', {
      method: 'POST',
      body: { ...validEntryInput, solved: 'yes' },
    })
    const invalidStatus = await request('/', {
      method: 'POST',
      body: { ...validEntryInput, status: 'Complete' },
    })
    const conflictingStatus = await request('/', {
      method: 'POST',
      body: { ...validEntryInput, status: 'To Do', solved: true },
    })

    assert.equal(missingFields.status, 400)
    assert.equal(invalidDifficulty.status, 400)
    assert.equal(invalidSolved.status, 400)
    assert.equal(invalidStatus.status, 400)
    assert.equal(conflictingStatus.status, 400)
    assert.equal(createCalled, false)
  })
})

test('POST /api/dsa rejects impossible and unsupported solved dates', async () => {
  const impossibleDate = await request('/', {
    method: 'POST',
    body: { ...validEntryInput, dateSolved: '2026-02-31' },
  })
  const unsupportedFormat = await request('/', {
    method: 'POST',
    body: { ...validEntryInput, dateSolved: '10/22/2026' },
  })

  assert.equal(impossibleDate.status, 400)
  assert.equal(unsupportedFormat.status, 400)
})

test('POST /api/dsa rejects invalid date, URL, and non-object bodies', async () => {
  const invalidDate = await request('/', {
    method: 'POST',
    body: { ...validEntryInput, dateSolved: 'not-a-date' },
  })
  const invalidUrl = await request('/', {
    method: 'POST',
    body: { ...validEntryInput, problemUrl: 'javascript:alert(1)' },
  })
  const invalidBody = await request('/', { method: 'POST', body: [] })

  assert.equal(invalidDate.status, 400)
  assert.equal(invalidUrl.status, 400)
  assert.equal(invalidBody.status, 400)
})

test('GET /api/dsa lists only the logged-in user entries', async () => {
  let filter
  await withDsaStubs({
    find: async (query) => {
      filter = query
      return [entryRecord()]
    },
  }, async () => {
    const response = await request('/')
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(filter, { user: userA })
    assert.equal(body.entries.length, 1)
    assert.equal(body.entries[0].user, undefined)
  })
})

test('PUT /api/dsa/:id updates an owned entry', async () => {
  let filter
  let update
  await withDsaStubs({
    findOneAndUpdate: async (query, changes) => {
      filter = query
      update = changes
      return entryRecord({ solved: false, dateSolved: null })
    },
  }, async () => {
    const response = await request(`/${entryId}`, {
      method: 'PUT',
      body: { solved: false, dateSolved: null },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(filter, { _id: entryId, user: userA })
    assert.deepEqual(update, { $set: { solved: false, status: 'To Do', dateSolved: null } })
    assert.equal(body.entry.solved, false)
    assert.equal(body.entry.status, 'To Do')
  })
})

test('PUT /api/dsa/:id updates status without inventing a solved date', async () => {
  let update
  await withDsaStubs({
    findOneAndUpdate: async (query, changes) => {
      update = changes
      return entryRecord({
        id: query._id,
        status: 'Solved',
        solved: true,
        dateSolved: null,
      })
    },
  }, async () => {
    const response = await request(`/${entryId}`, {
      method: 'PUT',
      body: { status: 'Solved' },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(update, { $set: { status: 'Solved', solved: true } })
    assert.equal(body.entry.status, 'Solved')
    assert.equal(body.entry.dateSolved, null)
  })
})

test('PUT /api/dsa/:id rejects duplicate title and platform updates', async () => {
  let updateCalled = false
  let duplicateQuery
  await withDsaStubs({
    findOne: (query) => {
      if (query._id && !query._id.$ne) {
        return {
          select: async () => ({ problemTitle: 'Two Sum', platform: 'LeetCode' }),
        }
      }
      duplicateQuery = query
      return entryRecord()
    },
    findOneAndUpdate: async () => {
      updateCalled = true
      return entryRecord()
    },
  }, async () => {
    const response = await request(`/${entryId}`, {
      method: 'PUT',
      body: { problemTitle: 'Two Sum' },
    })
    assert.equal(response.status, 409)
    assert.equal(updateCalled, false)
    assert.equal(duplicateQuery._id.$ne, entryId)
    assert.equal(duplicateQuery.user, userA)
    assert.deepEqual(duplicateQuery.problemTitle, /^Two Sum$/i)
    assert.deepEqual(duplicateQuery.platform, /^LeetCode$/i)
  })
})

test('PUT /api/dsa/:id rejects invalid difficulty and empty update', async () => {
  const invalidDifficulty = await request(`/${entryId}`, {
    method: 'PUT',
    body: { difficulty: 'Trivial' },
  })
  const emptyUpdate = await request(`/${entryId}`, { method: 'PUT', body: {} })

  assert.equal(invalidDifficulty.status, 400)
  assert.equal(emptyUpdate.status, 400)
})

test('DSA mutations reject invalid MongoDB IDs', async () => {
  const update = await request('/invalid-id', { method: 'PUT', body: { solved: true } })
  const remove = await request('/invalid-id', { method: 'DELETE' })

  assert.equal(update.status, 400)
  assert.equal(remove.status, 400)
})

test('GET /api/dsa/stats returns total, solved, remaining, and solved difficulty counts', async () => {
  let filter
  let projection
  const entries = [
    { status: 'Solved', solved: true, difficulty: 'Easy' },
    { status: 'Solved', solved: true, difficulty: 'Easy' },
    { status: 'Solved', solved: true, difficulty: 'Medium' },
    { status: 'To Do', solved: false, difficulty: 'Hard' },
    { status: 'Attempted', solved: false, difficulty: 'Hard' },
  ]
  await withDsaStubs({
    find: (query) => {
      filter = query
      return {
        select: (fields) => {
          projection = fields
          return { lean: async () => entries }
        },
      }
    },
  }, async () => {
    const response = await request('/stats')
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(filter, { user: userA })
    assert.equal(projection, 'solved status difficulty')
    assert.deepEqual(body, {
      stats: {
        totalProblems: 5,
        solvedCount: 3,
        remainingCount: 2,
        statusCounts: { 'To Do': 1, Attempted: 1, Solved: 3 },
        difficultyProgress: {
          Easy: { total: 2, solved: 2 },
          Medium: { total: 1, solved: 1 },
          Hard: { total: 2, solved: 0 },
        },
        difficultySolvedCounts: { Easy: 2, Medium: 1, Hard: 0 },
      },
    })
  })
})

test('GET /api/dsa/stats returns zero counts for a user with no entries', async () => {
  await withDsaStubs({
    find: () => ({ select: () => ({ lean: async () => [] }) }),
  }, async () => {
    const response = await request('/stats')
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(body.stats, {
      totalProblems: 0,
      solvedCount: 0,
      remainingCount: 0,
      statusCounts: { 'To Do': 0, Attempted: 0, Solved: 0 },
      difficultyProgress: {
        Easy: { total: 0, solved: 0 },
        Medium: { total: 0, solved: 0 },
        Hard: { total: 0, solved: 0 },
      },
      difficultySolvedCounts: { Easy: 0, Medium: 0, Hard: 0 },
    })
  })
})

test('PUT and DELETE return 404 for nonexistent or another user entries', async () => {
  const filters = []
  await withDsaStubs({
    findOneAndUpdate: async (query) => {
      filters.push(query)
      return null
    },
    findOneAndDelete: async (query) => {
      filters.push(query)
      return null
    },
  }, async () => {
    const nonexistentUpdate = await request(`/${entryId}`, {
      method: 'PUT',
      body: { solved: true },
    })
    const nonexistentDelete = await request(`/${entryId}`, { method: 'DELETE' })
    const otherUserUpdate = await request(`/${entryId}`, {
      method: 'PUT',
      userId: userB,
      body: { solved: true },
    })
    const otherUserDelete = await request(`/${entryId}`, {
      method: 'DELETE',
      userId: userB,
    })

    assert.equal(nonexistentUpdate.status, 404)
    assert.equal(nonexistentDelete.status, 404)
    assert.equal(otherUserUpdate.status, 404)
    assert.equal(otherUserDelete.status, 404)
    assert.deepEqual(filters, [
      { _id: entryId, user: userA },
      { _id: entryId, user: userA },
      { _id: entryId, user: userB },
      { _id: entryId, user: userB },
    ])
  })
})
