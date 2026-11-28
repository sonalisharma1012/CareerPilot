const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')
const Job = require('../models/Job')
const jobRoutes = require('../routes/jobRoutes')

const testSecret = 'job-test-secret-that-is-not-used-by-the-server'
process.env.JWT_SECRET = testSecret

const app = express()
app.use(express.json())
app.use('/api/jobs', jobRoutes)

const userA = '507f1f77bcf86cd799439011'
const userB = '507f1f77bcf86cd799439012'
const jobId = '507f1f77bcf86cd799439013'
const validJobInput = {
  companyName: 'CareerPilot',
  jobRole: 'Software Engineer',
  status: 'Applied',
  appliedDate: '2026-10-22T00:00:00.000Z',
  jobLink: 'https://example.com/jobs/123',
  location: 'Remote',
  notes: 'Applied through the company site.',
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

function jobRecord(overrides = {}) {
  return {
    id: jobId,
    ...validJobInput,
    appliedDate: new Date(validJobInput.appliedDate),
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

async function withJobStubs(stubs, run) {
  const originals = Object.fromEntries(
    Object.keys(stubs).map((key) => [key, Job[key]]),
  )

  Object.assign(Job, stubs)
  try {
    await run()
  } finally {
    Object.assign(Job, originals)
  }
}

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}/api/jobs`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('job routes reject missing and invalid bearer tokens', async () => {
  const missingTokenResponse = await request('/', { token: null })
  const invalidTokenResponse = await request('/', { token: 'invalid-token' })

  assert.equal(missingTokenResponse.status, 401)
  assert.equal(invalidTokenResponse.status, 401)
})

test('POST /api/jobs creates an application for the authenticated user', async () => {
  let created
  await withJobStubs({
    create: async (data) => {
      created = data
      return jobRecord(data)
    },
  }, async () => {
    const response = await request('/', { method: 'POST', body: validJobInput })
    const body = await response.json()

    assert.equal(response.status, 201)
    assert.equal(created.user, userA)
    assert.equal(body.job.companyName, validJobInput.companyName)
    assert.equal(body.job.passwordHash, undefined)
  })
})

test('POST /api/jobs rejects missing required fields and invalid status', async () => {
  let createCalled = false
  await withJobStubs({
    create: async () => {
      createCalled = true
      return jobRecord()
    },
  }, async () => {
    const missingFields = await request('/', { method: 'POST', body: { companyName: 'Acme' } })
    const invalidStatus = await request('/', {
      method: 'POST',
      body: { ...validJobInput, status: 'In progress' },
    })

    assert.equal(missingFields.status, 400)
    assert.equal(invalidStatus.status, 400)
    assert.equal(createCalled, false)
  })
})

test('POST /api/jobs rejects invalid dates, links, and non-object bodies', async () => {
  const invalidDate = await request('/', {
    method: 'POST',
    body: { ...validJobInput, appliedDate: 'not-a-date' },
  })
  const impossibleDate = await request('/', {
    method: 'POST',
    body: { ...validJobInput, appliedDate: '2026-02-31' },
  })
  const invalidDateFormat = await request('/', {
    method: 'POST',
    body: { ...validJobInput, appliedDate: '10/22/2026' },
  })
  const invalidLink = await request('/', {
    method: 'POST',
    body: { ...validJobInput, jobLink: 'javascript:alert(1)' },
  })
  const invalidBody = await request('/', { method: 'POST', body: [] })

  assert.equal(invalidDate.status, 400)
  assert.equal(impossibleDate.status, 400)
  assert.equal(invalidDateFormat.status, 400)
  assert.equal(invalidLink.status, 400)
  assert.equal(invalidBody.status, 400)
})

test('POST and PUT /api/jobs accept the Assessment status', async () => {
  await withJobStubs({
    create: async (data) => jobRecord(data),
    findOneAndUpdate: async (query, changes) => jobRecord({
      ...changes.$set,
      id: query._id,
    }),
  }, async () => {
    const created = await request('/', {
      method: 'POST',
      body: { ...validJobInput, status: 'Assessment' },
    })
    const updated = await request(`/${jobId}`, {
      method: 'PUT',
      body: { status: 'Assessment' },
    })

    assert.equal(created.status, 201)
    assert.equal((await created.json()).job.status, 'Assessment')
    assert.equal(updated.status, 200)
    assert.equal((await updated.json()).job.status, 'Assessment')
  })
})

test('GET /api/jobs only lists the authenticated user applications', async () => {
  let filter
  await withJobStubs({
    find: async (query) => {
      filter = query
      return [jobRecord()]
    },
  }, async () => {
    const response = await request('/')
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(filter, { user: userA })
    assert.equal(body.jobs.length, 1)
    assert.equal(body.jobs[0].user, undefined)
  })
})

test('GET /api/jobs/:id returns an owned application and rejects invalid IDs', async () => {
  let filter
  await withJobStubs({
    findOne: async (query) => {
      filter = query
      return jobRecord()
    },
  }, async () => {
    const response = await request(`/${jobId}`)
    const body = await response.json()
    const invalidIdResponse = await request('/not-an-object-id')

    assert.equal(response.status, 200)
    assert.deepEqual(filter, { _id: jobId, user: userA })
    assert.equal(body.job.id, jobId)
    assert.equal(invalidIdResponse.status, 400)
  })
})

test('PUT /api/jobs/:id updates only an owned application', async () => {
  let filter
  let update
  await withJobStubs({
    findOneAndUpdate: async (query, changes) => {
      filter = query
      update = changes
      return jobRecord({ status: 'Interview' })
    },
  }, async () => {
    const response = await request(`/${jobId}`, {
      method: 'PUT',
      body: { status: 'Interview' },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(filter, { _id: jobId, user: userA })
    assert.deepEqual(update, { $set: { status: 'Interview' } })
    assert.equal(body.job.status, 'Interview')
  })
})

test('PUT /api/jobs/:id rejects invalid updates and empty updates', async () => {
  const invalidStatus = await request(`/${jobId}`, {
    method: 'PUT',
    body: { status: 'Unknown' },
  })
  const invalidDate = await request(`/${jobId}`, {
    method: 'PUT',
    body: { appliedDate: '2026-02-31' },
  })
  const emptyUpdate = await request(`/${jobId}`, { method: 'PUT', body: {} })
  const invalidId = await request('/invalid-id', { method: 'PUT', body: { status: 'Offer' } })

  assert.equal(invalidStatus.status, 400)
  assert.equal(invalidDate.status, 400)
  assert.equal(emptyUpdate.status, 400)
  assert.equal(invalidId.status, 400)
})

test('DELETE /api/jobs/:id deletes only an owned application', async () => {
  let filter
  await withJobStubs({
    findOneAndDelete: async (query) => {
      filter = query
      return jobRecord()
    },
  }, async () => {
    const response = await request(`/${jobId}`, { method: 'DELETE' })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(filter, { _id: jobId, user: userA })
    assert.equal(body.job.id, jobId)
  })
})

test('GET, PUT, and DELETE return 404 for nonexistent or another user applications', async () => {
  const filters = []
  await withJobStubs({
    findOne: async (query) => {
      filters.push(query)
      return null
    },
    findOneAndUpdate: async (query) => {
      filters.push(query)
      return null
    },
    findOneAndDelete: async (query) => {
      filters.push(query)
      return null
    },
  }, async () => {
    const otherUsersJob = await request(`/${jobId}`, { userId: userB })
    const updateOtherUsersJob = await request(`/${jobId}`, {
      method: 'PUT',
      userId: userB,
      body: { status: 'Offer' },
    })
    const deleteOtherUsersJob = await request(`/${jobId}`, {
      method: 'DELETE',
      userId: userB,
    })

    assert.equal(otherUsersJob.status, 404)
    assert.equal(updateOtherUsersJob.status, 404)
    assert.equal(deleteOtherUsersJob.status, 404)
    assert.deepEqual(filters, [
      { _id: jobId, user: userB },
      { _id: jobId, user: userB },
      { _id: jobId, user: userB },
    ])
  })
})
