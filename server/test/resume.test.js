const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')
const Resume = require('../models/Resume')
const resumeRoutes = require('../routes/resumeRoutes')

const testSecret = 'resume-test-secret-not-used-by-production'
process.env.JWT_SECRET = testSecret
const app = express()
app.use(express.json({ limit: '100kb' }))
app.use('/api/resume', resumeRoutes)
const userA = '507f1f77bcf86cd799439041'
const userB = '507f1f77bcf86cd799439042'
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

function sampleResume(overrides = {}) {
  return {
    id: 'resume-id',
    contact: { name: 'Student', email: 'student@example.com' },
    education: [{ school: 'University', degree: 'BSc' }],
    skills: ['JavaScript'],
    projects: [{ name: 'Example', description: 'Built an application.' }],
    experience: [],
    certifications: [],
    ...overrides,
  }
}

async function request(path, { method = 'GET', userId = userA, token, body } = {}) {
  const headers = {}
  if (token !== null) headers.authorization = `Bearer ${token || tokenFor(userId)}`
  if (body !== undefined) headers['content-type'] = 'application/json'
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function withResumeStubs(stubs, run) {
  const originals = Object.fromEntries(Object.keys(stubs).map((key) => [key, Resume[key]]))
  Object.assign(Resume, stubs)
  try {
    await run()
  } finally {
    Object.assign(Resume, originals)
  }
}

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}/api/resume`
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
})

test('resume routes require authentication for private data', async () => {
  const response = await request('/', { token: null })
  assert.equal(response.status, 401)
})

test('GET /api/resume loads only the authenticated user resume or a blank document', async () => {
  let filter
  await withResumeStubs({
    findOne: (query) => {
      filter = query
      return { lean: async () => null }
    },
  }, async () => {
    const response = await request('/', { userId: userB })
    const body = await response.json()
    assert.equal(response.status, 200)
    assert.deepEqual(filter, { user: userB })
    assert.deepEqual(body.resume, {
      id: null,
      user: userB,
      contact: {},
      education: [],
      skills: [],
      projects: [],
      experience: [],
      certifications: [],
    })
  })
})

test('GET /api/resume returns saved resume sections for the current account after reload', async () => {
  const stored = sampleResume({ _id: '507f1f77bcf86cd799439043' })
  await withResumeStubs({
    findOne: (filter) => ({
      lean: async () => {
        assert.deepEqual(filter, { user: userA })
        return stored
      },
    }),
  }, async () => {
    const response = await request('/')
    const body = await response.json()
    assert.equal(response.status, 200)
    assert.equal(body.resume.id, stored._id)
    assert.deepEqual(body.resume.projects, stored.projects)
    assert.deepEqual(body.resume.education, stored.education)
    assert.deepEqual(body.resume.skills, stored.skills)
  })
})

test('PUT /api/resume persists validated resume sections for the authenticated user', async () => {
  let filter
  let update
  let options
  const input = {
    contact: { name: ' Student ', email: 'student@example.com', linkedin: 'https://linkedin.com/in/student' },
    education: [{ school: 'University', degree: 'BSc' }],
    skills: ['JavaScript', 'javascript', 'React'],
    projects: [{ name: 'Project', description: 'Built it', technologies: 'React', link: 'https://example.com' }],
    experience: [{ organization: 'Org', role: 'Intern', description: 'Worked on tasks' }],
    certifications: [{ name: 'Certificate', issuer: 'Issuer' }],
  }
  await withResumeStubs({
    findOneAndUpdate: (query, updateDoc, updateOptions) => {
      filter = query
      update = updateDoc
      options = updateOptions
      return { lean: async () => sampleResume({ user: userB, contact: { name: 'Student', email: 'student@example.com', phone: '', location: '', linkedin: 'https://linkedin.com/in/student', portfolio: '' }, skills: ['JavaScript', 'React'] }) }
    },
  }, async () => {
    const response = await request('/', { method: 'PUT', userId: userB, body: input })
    const body = await response.json()
    assert.equal(response.status, 200)
    assert.deepEqual(filter, { user: userB })
    assert.equal(update.$set.contact.name, 'Student')
    assert.deepEqual(update.$set.skills, ['JavaScript', 'React'])
    assert.deepEqual(update.$setOnInsert, { user: userB })
    assert.equal(options.upsert, true)
    assert.equal(body.resume.user, userB)
  })
})

test('PUT /api/resume rejects invalid sections, URLs, and unsupported fields', async () => {
  const base = {
    contact: {},
    education: [],
    skills: [],
    projects: [],
    experience: [],
    certifications: [],
  }
  const invalidEmail = await request('/', { method: 'PUT', body: { ...base, contact: { email: 'bad-email' } } })
  const invalidLink = await request('/', { method: 'PUT', body: { ...base, contact: { website: 'https://example.com' } } })
  const unsupported = await request('/', { method: 'PUT', body: { ...base, user: userB } })
  const invalidSkills = await request('/', { method: 'PUT', body: { ...base, skills: [''] } })
  assert.equal(invalidEmail.status, 400)
  assert.equal(invalidLink.status, 400)
  assert.equal(unsupported.status, 400)
  assert.equal(invalidSkills.status, 400)
})

test('POST /api/resume/analyze reports deterministic keyword and section checks without an ATS score', async () => {
  const response = await request('/analyze', {
    method: 'POST',
    body: {
      resumeText: 'Contact: student@example.com\nEducation\nProjects\nBuilt React interfaces with JavaScript.',
      jobDescription: 'We need React, JavaScript, Node.js and SQL experience.',
    },
  })
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.analysis.method, 'Deterministic text checks; no AI model was used.')
  assert.equal(body.analysis.keywordSummary.matchedCount, 2)
  assert.deepEqual(body.analysis.keywordSummary.matchedKeywords, ['javascript', 'react'])
  assert.ok(body.analysis.keywordSummary.missingKeywords.includes('node.js'))
  assert.equal(body.analysis.sectionChecks.find((check) => check.section === 'Experience').found, false)
  assert.equal(body.analysis.atsScore, undefined)
  assert.match(body.analysis.disclaimer, /not an ATS score/)
  assert.ok(body.analysis.suggestions.some((item) => item.type === 'keyword-alignment'))
})

test('POST /api/resume/analyze rejects empty, oversized, and unsupported request data', async () => {
  const empty = await request('/analyze', { method: 'POST', body: { resumeText: ' ', jobDescription: 'Engineer' } })
  const unsupported = await request('/analyze', { method: 'POST', body: { resumeText: 'Resume', jobDescription: 'Engineer', file: 'x' } })
  const oversized = await request('/analyze', { method: 'POST', body: { resumeText: 'r'.repeat(30001), jobDescription: 'Engineer' } })
  assert.equal(empty.status, 400)
  assert.equal(unsupported.status, 400)
  assert.equal(oversized.status, 400)
})
